-- TikTok's player loads only with a consent of its own, and its proof is kept
-- beside those to YouTube and Apple (migration 020). SQLite cannot change a
-- CHECK, so the table is built anew with what it has.
CREATE TABLE consents_with_tiktok (
  id TEXT PRIMARY KEY,
  given_to TEXT NOT NULL CHECK (given_to IN ('youtube', 'apple', 'tiktok')),
  texts_version TEXT NOT NULL,
  given_at INTEGER NOT NULL,
  withdrawn_at INTEGER
);
INSERT INTO consents_with_tiktok (id, given_to, texts_version, given_at, withdrawn_at)
  SELECT id, given_to, texts_version, given_at, withdrawn_at FROM consents;
DROP TABLE consents;
ALTER TABLE consents_with_tiktok RENAME TO consents;
CREATE INDEX idx_consents_given_at ON consents (given_at);
