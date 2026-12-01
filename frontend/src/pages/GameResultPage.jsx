import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { gameApi } from '../api/gameApi.js';

export default function GameResultPage() {
  const { sessionId } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: 'loading' });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    gameApi.result(sessionId, controller.signal)
      .then((result) => setState({ status: 'ready', result }))
      .catch((failure) => {
        if (failure.name === 'AbortError') return;
        if (failure.status === 401) navigate('/login', { replace: true, state: { from: `/result/${sessionId}` } });
        else setState({ status: 'error', message: failure.message });
      });
    return () => controller.abort();
  }, [sessionId, navigate]);

  async function retry() {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError('');
    try { const game = await gameApi.retry(sessionId); navigate(`/play/${game.id}`); }
    catch (failure) { setError(failure.message); }
    finally { lock.current = false; setPending(false); }
  }

  if (state.status === 'loading') return <main className="container result-page" role="status">결과를 불러오는 중…</main>;
  if (state.status === 'error') return <main className="container result-page"><h1>결과를 볼 수 없습니다.</h1><p role="alert">{state.message}</p><Link to="/stories/official">공식 사건 목록</Link></main>;
  const { result } = state;
  return <main className="container result-page">
    <span className="eyebrow">CASE CLOSED · {result.title}</span>
    <h1>{result.status === 'CLEARED' ? '사건 해결' : '사건 미해결'}</h1>
    <p>정답 제출 {result.attemptsUsed}회 · 열람한 단서 {result.usedClueCount}개 · 소요 시간 {Math.floor(result.durationSeconds / 60)}분 {result.durationSeconds % 60}초</p>
    <section className="case-section"><h2>정답</h2><p>{result.correctChoiceContent}</p><h2>해설</h2><p>{result.explanation}</p></section>
    <section className="case-section"><h2>정답 제출 기록</h2><ol className="result-attempts">{result.answerAttempts.map((attempt) => <li key={attempt.attemptNumber}>{attempt.attemptNumber}회 · {attempt.choiceContent} · {attempt.isCorrect ? '정답' : '오답'}</li>)}</ol></section>
    <section className="case-section"><h2>전체 단서</h2><ol className="result-clues">{result.clues.map((clue) => <li key={clue.id}><strong>{clue.title}</strong><p>{clue.content}</p></li>)}</ol></section>
    <div className="hero-actions"><button type="button" disabled={pending} onClick={retry}>{pending ? '준비 중…' : '재도전'}</button><Link className="button-link secondary-link" to="/stories/official">다른 사건 보기</Link></div>
    {error && <p className="error" role="alert">{error}</p>}
  </main>;
}
