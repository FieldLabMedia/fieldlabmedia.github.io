CREATE TABLE community_posts (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  post_type TEXT NOT NULL CHECK(post_type IN ('question','field-report','build','review')),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT 'Community member',
  general_location TEXT NOT NULL DEFAULT '',
  equipment TEXT NOT NULL DEFAULT '',
  test_conditions TEXT NOT NULL DEFAULT '',
  tags TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  published_at TEXT,
  view_count INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX idx_community_posts_status_date ON community_posts(status, created_at DESC);
CREATE INDEX idx_community_posts_type_date ON community_posts(post_type, status, created_at DESC);
CREATE INDEX idx_community_posts_category ON community_posts(category, status);

CREATE TABLE community_replies (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES community_posts(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  author_name TEXT NOT NULL DEFAULT 'Community member',
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  created_at TEXT NOT NULL,
  published_at TEXT
);
CREATE INDEX idx_community_replies_post ON community_replies(post_id, status, created_at);

CREATE TABLE community_rate_limits (
  bucket TEXT PRIMARY KEY,
  window_started INTEGER NOT NULL,
  hits INTEGER NOT NULL DEFAULT 0
);
