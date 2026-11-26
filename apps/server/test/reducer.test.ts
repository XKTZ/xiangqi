import { describe, expect, test } from 'bun:test';
import { encodeGame, newGame } from '@xq/engine';
import type { ClientMsg } from '@xq/protocol';
import { type ReduceContext, reduce } from '../src/room/reducer.ts';
import { initialState, type RoomState } from '../src/room/state.ts';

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
    const asked = run(s, 'alice', { t: 'request', kind: 'load', code: encodeGame(newGame()) });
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
