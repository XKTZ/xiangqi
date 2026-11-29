import { type GameRecord, iccsOf, toFen } from '@xq/engine';

/**
 * 每个局面的身份：起始局面 + 走到这里的全部着法。keys[i] = 第 i 手之后的局面，长度 head + 1。
 * 边下边分析的结果按它存：悔棋、重做、悔棋后改走别的，都只是换了一串 key，
 * 以前算过的局面随时能再取回来，也不会把另一条变化的结果错安到这条上。
 */
export function positionKeys(game: GameRecord): string[] {
  let key = toFen(game.start);
  const keys = [key];
  for (let i = 0; i < game.head; i++) {
    const move = game.moves[i];
    if (!move) break;
    key += ` ${iccsOf(move)}`;
    keys.push(key);
  }
  return keys;
}

/**
 * 下一个该分析的局面：先顾最近的三个（玩家刚走的一步要用到它前后两个局面），再从头补齐其余的。
 * have(i) = 第 i 个局面是否已有结果。都有了返回 null。
 */
export function nextToAnalyze(count: number, have: (ply: number) => boolean): number | null {
  for (let ply = count - 1; ply >= Math.max(0, count - 3); ply--) if (!have(ply)) return ply;
  for (let ply = 0; ply < count; ply++) if (!have(ply)) return ply;
  return null;
}
