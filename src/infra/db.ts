import Database from 'better-sqlite3';

export const db = new Database('db.sqlite');

db.exec(`
CREATE TABLE IF NOT EXISTS campaigns (
  id TEXT PRIMARY KEY,
  message_template TEXT,
  sender TEXT,
  created_at TEXT
);

CREATE TABLE IF NOT EXISTS recipients (
  id TEXT PRIMARY KEY,
  campaign_id TEXT,
  iccid TEXT,
  variables TEXT,
  status TEXT,
  last_error TEXT
);
`);