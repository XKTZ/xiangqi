-- 历史对局：只追加（同一局按 id 覆盖为最新结果），每行就是一个棋局码
CREATE TABLE IF NOT EXISTS games (
  id         TEXT PRIMARY KEY,
  room       TEXT NOT NULL,
  red        TEXT,
  black      TEXT,
  code       TEXT NOT NULL,
  result     TEXT NOT NULL,      -- red | black | draw | unfinished
  reason     TEXT,               -- mate | stalemate | resign | timeout | draw | idle | replaced
  plies      INTEGER NOT NULL,
  started_at INTEGER NOT NULL,
  ended_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS games_red   ON games (red, ended_at DESC);
CREATE INDEX IF NOT EXISTS games_black ON games (black, ended_at DESC);
CREATE INDEX IF NOT EXISTS games_time  ON games (ended_at DESC);

-- 房间状态快照：每房间一行，由 RoomDO 的 alarm 覆盖写
CREATE TABLE IF NOT EXISTS rooms (
  code       TEXT PRIMARY KEY,
  game_id    TEXT NOT NULL,
  game_code  TEXT NOT NULL,
  red        TEXT,
  black      TEXT,
  status     TEXT NOT NULL,      -- idle | waiting | playing | finished
  plies      INTEGER NOT NULL,
  online     INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS rooms_time ON rooms (updated_at DESC);

-- 登录过的玩家，给历史对局筛选的下拉框用
CREATE TABLE IF NOT EXISTS users (
  name      TEXT PRIMARY KEY,
  last_seen INTEGER NOT NULL
);
