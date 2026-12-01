CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  nickname TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS stories (
  id INTEGER PRIMARY KEY,
  author_id INTEGER REFERENCES users(id) ON DELETE RESTRICT,
  type TEXT NOT NULL CHECK (type IN ('OFFICIAL', 'COMMUNITY')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  question TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('MYSTERY','PSYCHOLOGY','CRIME','HORROR','SF','DAILY','TWIST','LOGIC','OTHER')),
  difficulty TEXT NOT NULL CHECK (difficulty IN ('EASY','NORMAL','HARD','EXPERT')),
  initial_clue_limit INTEGER NOT NULL CHECK (typeof(initial_clue_limit) = 'integer' AND initial_clue_limit BETWEEN 1 AND 12),
  first_wrong_clue_bonus INTEGER NOT NULL CHECK (typeof(first_wrong_clue_bonus) = 'integer' AND first_wrong_clue_bonus BETWEEN 1 AND 12),
  second_wrong_clue_bonus INTEGER NOT NULL CHECK (typeof(second_wrong_clue_bonus) = 'integer' AND second_wrong_clue_bonus BETWEEN 1 AND 12),
  explanation TEXT NOT NULL,
  thumbnail TEXT,
  status TEXT NOT NULL CHECK (status IN ('DRAFT','PUBLISHED','PRIVATE','DELETED')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  published_at TEXT,
  CHECK ((type = 'OFFICIAL' AND author_id IS NULL) OR (type = 'COMMUNITY' AND author_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_stories_public ON stories(type,status,published_at,id);
CREATE INDEX IF NOT EXISTS idx_stories_author ON stories(author_id,status);

CREATE TABLE IF NOT EXISTS clues (
  id INTEGER PRIMARY KEY,
  story_id INTEGER NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  UNIQUE(story_id,display_order),
  UNIQUE(story_id,title)
);

CREATE TABLE IF NOT EXISTS choices (
  id INTEGER PRIMARY KEY,
  story_id INTEGER NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  is_correct INTEGER NOT NULL CHECK (is_correct IN (0,1)),
  UNIQUE(story_id,display_order)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_correct_choice ON choices(story_id) WHERE is_correct = 1;

CREATE TABLE IF NOT EXISTS game_sessions (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  story_id INTEGER NOT NULL REFERENCES stories(id) ON DELETE RESTRICT,
  attempt_no INTEGER NOT NULL CHECK (attempt_no >= 1),
  attempts_used INTEGER NOT NULL DEFAULT 0 CHECK (attempts_used BETWEEN 0 AND 3),
  status TEXT NOT NULL CHECK (status IN ('IN_PROGRESS','CLEARED','FAILED')),
  started_at TEXT NOT NULL,
  finished_at TEXT,
  UNIQUE(user_id,story_id,attempt_no),
  CHECK (
    (status = 'IN_PROGRESS' AND finished_at IS NULL AND attempts_used < 3) OR
    (status = 'CLEARED' AND finished_at IS NOT NULL AND attempts_used BETWEEN 1 AND 3) OR
    (status = 'FAILED' AND finished_at IS NOT NULL AND attempts_used = 3)
  )
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_active_game ON game_sessions(user_id,story_id) WHERE status = 'IN_PROGRESS';
CREATE INDEX IF NOT EXISTS idx_sessions_user ON game_sessions(user_id,started_at);
CREATE INDEX IF NOT EXISTS idx_sessions_story ON game_sessions(story_id,attempt_no,status);

CREATE TABLE IF NOT EXISTS clue_unlocks (
  session_id INTEGER NOT NULL REFERENCES game_sessions(id) ON DELETE RESTRICT,
  clue_id INTEGER NOT NULL REFERENCES clues(id) ON DELETE RESTRICT,
  unlocked_at TEXT NOT NULL,
  PRIMARY KEY(session_id,clue_id)
);

CREATE TABLE IF NOT EXISTS answer_attempts (
  id INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES game_sessions(id) ON DELETE RESTRICT,
  choice_id INTEGER NOT NULL REFERENCES choices(id) ON DELETE RESTRICT,
  attempt_number INTEGER NOT NULL CHECK (attempt_number BETWEEN 1 AND 3),
  is_correct INTEGER NOT NULL CHECK (is_correct IN (0,1)),
  request_id TEXT NOT NULL,
  response_json TEXT NOT NULL,
  submitted_at TEXT NOT NULL,
  UNIQUE(session_id,attempt_number),
  UNIQUE(session_id,choice_id),
  UNIQUE(session_id,request_id)
);

CREATE TABLE IF NOT EXISTS story_likes (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  story_id INTEGER NOT NULL REFERENCES stories(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  PRIMARY KEY(user_id,story_id)
);
CREATE INDEX IF NOT EXISTS idx_likes_story ON story_likes(story_id);

CREATE TABLE IF NOT EXISTS score_records (
  id INTEGER PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  story_id INTEGER NOT NULL REFERENCES stories(id) ON DELETE RESTRICT,
  session_id INTEGER NOT NULL UNIQUE REFERENCES game_sessions(id) ON DELETE RESTRICT,
  score INTEGER NOT NULL CHECK (score >= 0),
  created_at TEXT NOT NULL,
  UNIQUE(user_id,story_id)
);
CREATE INDEX IF NOT EXISTS idx_scores_user ON score_records(user_id);
