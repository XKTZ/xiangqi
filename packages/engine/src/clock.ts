import type { Side } from './types.ts';

/** 计时规则：每方总时间 + 每走一步加的秒数。不限时用 null 表示，不建对象。 */
export interface TimeControl {
  readonly baseMs: number;
  readonly incMs: number;
}

/**
 * 一局棋的时钟。只记"上次结算时"双方的剩余时间，以及行棋方从什么时候开始想（runningSince）。
 * 行棋方由对局推出，不存；当前剩余 = remaining[行棋方] - (now - runningSince)。
 * 时间是服务器的绝对时间戳，所以 Durable Object 休眠、重启都不影响计时。
 */
export interface Clock {
  readonly control: TimeControl;
  readonly remaining: Readonly<Record<Side, number>>;
  /** null = 时钟没在走（还没开局、有人离座、对局已结束）。 */
  readonly runningSince: number | null;
}

export const newClock = (control: TimeControl): Clock => ({
  control,
  remaining: { red: control.baseMs, black: control.baseMs },
  runningSince: null,
});

/** side 在 now 时刻的剩余时间（毫秒，不小于 0）。turn = 当前行棋方。 */
export function timeLeft(clock: Clock, side: Side, turn: Side, now: number): number {
  const base = clock.remaining[side];
  if (clock.runningSince === null || side !== turn) return base;
  return Math.max(0, base - (now - clock.runningSince));
}

/** 行棋方的时间是否已经用完。 */
export const isFlagged = (clock: Clock, turn: Side, now: number): boolean =>
  clock.runningSince !== null && timeLeft(clock, turn, turn, now) <= 0;

/**
 * 结算到 now：扣掉行棋方（turn）这段时间的用时；moved 时给刚走完的一方加秒。
 * 之后按 running 决定时钟是否继续走（继续走就从 now 重新起算，轮到谁由新局面决定）。
 */
export function settleClock(clock: Clock, turn: Side, now: number, opts: { readonly moved: boolean; readonly running: boolean }): Clock {
  const left = timeLeft(clock, turn, turn, now) + (opts.moved ? clock.control.incMs : 0);
  return { control: clock.control, remaining: { ...clock.remaining, [turn]: left }, runningSince: opts.running ? now : null };
}
