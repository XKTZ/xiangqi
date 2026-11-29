import { describe, expect, test } from 'bun:test';
import { encodeGame, newGame } from '@xq/engine';
import { type ClientMsg, RoomSnapshot } from '@xq/protocol';
import { type ReduceContext, reduce } from '../src/room/reducer.ts';
import { initialState, type RoomState, toSnapshot } from '../src/room/state.ts';

let ids = 0;
const ctx = (actor: string, online: string[] = ['alice', 'bob']): ReduceContext => ({
  actor,
  online: new Set(online),
  now: 1_000,
  newId: () => `id${++ids}`,
});

function run(state: RoomState, actor: string, msg: ClientMsg, online?: string[]) {
  const result = reduce(state, msg, ctx(actor, online));
  if (!result.ok) throw new Error(result.error);
  return result;
}

function seated(): RoomState {
  let s = initialState('1234', 'g1', 0);
  s = run(s, 'alice', { t: 'sit', side: 'red' }).state;
  s = run(s, 'bob', { t: 'sit', side: 'black' }).state;
  s = run(s, 'alice', { t: 'move', move: 'h2e2', atPly: 0 }).state;
  return s;
}

describe('room reducer', () => {
  test('an occupied seat of an online player cannot be taken', () => {
    expect(reduce(seated(), { t: 'sit', side: 'red' }, ctx('carol', ['alice', 'bob', 'carol']))).toEqual({
      ok: false,
      error: 'SEAT_TAKEN',
    });
  });

  test('only the side to move may move', () => {
    expect(reduce(seated(), { t: 'move', move: 'h0g2', atPly: 1 }, ctx('alice'))).toEqual({ ok: false, error: 'NOT_YOUR_TURN' });
  });

  test('undo needs the online opponent to accept', () => {
    const asked = run(seated(), 'alice', { t: 'request', kind: 'undo', plies: 1 });
    expect(asked.state.game.head).toBe(1);
    const pending = asked.state.pending;
    if (!pending) throw new Error('expected a pending request');
    expect(reduce(asked.state, { t: 'respond', id: pending.id, accept: true }, ctx('alice')).ok).toBe(false);
    const accepted = run(asked.state, 'bob', { t: 'respond', id: pending.id, accept: true });
    expect(accepted.state.game.head).toBe(0);
    expect(accepted.notices).toEqual([{ kind: 'accepted', request: 'undo', by: 'bob' }]);
  });

  test('undo happens at once when the opponent is offline', () => {
    const done = run(seated(), 'alice', { t: 'request', kind: 'undo', plies: 1 }, ['alice']);
    expect(done.state.pending).toBeNull();
    expect(done.state.game.head).toBe(0);
  });

  test('loading a new game archives the old one', () => {
    const s = seated();
    const asked = run(s, 'alice', { t: 'request', kind: 'load', code: encodeGame(newGame()), timeControl: null });
    const pending = asked.state.pending;
    if (!pending) throw new Error('expected a pending request');
    const loaded = run(asked.state, 'bob', { t: 'respond', id: pending.id, accept: true });
    expect(loaded.state.game.moves.length).toBe(0);
    expect(loaded.state.gameId).not.toBe(s.gameId);
    expect(loaded.archive.map((a) => [a.id, a.result, a.reason])).toEqual([['g1', 'unfinished', 'replaced']]);
  });

  test('resigning ends and archives the game', () => {
    const done = run(seated(), 'bob', { t: 'resign' });
    expect(done.archive[0]?.result).toBe('red');
    expect(done.archive[0]?.reason).toBe('resign');
  });
});

describe('time control', () => {
  const at = (actor: string, now: number): ReduceContext => ({ ...ctx(actor), now });
  const step = (state: RoomState, actor: string, msg: ClientMsg, now: number) => {
    const result = reduce(state, msg, at(actor, now));
    if (!result.ok) throw new Error(result.error);
    return result;
  };

  /** 双方坐好，载入一盘 1 分钟的新局（对手在线，需要同意）。 */
  function timed(): RoomState {
    let s = initialState('1234', 'g1', 0);
    s = run(s, 'alice', { t: 'sit', side: 'red' }).state;
    s = run(s, 'bob', { t: 'sit', side: 'black' }).state;
    const asked = run(s, 'alice', { t: 'request', kind: 'load', code: encodeGame(newGame()), timeControl: { baseMs: 60_000, incMs: 0 } });
    const id = asked.state.pending?.id ?? '';
    return run(asked.state, 'bob', { t: 'respond', id, accept: true }).state;
  }

  test('the clock starts with the first move and charges the side to move', () => {
    const s0 = timed();
    expect(s0.clock?.runningSince).toBeNull();
    const s1 = step(s0, 'alice', { t: 'move', move: 'h2e2', atPly: 0 }, 5_000).state;
    expect(s1.clock?.remaining.red).toBe(60_000); // 红方第一步不计时
    expect(s1.clock?.runningSince).toBe(5_000);
    const s2 = step(s1, 'bob', { t: 'move', move: 'h9g7', atPly: 1 }, 15_000).state;
    expect(s2.clock?.remaining.black).toBe(50_000);
    expect(s2.clock?.runningSince).toBe(15_000);
  });

  test('a flag is ignored until the time is really up, then the side to move loses', () => {
    const s1 = step(timed(), 'alice', { t: 'move', move: 'h2e2', atPly: 0 }, 0).state;
    expect(step(s1, 'carol', { t: 'flag' }, 59_999).state).toBe(s1);
    const flagged = step(s1, 'carol', { t: 'flag' }, 60_000);
    expect(flagged.state.game.ended).toEqual({ winner: 'red', reason: 'timeout' });
    expect(flagged.state.clock?.runningSince).toBeNull();
    expect(flagged.archive.map((a) => [a.result, a.reason])).toEqual([['red', 'timeout']]);
  });

  test('a move sent after the time ran out loses on time instead', () => {
    const s1 = step(timed(), 'alice', { t: 'move', move: 'h2e2', atPly: 0 }, 0).state;
    const late = step(s1, 'bob', { t: 'move', move: 'h9g7', atPly: 1 }, 61_000);
    expect(late.state.game.head).toBe(1);
    expect(late.state.game.ended).toEqual({ winner: 'red', reason: 'timeout' });
  });

  test('the clock pauses while a seat is empty', () => {
    const s1 = step(timed(), 'alice', { t: 'move', move: 'h2e2', atPly: 0 }, 0).state;
    const away = step(s1, 'bob', { t: 'stand' }, 10_000).state;
    expect(away.clock?.runningSince).toBeNull();
    expect(away.clock?.remaining.black).toBe(50_000);
    const back = step(away, 'bob', { t: 'sit', side: 'black' }, 99_000).state;
    expect(back.clock?.runningSince).toBe(99_000);
    expect(back.clock?.remaining.black).toBe(50_000);
  });

  test('snapshots stored before time control existed still load', () => {
    const { clock: _clock, ...old } = toSnapshot(seated());
    const pending = { id: 'p1', by: 'alice', createdAt: 0, kind: 'load', code: encodeGame(newGame()) };
    const parsed = RoomSnapshot.parse({ ...old, pending });
    expect(parsed.clock).toBeNull();
    expect(parsed.pending).toEqual({ ...pending, kind: 'load', timeControl: null });
  });
});
