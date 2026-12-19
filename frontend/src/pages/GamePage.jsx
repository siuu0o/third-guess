import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { gameApi } from '../api/gameApi.js';
import { createRequestId } from '../utils/requestId.js';

export default function GamePage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: 'loading' });
  const [choiceId, setChoiceId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const lock = useRef(false);
  const pendingAnswer = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: 'loading' });
    gameApi.get(sessionId, controller.signal)
      .then((game) => setState({ status: 'ready', game }))
      .catch((failure) => {
        if (failure.name === 'AbortError') return;
        if (failure.status === 401) navigate('/login', { replace: true, state: { from: `/play/${sessionId}` } });
        else setState({ status: 'error', message: failure.message });
      });
    return () => controller.abort();
  }, [sessionId, navigate]);

  async function refresh() {
    const game = await gameApi.get(sessionId);
    setState({ status: 'ready', game });
    return game;
  }

  async function unlock(clueId) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await gameApi.unlock(sessionId, clueId);
      await refresh();
      setNotice(`「${response.clue.title}」 단서를 열었습니다. 남은 열람권 ${response.remainingClueUnlocks}개`);
    } catch (failure) {
      setError(failure.message);
      try { await refresh(); } catch { /* keep current view */ }
    } finally { lock.current = false; setBusy(false); }
  }

  async function submit() {
    if (!choiceId || lock.current) return;
    if (!window.confirm(`정답 제출 기회가 1회 소모됩니다. 이 선택지를 제출할까요?`)) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (!pendingAnswer.current || pendingAnswer.current.choiceId !== choiceId) pendingAnswer.current = { choiceId, requestId: createRequestId() };
      const response = await gameApi.answer(sessionId, choiceId, pendingAnswer.current.requestId);
      pendingAnswer.current = null;
      const game = await refresh();
      setChoiceId(null);
      if (response.status !== 'IN_PROGRESS' || game.status !== 'IN_PROGRESS') navigate(`/result/${sessionId}`, { replace: true });
      else setNotice(`오답입니다. 남은 정답 제출 ${response.remainingAttempts}회. 추가로 단서 ${response.additionalClueUnlocks}개를 열람할 수 있습니다.`);
    } catch (failure) {
      setError(failure.message);
      try {
        const game = await refresh();
        if (game.status !== 'IN_PROGRESS') navigate(`/result/${sessionId}`, { replace: true });
      } catch { /* allow same request ID retry */ }
    } finally { lock.current = false; setBusy(false); }
  }

  if (state.status === 'loading') return <main className="container game-page" role="status">게임 기록을 불러오는 중…</main>;
  if (state.status === 'error') return <main className="container game-page"><h1>게임을 불러오지 못했습니다.</h1><p role="alert">{state.message}</p><Link to="/stories/official">공식 사건 목록</Link></main>;
  const { game } = state;
  return <main className="container game-page">
    <Link to={`/stories/${game.story.id}`}>← 사건 정보</Link>
    <div className="game-heading"><div><span className="eyebrow">CASE {game.story.id} · 시도 {game.attemptNo}</span><h1>{game.story.title}</h1><p className="score-hint">{game.scoreEligible ? '공식 첫 도전입니다. 이번 결과가 랭킹 점수에 반영됩니다.' : game.story.type === 'OFFICIAL' ? '재도전은 랭킹 점수에 반영되지 않습니다.' : '사용자 스토리는 랭킹 점수가 없습니다.'}</p></div><div className="game-counters"><strong>남은 정답 제출 {game.remainingAttempts}회</strong><strong>단서 열람권 {game.remainingClueUnlocks}개</strong></div></div>
    {game.status !== 'IN_PROGRESS' && <div className="state-panel"><p>이 게임은 종료되었습니다.</p><Link to={`/result/${game.id}`}>결과 보기</Link></div>}
    <div className="game-layout">
      <div>
        <section className="case-section"><h2>사건 기록</h2><p>{game.story.description}</p></section>
        <section className="case-section"><h2>단서 선택</h2><p>제목을 보고 원하는 단서를 직접 열어보세요. 열람권은 다음 시도로 이월됩니다.</p><div className="game-clues">{game.story.clues.map((clue) => <article key={clue.id} className={`game-clue ${clue.unlocked ? 'unlocked' : ''}`}><h3>{clue.title}</h3>{clue.unlocked ? <p>{clue.content}</p> : <button type="button" disabled={busy || game.remainingClueUnlocks === 0 || game.status !== 'IN_PROGRESS'} onClick={() => unlock(clue.id)}>열어보기</button>}</article>)}</div></section>
      </div>
      <section className="case-section answer-panel"><h2>최종 질문</h2><p>{game.story.question}</p><div className="choice-list">{game.story.choices.map((choice) => <label key={choice.id} className={game.submittedChoiceIds.includes(choice.id) ? 'choice submitted' : 'choice'}><input type="radio" name="answer" value={choice.id} checked={choiceId === choice.id} disabled={busy || game.status !== 'IN_PROGRESS' || game.submittedChoiceIds.includes(choice.id)} onChange={() => setChoiceId(choice.id)} /><span>{choice.content}</span>{game.submittedChoiceIds.includes(choice.id) && <small>이미 제출함</small>}</label>)}</div><button type="button" disabled={!choiceId || busy || game.status !== 'IN_PROGRESS'} onClick={submit}>{busy ? '처리 중…' : '정답 제출'}</button></section>
    </div>
    {notice && <p className="success" role="status">{notice}</p>}
    {error && <p className="error" role="alert">{error}</p>}
  </main>;
}
