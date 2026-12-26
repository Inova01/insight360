CREATE TABLE IF NOT EXISTS cms_audience (
 day TEXT NOT NULL,
 kind TEXT NOT NULL,
 item_id TEXT NOT NULL,
 total INTEGER NOT NULL DEFAULT 0,
 PRIMARY KEY (day,kind,item_id)
);
