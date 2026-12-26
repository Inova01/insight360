CREATE TABLE cms_items (
 type TEXT NOT NULL,
 id TEXT NOT NULL,
 data TEXT NOT NULL,
 owner TEXT NOT NULL DEFAULT '',
 created_at TEXT NOT NULL,
 updated_at TEXT NOT NULL,
 PRIMARY KEY (type, id)
);
--> statement-breakpoint
CREATE INDEX cms_type_updated ON cms_items(type, updated_at);
--> statement-breakpoint
CREATE TABLE cms_metrics (
 day TEXT PRIMARY KEY,
 views INTEGER NOT NULL DEFAULT 0
);
