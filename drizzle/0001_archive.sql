-- ETF workbench archive. Schema only; no data backfill or live read cutover.
CREATE TABLE etf_daily (
  code TEXT NOT NULL,
  trade_date TEXT NOT NULL,
  close REAL NOT NULL CHECK (close > 0),
  source TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  quality TEXT NOT NULL CHECK (quality = 'verified'),
  PRIMARY KEY (code, trade_date)
) STRICT;
--> statement-breakpoint
CREATE INDEX etf_daily_by_date ON etf_daily (trade_date, code);
--> statement-breakpoint

CREATE TABLE etf_turnover (
  market TEXT NOT NULL CHECK (market IN ('sh', 'sz')),
  trade_date TEXT NOT NULL,
  amount REAL NOT NULL CHECK (amount > 0),
  source TEXT NOT NULL,
  quote_at TEXT NOT NULL,
  fetched_at TEXT NOT NULL,
  PRIMARY KEY (market, trade_date)
) STRICT;
--> statement-breakpoint

CREATE TABLE etf_snapshot (
  trade_date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('published', 'recomputed')),
  revision INTEGER NOT NULL CHECK (revision > 0),
  formula_version TEXT NOT NULL,
  published_at TEXT NOT NULL,
  payload_json TEXT NOT NULL CHECK (json_valid(payload_json)),
  coverage_json TEXT NOT NULL CHECK (json_valid(coverage_json)),
  sources_json TEXT NOT NULL CHECK (json_valid(sources_json)),
  digest TEXT NOT NULL CHECK (length(digest) = 64),
  PRIMARY KEY (trade_date, kind, revision)
) STRICT;
--> statement-breakpoint

CREATE TABLE etf_active (
  trade_date TEXT NOT NULL PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'published' CHECK (kind = 'published'),
  revision INTEGER NOT NULL CHECK (revision > 0),
  FOREIGN KEY (trade_date, kind, revision) REFERENCES etf_snapshot (trade_date, kind, revision)
) STRICT;
--> statement-breakpoint

CREATE TABLE etf_run (
  id TEXT NOT NULL PRIMARY KEY,
  target_date TEXT NOT NULL,
  started_at TEXT NOT NULL,
  finished_at TEXT NOT NULL,
  counts_json TEXT NOT NULL CHECK (json_valid(counts_json)),
  issues_json TEXT NOT NULL CHECK (json_valid(issues_json))
) STRICT;
--> statement-breakpoint
CREATE INDEX etf_run_by_date ON etf_run (target_date, started_at);
--> statement-breakpoint

CREATE TABLE etf_restore_guard (
  active INTEGER NOT NULL CHECK (active = 1)
) STRICT;
