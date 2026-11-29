import { decodeGame, encodeGame, type GameRecord, newGame } from '@xq/engine';
import { type Dispatch, type SetStateAction, useEffect, useState } from 'react';

function initialGame(storageKey: string, path: string): GameRecord {
  // 从复盘页"从这一手接着下"跳过来时，棋局码在 hash 里
  const fromHash = decodeGame(location.hash.slice(1));
  if (fromHash.ok) {
    history.replaceState(null, '', path);
    return fromHash.game;
  }
  try {
    const saved = decodeGame(localStorage.getItem(storageKey) ?? '');
    if (saved.ok) return saved.game;
  } catch {
    // 读不到本地存储
  }
  return newGame();
}

/** 只存在本机的一局棋：优先取地址里的棋局码，其次 localStorage，每次变化都写回。 */
export function useSavedGame(storageKey: string, path: string): [GameRecord, Dispatch<SetStateAction<GameRecord>>] {
  const [game, setGame] = useState<GameRecord>(() => initialGame(storageKey, path));
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, encodeGame(game));
    } catch {
      // 存不了就算了
    }
  }, [game, storageKey]);
  return [game, setGame];
}
