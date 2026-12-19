import { HttpError, badInput } from '../utils/httpError.js';
import { calculateScore, isScoreEligible, recordScore } from './recordService.js';

const fail = (status, code, message) => { throw new HttpError(status, code, message); };
const positiveId = (value) => {
  if (!/^[1-9]\d*$/.test(String(value)) || !Number.isSafeInteger(Number(value))) throw badInput();
  return Number(value);
};
const policy = (row) => ({ initial: row.initial_clue_limit, afterFirstWrong: row.first_wrong_clue_bonus, afterSecondWrong: row.second_wrong_clue_bonus });
const limitFor = (row, total, wrong) => Math.min(total, row.initial_clue_limit + (wrong >= 1 ? row.first_wrong_clue_bonus : 0) + (wrong >= 2 ? row.second_wrong_clue_bonus : 0));

function session(db, id, userId) {
  const row = db.prepare(`SELECT gs.id,gs.user_id,gs.story_id,gs.attempt_no,gs.attempts_used,gs.status,gs.started_at,gs.finished_at,
    s.title,s.type,s.description,s.question,s.difficulty,s.explanation,
    s.initial_clue_limit,s.first_wrong_clue_bonus,s.second_wrong_clue_bonus
    FROM game_sessions gs JOIN stories s ON s.id=gs.story_id WHERE gs.id=?`).get(positiveId(id));
  if (!row) fail(404, 'NOT_FOUND', '게임을 찾을 수 없습니다.');
  if (row.user_id !== userId) fail(403, 'FORBIDDEN', '다른 사용자의 게임입니다.');
  return row;
}

function totalClues(db, storyId) {
  return db.prepare('SELECT count(*) AS count FROM clues WHERE story_id=?').get(storyId).count;
}

function unlockedCount(db, sessionId) {
  return db.prepare('SELECT count(*) AS count FROM clue_unlocks WHERE session_id=?').get(sessionId).count;
}

export function getGame(db, id, userId) {
  const row = session(db, id, userId);
  const clues = db.prepare(`SELECT c.id,c.title,c.content,
    EXISTS(SELECT 1 FROM clue_unlocks cu WHERE cu.session_id=? AND cu.clue_id=c.id) AS unlocked
    FROM clues c WHERE c.story_id=? ORDER BY c.display_order`).all(row.id, row.story_id);
  const choices = db.prepare('SELECT id,content FROM choices WHERE story_id=? ORDER BY display_order').all(row.story_id);
  const submittedChoiceIds = db.prepare('SELECT choice_id FROM answer_attempts WHERE session_id=? ORDER BY attempt_number').all(row.id).map((item) => item.choice_id);
  const unlocked = clues.filter((clue) => clue.unlocked).length;
  const clueLimit = limitFor(row, clues.length, row.attempts_used);
  return {
    id: row.id,
    story: {
      id: row.story_id, title: row.title, type: row.type, description: row.description,
      question: row.question, difficulty: row.difficulty,
      clues: clues.map((clue) => clue.unlocked ? { id: clue.id, title: clue.title, content: clue.content, unlocked: true } : { id: clue.id, title: clue.title, unlocked: false }),
      choices,
    },
    status: row.status, attemptNo: row.attempt_no, attemptsUsed: row.attempts_used,
    scoreEligible: isScoreEligible(row.type, row.attempt_no),
    remainingAttempts: row.status === 'IN_PROGRESS' ? 3 - row.attempts_used : 0,
    cluePolicy: policy(row), totalClues: clues.length, clueLimit,
    remainingClueUnlocks: row.status === 'IN_PROGRESS' ? Math.max(0, clueLimit - unlocked) : 0,
    submittedChoiceIds, startedAt: row.started_at, finishedAt: row.finished_at,
  };
}

export function startGame(db, rawStoryId, userId) {
  const storyId = positiveId(rawStoryId);
  const create = db.transaction(() => {
    const story = db.prepare('SELECT id,type,author_id,status FROM stories WHERE id=?').get(storyId);
    if (!story) fail(404, 'NOT_FOUND', '스토리를 찾을 수 없습니다.');
    const active = db.prepare("SELECT id FROM game_sessions WHERE user_id=? AND story_id=? AND status='IN_PROGRESS'").get(userId, storyId);
    if (active) return { id: active.id, created: false };
    if (story.status !== 'PUBLISHED') fail(404, 'NOT_FOUND', '공개된 스토리를 찾을 수 없습니다.');
    if (story.type === 'COMMUNITY' && story.author_id === userId) fail(403, 'FORBIDDEN', '자신이 만든 스토리는 플레이할 수 없습니다.');
    const past = db.prepare('SELECT id FROM game_sessions WHERE user_id=? AND story_id=? LIMIT 1').get(userId, storyId);
    if (past) fail(409, 'RETRY_REQUIRED', '재도전 버튼을 사용해 주세요.');
    const id = db.prepare("INSERT INTO game_sessions (user_id,story_id,attempt_no,attempts_used,status,started_at) VALUES (?,?,1,0,'IN_PROGRESS',?)")
      .run(userId, storyId, new Date().toISOString()).lastInsertRowid;
    return { id, created: true };
  }).immediate();
  return { created: create.created, game: getGame(db, create.id, userId) };
}

export function retryGame(db, rawId, userId) {
  const retry = db.transaction(() => {
    const previous = session(db, rawId, userId);
    if (previous.status === 'IN_PROGRESS') fail(409, 'GAME_NOT_FINISHED', '진행 중인 게임은 재도전할 수 없습니다.');
    const active = db.prepare("SELECT id FROM game_sessions WHERE user_id=? AND story_id=? AND status='IN_PROGRESS'").get(userId, previous.story_id);
    if (active) return { id: active.id, created: false };
    const story = db.prepare('SELECT status,type,author_id FROM stories WHERE id=?').get(previous.story_id);
    if (story.status !== 'PUBLISHED') fail(409, 'INVALID_STATE', '비공개 스토리는 재도전할 수 없습니다.');
    if (story.type === 'COMMUNITY' && story.author_id === userId) fail(403, 'FORBIDDEN', '자신이 만든 스토리는 플레이할 수 없습니다.');
    const nextNo = db.prepare('SELECT max(attempt_no)+1 AS nextNo FROM game_sessions WHERE user_id=? AND story_id=?').get(userId, previous.story_id).nextNo;
    const id = db.prepare("INSERT INTO game_sessions (user_id,story_id,attempt_no,attempts_used,status,started_at) VALUES (?,?,?,0,'IN_PROGRESS',?)")
      .run(userId, previous.story_id, nextNo, new Date().toISOString()).lastInsertRowid;
    return { id, created: true };
  }).immediate();
  return { created: retry.created, game: getGame(db, retry.id, userId) };
}

export function unlockClue(db, rawId, rawClueId, userId) {
  const clueId = positiveId(rawClueId);
  return db.transaction(() => {
    const row = session(db, rawId, userId);
    if (row.status !== 'IN_PROGRESS') fail(409, 'GAME_FINISHED', '종료된 게임입니다.');
    const clue = db.prepare('SELECT id,story_id,title,content FROM clues WHERE id=?').get(clueId);
    if (!clue) fail(404, 'NOT_FOUND', '단서를 찾을 수 없습니다.');
    if (clue.story_id !== row.story_id) fail(400, 'INVALID_CLUE', '다른 사건의 단서입니다.');
    const existing = db.prepare('SELECT 1 FROM clue_unlocks WHERE session_id=? AND clue_id=?').get(row.id, clueId);
    const limit = limitFor(row, totalClues(db, row.story_id), row.attempts_used);
    let used = unlockedCount(db, row.id);
    if (!existing) {
      if (used >= limit) fail(409, 'CLUE_LIMIT_REACHED', '남은 단서 열람권이 없습니다.');
      db.prepare('INSERT INTO clue_unlocks (session_id,clue_id,unlocked_at) VALUES (?,?,?)').run(row.id, clueId, new Date().toISOString());
      used++;
    }
    return { clue: { id: clue.id, title: clue.title, content: clue.content, unlocked: true }, clueLimit: limit, remainingClueUnlocks: limit - used };
  }).immediate();
}

export function submitAnswer(db, rawId, body, userId) {
  if (!body || typeof body !== 'object' || Array.isArray(body) || typeof body.requestId !== 'string' ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(body.requestId)) throw badInput();
  const choiceId = positiveId(body.choiceId);
  return db.transaction(() => {
    const row = session(db, rawId, userId);
    const prior = db.prepare('SELECT choice_id,response_json FROM answer_attempts WHERE session_id=? AND request_id=?').get(row.id, body.requestId);
    if (prior) {
      if (prior.choice_id !== choiceId) fail(409, 'REQUEST_ID_CONFLICT', '같은 요청 번호로 다른 선택지를 제출할 수 없습니다.');
      return JSON.parse(prior.response_json);
    }
    if (row.status !== 'IN_PROGRESS') fail(409, 'GAME_FINISHED', '종료된 게임입니다.');
    const choice = db.prepare('SELECT id,story_id,is_correct FROM choices WHERE id=?').get(choiceId);
    if (!choice || choice.story_id !== row.story_id) fail(400, 'BAD_INPUT', '이 사건의 선택지가 아닙니다.');
    if (db.prepare('SELECT 1 FROM answer_attempts WHERE session_id=? AND choice_id=?').get(row.id, choiceId)) fail(409, 'DUPLICATE_ANSWER', '이미 제출한 선택지입니다.');
    const attempts = row.attempts_used + 1;
    const correct = choice.is_correct === 1;
    const status = correct ? 'CLEARED' : attempts === 3 ? 'FAILED' : 'IN_PROGRESS';
    const total = totalClues(db, row.story_id);
    const before = limitFor(row, total, row.attempts_used);
    const after = limitFor(row, total, attempts);
    const remaining = status === 'IN_PROGRESS' ? Math.max(0, after - unlockedCount(db, row.id)) : 0;
    // 공식 첫 도전만 점수 대상(진행 중 0, 종료 시 확정). 재도전·사용자 스토리는 null
    const eligible = isScoreEligible(row.type, row.attempt_no);
    const score = eligible ? calculateScore(status, attempts, row.difficulty) : null;
    const response = {
      isCorrect: correct, status, attemptsUsed: attempts,
      remainingAttempts: status === 'IN_PROGRESS' ? 3 - attempts : 0,
      clueLimit: after, remainingClueUnlocks: remaining,
      additionalClueUnlocks: status === 'IN_PROGRESS' && !correct ? after - before : 0,
      scoreEarned: score,
    };
    const now = new Date().toISOString();
    db.prepare('UPDATE game_sessions SET attempts_used=?,status=?,finished_at=? WHERE id=?')
      .run(attempts, status, status === 'IN_PROGRESS' ? null : now, row.id);
    db.prepare('INSERT INTO answer_attempts (session_id,choice_id,attempt_number,is_correct,request_id,response_json,submitted_at) VALUES (?,?,?,?,?,?,?)')
      .run(row.id, choiceId, attempts, Number(correct), body.requestId, JSON.stringify(response), now);
    if (eligible && status !== 'IN_PROGRESS') recordScore(db, { userId, storyId: row.story_id, sessionId: row.id, score, at: now });
    return response;
  }).immediate();
}

export function getResult(db, rawId, userId) {
  const row = session(db, rawId, userId);
  if (row.status === 'IN_PROGRESS') fail(409, 'GAME_NOT_FINISHED', '게임이 아직 끝나지 않았습니다.');
  const correct = db.prepare('SELECT id,content FROM choices WHERE story_id=? AND is_correct=1').get(row.story_id);
  const clues = db.prepare('SELECT id,title,content FROM clues WHERE story_id=? ORDER BY display_order').all(row.story_id);
  const attempts = db.prepare(`SELECT aa.attempt_number,aa.choice_id,aa.is_correct,aa.submitted_at,c.content
    FROM answer_attempts aa JOIN choices c ON c.id=aa.choice_id WHERE aa.session_id=? ORDER BY aa.attempt_number`).all(row.id);
  const eligible = isScoreEligible(row.type, row.attempt_no);
  const record = eligible ? db.prepare('SELECT score FROM score_records WHERE session_id=?').get(row.id) : null;
  return {
    sessionId: row.id, storyId: row.story_id, title: row.title, type: row.type, difficulty: row.difficulty, status: row.status,
    attemptsUsed: row.attempts_used, attemptNo: row.attempt_no,
    correctChoiceId: correct.id, correctChoiceContent: correct.content, explanation: row.explanation,
    scoreEarned: record ? record.score : null, scoreEligible: eligible,
    startedAt: row.started_at, finishedAt: row.finished_at,
    durationSeconds: Math.max(0, Math.floor((Date.parse(row.finished_at) - Date.parse(row.started_at)) / 1000)),
    usedClueCount: unlockedCount(db, row.id), clues,
    answerAttempts: attempts.map((attempt) => ({ attemptNumber: attempt.attempt_number, choiceId: attempt.choice_id,
      choiceContent: attempt.content, isCorrect: Boolean(attempt.is_correct), submittedAt: attempt.submitted_at })),
  };
}
