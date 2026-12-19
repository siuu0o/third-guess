import { HttpError, badInput } from '../utils/httpError.js';

const categories = new Set(['MYSTERY', 'PSYCHOLOGY', 'CRIME', 'HORROR', 'SF', 'DAILY', 'TWIST', 'LOGIC', 'OTHER']);
const defaults = { EASY: [4, 1, 1], NORMAL: [2, 2, 2], HARD: [2, 2, 1], EXPERT: [1, 1, 2] };
const fields = new Set(['title', 'description', 'question', 'category', 'difficulty', 'cluePolicy', 'clues', 'choices', 'correctChoiceIndex', 'explanation', 'thumbnail']);
const emptyClueTitle = (i) => `\uE000draft-empty:${i}`;
const invalid = (field, message) => { throw new HttpError(400, 'INVALID_STORY', `${field}: ${message}`); };
const idOf = (raw) => {
  if (!/^[1-9]\d*$/.test(String(raw)) || !Number.isSafeInteger(Number(raw))) throw badInput();
  return Number(raw);
};
const plain = (value, name, min, max, required = true) => {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string') invalid(name, '문자열을 입력해 주세요.');
  const text = value.trim();
  if (text.includes('\uE000')) invalid(name, '허용되지 않는 문자가 포함되어 있습니다.');
  if (text.length < min || text.length > max) invalid(name, `${min}~${max}자로 입력해 주세요.`);
  return text;
};
const unique = (items) => new Set(items.map((item) => item.toLocaleLowerCase('ko-KR'))).size === items.length;

export function validateStory(body, published = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badInput();
  for (const key of Object.keys(body)) if (!fields.has(key)) invalid(key, '허용되지 않는 필드입니다.');
  const difficulty = body.difficulty === undefined ? 'NORMAL' : body.difficulty;
  if (!Object.hasOwn(defaults, difficulty)) invalid('difficulty', '유효하지 않은 난이도입니다.');
  const category = body.category === undefined ? 'MYSTERY' : body.category;
  if (!categories.has(category)) invalid('category', '유효하지 않은 카테고리입니다.');
  const title = plain(body.title, 'title', 1, 80);
  const description = plain(body.description, 'description', published ? 20 : 0, 3000, !published ? false : true);
  const question = plain(body.question, 'question', published ? 1 : 0, 300, !published ? false : true);
  const explanation = plain(body.explanation, 'explanation', published ? 1 : 0, 2000, !published ? false : true);
  const thumbnail = body.thumbnail === undefined || body.thumbnail === null || body.thumbnail === '' ? null : body.thumbnail;
  if (thumbnail !== null && ![...categories].map((c) => c.toLowerCase()).includes(thumbnail)) invalid('thumbnail', '서버 이미지 키만 사용할 수 있습니다.');
  const p = body.cluePolicy === undefined ? Object.fromEntries(['initial', 'afterFirstWrong', 'afterSecondWrong'].map((k, i) => [k, defaults[difficulty][i]])) : body.cluePolicy;
  if (!p || typeof p !== 'object' || Array.isArray(p) || Object.keys(p).length !== 3 ||
      !['initial', 'afterFirstWrong', 'afterSecondWrong'].every((key) => Number.isInteger(p[key]) && p[key] >= 1 && p[key] <= 12)) invalid('cluePolicy', '각 열람권은 1~12의 정수여야 합니다.');
  const clues = body.clues === undefined ? [] : body.clues;
  if (!Array.isArray(clues) || clues.length > 12 || (published && clues.length < 3)) invalid('clues', '단서는 게시 시 3~12개여야 합니다.');
  const normalizedClues = clues.map((clue, i) => {
    if (!clue || typeof clue !== 'object' || Array.isArray(clue) || Object.keys(clue).some((key) => !['title', 'content'].includes(key))) invalid(`clues[${i}]`, '제목과 본문을 입력해 주세요.');
    return { title: plain(clue.title, `clues[${i}].title`, published ? 1 : 0, 60, published), content: plain(clue.content, `clues[${i}].content`, published ? 1 : 0, 500, published) };
  });
  if (!unique(normalizedClues.map((clue) => clue.title).filter(Boolean))) invalid('clues', '단서 제목을 중복할 수 없습니다.');
  const choices = body.choices === undefined ? [] : body.choices;
  if (!Array.isArray(choices) || choices.length > 6 || (published && choices.length !== 6)) invalid('choices', '선택지는 게시 시 정확히 6개여야 합니다.');
  const normalizedChoices = choices.map((choice, i) => plain(choice, `choices[${i}]`, published ? 1 : 0, 300, published));
  if (!unique(normalizedChoices.filter(Boolean))) invalid('choices', '선택지가 중복되었습니다.');
  const correctChoiceIndex = body.correctChoiceIndex === undefined || body.correctChoiceIndex === null ? null : body.correctChoiceIndex;
  if (correctChoiceIndex !== null && (!Number.isInteger(correctChoiceIndex) || correctChoiceIndex < 0 || correctChoiceIndex >= choices.length)) invalid('correctChoiceIndex', '선택지 번호가 유효하지 않습니다.');
  if (published && correctChoiceIndex === null) invalid('correctChoiceIndex', '정답을 하나 선택해 주세요.');
  if (published && (p.initial >= clues.length || p.initial + p.afterFirstWrong + p.afterSecondWrong > clues.length)) invalid('cluePolicy', '열람권 합계가 단서 수를 초과하거나 최초 열람권이 단서 수 이상입니다.');
  return { title, description, question, explanation, category, difficulty, thumbnail, cluePolicy: p, clues: normalizedClues, choices: normalizedChoices, correctChoiceIndex };
}

function owned(db, rawId, userId) {
  const row = db.prepare('SELECT * FROM stories WHERE id=?').get(idOf(rawId));
  if (!row) throw new HttpError(404, 'NOT_FOUND', '스토리를 찾을 수 없습니다.');
  if (row.type !== 'COMMUNITY' || row.author_id !== userId) throw new HttpError(403, 'FORBIDDEN', '이 스토리를 관리할 수 없습니다.');
  if (row.status === 'DELETED') throw new HttpError(404, 'NOT_FOUND', '삭제된 스토리입니다.');
  return row;
}
const played = (db, id) => Boolean(db.prepare('SELECT 1 FROM game_sessions WHERE story_id=? LIMIT 1').get(id));
function editData(db, row) {
  const clues = db.prepare('SELECT title,content,display_order FROM clues WHERE story_id=? ORDER BY display_order').all(row.id)
    .map((clue) => ({ title: clue.title === emptyClueTitle(clue.display_order) ? '' : clue.title, content: clue.content }));
  const choices = db.prepare('SELECT content,is_correct FROM choices WHERE story_id=? ORDER BY display_order').all(row.id);
  return { id: row.id, status: row.status, type: row.type, title: row.title, description: row.description, question: row.question,
    category: row.category, difficulty: row.difficulty, thumbnail: row.thumbnail, explanation: row.explanation,
    cluePolicy: { initial: row.initial_clue_limit, afterFirstWrong: row.first_wrong_clue_bonus, afterSecondWrong: row.second_wrong_clue_bonus },
    clues, choices: choices.map((choice) => choice.content), correctChoiceIndex: choices.findIndex((choice) => choice.is_correct === 1), locked: played(db, row.id) };
}
export function getCommunityStoryForEdit(db, id, userId) { return editData(db, owned(db, id, userId)); }
export function listMyStories(db, userId) {
  return db.prepare(`SELECT s.id,s.title,s.status,s.category,s.difficulty,s.created_at AS createdAt,s.updated_at AS updatedAt,s.published_at AS publishedAt,
    EXISTS(SELECT 1 FROM game_sessions g WHERE g.story_id=s.id) AS locked,
    (SELECT count(*) FROM story_likes sl WHERE sl.story_id=s.id) AS likeCount,
    (SELECT count(*) FROM game_sessions g WHERE g.story_id=s.id AND g.attempt_no=1 AND g.status IN ('CLEARED','FAILED')) AS playCount FROM stories s
    WHERE s.type='COMMUNITY' AND s.author_id=? AND s.status!='DELETED' ORDER BY s.updated_at DESC,s.id DESC`).all(userId).map((r) => ({ ...r, locked: Boolean(r.locked) }));
}
function saveChildren(db, id, data) {
  const addClue = db.prepare('INSERT INTO clues (story_id,title,content,display_order) VALUES (?,?,?,?)');
  const addChoice = db.prepare('INSERT INTO choices (story_id,content,display_order,is_correct) VALUES (?,?,?,?)');
  data.clues.forEach((clue, i) => addClue.run(id, clue.title || emptyClueTitle(i), clue.content, i));
  data.choices.forEach((choice, i) => addChoice.run(id, choice, i, Number(i === data.correctChoiceIndex)));
}
export function createCommunityStory(db, userId, body) {
  const data = validateStory(body);
  return db.transaction(() => {
    const now = new Date().toISOString();
    const result = db.prepare(`INSERT INTO stories (author_id,type,title,description,question,category,difficulty,initial_clue_limit,first_wrong_clue_bonus,second_wrong_clue_bonus,explanation,thumbnail,status,created_at,updated_at)
      VALUES (?,'COMMUNITY',?,?,?,?,?,?,?,?,?,?,'DRAFT',?,?)`).run(userId, data.title, data.description, data.question, data.category, data.difficulty,
      data.cluePolicy.initial, data.cluePolicy.afterFirstWrong, data.cluePolicy.afterSecondWrong, data.explanation, data.thumbnail, now, now);
    saveChildren(db, result.lastInsertRowid, data);
    return { id: Number(result.lastInsertRowid), status: 'DRAFT' };
  }).immediate();
}
export function updateCommunityStory(db, id, userId, body) {
  return db.transaction(() => {
    const row = owned(db, id, userId);
    if (played(db, row.id)) throw new HttpError(409, 'STORY_LOCKED', '플레이 기록이 있어 내용을 수정할 수 없습니다.');
    const data = validateStory(body, row.status === 'PUBLISHED');
    db.prepare(`UPDATE stories SET title=?,description=?,question=?,category=?,difficulty=?,initial_clue_limit=?,first_wrong_clue_bonus=?,second_wrong_clue_bonus=?,explanation=?,thumbnail=?,updated_at=? WHERE id=?`)
      .run(data.title, data.description, data.question, data.category, data.difficulty, data.cluePolicy.initial,
        data.cluePolicy.afterFirstWrong, data.cluePolicy.afterSecondWrong, data.explanation, data.thumbnail, new Date().toISOString(), row.id);
    db.prepare('DELETE FROM clues WHERE story_id=?').run(row.id);
    db.prepare('DELETE FROM choices WHERE story_id=?').run(row.id);
    saveChildren(db, row.id, data);
    return { id: row.id, status: row.status };
  }).immediate();
}
export function setCommunityStoryStatus(db, id, userId, body) {
  if (!body || Object.keys(body).length !== 1 || !['PUBLISHED', 'PRIVATE'].includes(body.status)) throw badInput();
  return db.transaction(() => {
    const row = owned(db, id, userId);
    if (body.status === 'PRIVATE' && row.status !== 'PUBLISHED') throw new HttpError(409, 'INVALID_STATE', '게시된 스토리만 비공개할 수 있습니다.');
    if (body.status === 'PUBLISHED') {
      if (!['DRAFT', 'PRIVATE'].includes(row.status)) throw new HttpError(409, 'INVALID_STATE', '게시할 수 없는 상태입니다.');
      const data = editData(db, row);
      validateStory(Object.fromEntries([...fields].map((key) => [key, key === 'correctChoiceIndex' && data[key] < 0 ? null : data[key]])), true);
    }
    db.prepare('UPDATE stories SET status=?,updated_at=?,published_at=CASE WHEN ?=\'PUBLISHED\' THEN COALESCE(published_at,?) ELSE published_at END WHERE id=?')
      .run(body.status, new Date().toISOString(), body.status, new Date().toISOString(), row.id);
    return { id: row.id, status: body.status };
  }).immediate();
}
export function deleteCommunityStory(db, id, userId) {
  db.transaction(() => {
    const row = owned(db, id, userId);
    if (row.status === 'DRAFT' && !played(db, row.id)) db.prepare('DELETE FROM stories WHERE id=?').run(row.id);
    else db.prepare("UPDATE stories SET status='DELETED',updated_at=? WHERE id=?").run(new Date().toISOString(), row.id);
  }).immediate();
}
