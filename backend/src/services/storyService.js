import { HttpError, badInput } from '../utils/httpError.js';

const types = new Set(['OFFICIAL', 'COMMUNITY']);
const difficulties = new Set(['EASY', 'NORMAL', 'HARD', 'EXPERT']);
const categories = new Set(['MYSTERY', 'PSYCHOLOGY', 'CRIME', 'HORROR', 'SF', 'DAILY', 'TWIST', 'LOGIC', 'OTHER']);
const sorts = { latest: 's.published_at DESC, s.id DESC', popular: 'likeCount DESC, s.id DESC', clearRate: 'clearRate IS NULL, clearRate DESC, s.id DESC' };

function positiveInteger(value, fallback, max = Number.MAX_SAFE_INTEGER) {
  if (value === undefined) return fallback;
  if (!/^[1-9]\d*$/.test(String(value))) throw badInput();
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number > max) throw badInput();
  return number;
}

function parseFilters(query) {
  const type = query.type || null;
  const difficulty = query.difficulty || null;
  const category = query.category || null;
  const sort = query.sort || 'latest';
  const search = query.search === undefined ? '' : query.search;
  if ((type && !types.has(type)) || (difficulty && !difficulties.has(difficulty)) ||
      (category && !categories.has(category)) || !Object.hasOwn(sorts, sort) ||
      typeof search !== 'string' || search.length > 100) throw badInput();
  return { type, difficulty, category, sort, search: search.trim(), page: positiveInteger(query.page, 1), limit: positiveInteger(query.limit, 12, 50) };
}

function publicFields(row) {
  return {
    id: row.id, title: row.title, type: row.type, author: row.author || 'THE THIRD GUESS',
    difficulty: row.difficulty, category: row.category, thumbnail: row.thumbnail,
    likeCount: row.likeCount, clearRate: row.clearRate, playCount: row.playCount,
    publishedAt: row.published_at, liked: Boolean(row.liked), progressStatus: row.progressStatus,
  };
}

const statsSql = `
  (SELECT count(*) FROM story_likes sl WHERE sl.story_id=s.id) AS likeCount,
  (SELECT count(*) FROM game_sessions gs WHERE gs.story_id=s.id AND gs.attempt_no=1 AND gs.status IN ('CLEARED','FAILED')) AS playCount,
  (SELECT round(100.0*sum(CASE WHEN gs.status='CLEARED' THEN 1 ELSE 0 END)/count(*),1)
   FROM game_sessions gs WHERE gs.story_id=s.id AND gs.attempt_no=1 AND gs.status IN ('CLEARED','FAILED')) AS clearRate`;

export function listStories(db, query, userId = 0) {
  const { type, difficulty, category, sort, search, page, limit } = parseFilters(query);
  const where = ["s.status='PUBLISHED'"];
  const params = [];
  if (type) { where.push('s.type=?'); params.push(type); }
  if (difficulty) { where.push('s.difficulty=?'); params.push(difficulty); }
  if (category) { where.push('s.category=?'); params.push(category); }
  if (search) {
    where.push("(s.title LIKE ? ESCAPE '!' OR u.nickname LIKE ? ESCAPE '!')");
    const value = `%${search.replace(/[!%_]/g, (c) => `!${c}`)}%`;
    params.push(value, value);
  }
  const from = `FROM stories s LEFT JOIN users u ON u.id=s.author_id WHERE ${where.join(' AND ')}`;
  const totalCount = db.prepare(`SELECT count(*) AS count ${from}`).get(...params).count;
  const offset = (page - 1) * limit;
  if (!Number.isSafeInteger(offset)) throw badInput();
  const rows = db.prepare(`SELECT s.id,s.title,s.type,s.difficulty,s.category,s.thumbnail,s.published_at,
    u.nickname AS author, ${statsSql},
    EXISTS(SELECT 1 FROM story_likes sl WHERE sl.story_id=s.id AND sl.user_id=?) AS liked,
    COALESCE((SELECT gs.status FROM game_sessions gs WHERE gs.story_id=s.id AND gs.user_id=?
      ORDER BY CASE WHEN gs.status='IN_PROGRESS' THEN 0 ELSE 1 END, gs.started_at DESC, gs.id DESC LIMIT 1),'NOT_STARTED') AS progressStatus
    ${from} ORDER BY ${sorts[sort]} LIMIT ? OFFSET ?`).all(userId, userId, ...params, limit, offset);
  return { items: rows.map(publicFields), meta: { page, limit, totalCount, totalPages: Math.ceil(totalCount / limit) } };
}

export function getStory(db, rawId, userId = 0) {
  const id = positiveInteger(rawId);
  const row = db.prepare(`SELECT s.id,s.title,s.type,s.author_id,s.description,s.question,s.category,s.difficulty,s.thumbnail,
    s.initial_clue_limit,s.first_wrong_clue_bonus,s.second_wrong_clue_bonus,s.published_at,
    u.nickname AS author, ${statsSql},
    EXISTS(SELECT 1 FROM story_likes sl WHERE sl.story_id=s.id AND sl.user_id=?) AS liked,
    COALESCE((SELECT gs.status FROM game_sessions gs WHERE gs.story_id=s.id AND gs.user_id=?
      ORDER BY CASE WHEN gs.status='IN_PROGRESS' THEN 0 ELSE 1 END, gs.started_at DESC, gs.id DESC LIMIT 1),'NOT_STARTED') AS progressStatus
    FROM stories s LEFT JOIN users u ON u.id=s.author_id WHERE s.id=? AND s.status='PUBLISHED'`).get(userId, userId, id);
  if (!row) throw new HttpError(404, 'NOT_FOUND', '스토리를 찾을 수 없습니다.');
  const clues = db.prepare('SELECT id,title FROM clues WHERE story_id=? ORDER BY display_order').all(id);
  const lastSession = userId ? db.prepare(`SELECT id FROM game_sessions WHERE story_id=? AND user_id=?
    ORDER BY CASE WHEN status='IN_PROGRESS' THEN 0 ELSE 1 END, started_at DESC, id DESC LIMIT 1`).get(id, userId) : null;
  return { ...publicFields(row), isAuthor: row.type === 'COMMUNITY' && row.author_id === userId, description: row.description, question: row.question,
    cluePolicy: { initial: row.initial_clue_limit, afterFirstWrong: row.first_wrong_clue_bonus, afterSecondWrong: row.second_wrong_clue_bonus },
    totalClues: clues.length, clues, lastSessionId: lastSession?.id ?? null };
}
