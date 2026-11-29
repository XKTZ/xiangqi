/**
 * 难度挡位。Skill Level（-20..20）越低，引擎越常故意选次优着法；搜索深度对棋力的影响更大。
 *
 * 2026-11 用引擎自对弈粗测（每对 6–10 局）：
 * - 1 挡几乎不会赢一个"能吃就吃最大子"的随机机器人（0:9），适合完全的新手。
 * - 3 挡就能稳定赢那个机器人（9:1）。
 * - 相邻两挡之间，高一挡大约赢七成；5 挡往上每挡都几乎全胜下一挡，差距明显变大。
 * 数值都是经验值，按朋友们的实际手感调整。
 */
export interface Level {
  readonly skill: number;
  readonly depth?: number;
  readonly movetime?: number;
}

export const LEVEL_IDS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
export type LevelId = (typeof LEVEL_IDS)[number];

export const LEVELS: Readonly<Record<LevelId, Level>> = {
  1: { skill: -10, depth: 1 },
  2: { skill: -6, depth: 2 },
  3: { skill: -4, depth: 3 },
  4: { skill: -1, depth: 4 },
  5: { skill: 2, depth: 5 },
  6: { skill: 4, depth: 6 },
  7: { skill: 8, depth: 8 },
  8: { skill: 20, movetime: 2000 },
};

export const DEFAULT_LEVEL: LevelId = 3;

/** 提示用满棋力，想得短一点，点了就能看到。 */
export const HINT_LEVEL: Level = { skill: 20, movetime: 800 };

/** 引擎至少"想"这么久再落子，避免低挡位瞬间出手显得突兀。 */
export const MIN_THINK_MS = 400;
