CREATE TABLE IF NOT EXISTS live_queue (
  id TEXT PRIMARY KEY,
  state TEXT NOT NULL CHECK(state IN ('waiting','active')),
  expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS live_queue_state_expiry ON live_queue(state, expires);
