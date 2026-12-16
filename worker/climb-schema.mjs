// Climbing crew tables. They live in the existing tjm-catalog D1 database (binding
// CATALOG_DB) until a dedicated database is bound as CLIMB_DB. Names are prefixed
// so catalog and blog queries never read them. Statements are additive.
export const CLIMB_SCHEMA = `
CREATE TABLE IF NOT EXISTS climb_crews (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS climb_places (
  id TEXT PRIMARY KEY,
  crew_id TEXT NOT NULL,
  name TEXT NOT NULL,
  kind TEXT NOT NULL,
  normalized TEXT NOT NULL,
  last_used_at TEXT NOT NULL,
  UNIQUE (crew_id, normalized)
);
CREATE TABLE IF NOT EXISTS climb_plans (
  id TEXT PRIMARY KEY,
  crew_id TEXT NOT NULL,
  place_id TEXT NOT NULL,
  day TEXT NOT NULL,
  time TEXT NOT NULL,
  created_by_name TEXT NOT NULL,
  created_by_device TEXT NOT NULL,
  created_day TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS climb_plans_crew_day ON climb_plans (crew_id, day);
CREATE TABLE IF NOT EXISTS climb_rsvps (
  plan_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (plan_id, device_id)
);
CREATE TABLE IF NOT EXISTS climb_logs (
  id TEXT PRIMARY KEY,
  crew_id TEXT NOT NULL,
  device_id TEXT NOT NULL,
  name TEXT NOT NULL,
  place_id TEXT NOT NULL,
  climbed_on TEXT NOT NULL,
  grade TEXT NOT NULL,
  grade_rank INTEGER NOT NULL,
  climb_type TEXT NOT NULL,
  outcome TEXT NOT NULL,
  created_day TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS climb_logs_crew_day ON climb_logs (crew_id, climbed_on);
CREATE TABLE IF NOT EXISTS climb_limits (
  bucket TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
`;
