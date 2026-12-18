-- Opt-in, anonymous accuracy feedback (docs/CONTRACT.md "POST /feedback").
-- No images, no free text, no device ids, no IP addresses. Only the UTC day is kept, not a timestamp.
CREATE TABLE IF NOT EXISTS feedback (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  day              TEXT    NOT NULL,                       -- YYYY-MM-DD (UTC)
  app_version      TEXT    NOT NULL,
  photos_only_top  TEXT,                                   -- mineral id or NULL
  final_top        TEXT,                                   -- mineral id or NULL
  final_confidence TEXT    CHECK (final_confidence IN ('high', 'medium', 'low')),
  tests_used       TEXT    NOT NULL DEFAULT '[]',          -- JSON array of test ids
  n_tests          INTEGER NOT NULL DEFAULT 0,
  user_label       TEXT,                                   -- mineral id or NULL
  user_verdict     TEXT    NOT NULL CHECK (user_verdict IN ('confirmed', 'corrected', 'unsure'))
);

CREATE INDEX IF NOT EXISTS idx_feedback_day ON feedback (day);
