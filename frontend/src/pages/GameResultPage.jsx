import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { gameApi } from '../api/gameApi.js';
import { difficultyLabels, scoreMultipliers } from '../components/story/storyLabels.js';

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
    <section className="score-panel" aria-label="공식 점수">
      {result.scoreEligible
        ? result.scoreEarned === null
          ? <p>공식 첫 도전이지만 점수 기능 도입 전에 끝난 기록이라 점수가 없습니다.</p>
          : <><span className="score-label">공식 점수</span><strong className="score-value">{result.scoreEarned}점</strong><p>{result.status === 'CLEARED' ? `${result.attemptsUsed}회 만에 해결 · ${difficultyLabels[result.difficulty]} 난이도 배율 ×${scoreMultipliers[result.difficulty]}` : '첫 도전 실패는 0점으로 기록됩니다.'} <Link to="/ranking">랭킹 보기</Link></p></>
        : <p>{result.type === 'OFFICIAL' ? `${result.attemptNo}번째 도전은 랭킹 점수에 반영되지 않습니다.` : '사용자 스토리는 랭킹 점수가 없습니다.'}</p>}
    </section>
    <section className="case-section"><h2>정답</h2><p>{result.correctChoiceContent}</p><h2>해설</h2><p>{result.explanation}</p></section>
    <section className="case-section"><h2>정답 제출 기록</h2><ol className="result-attempts">{result.answerAttempts.map((attempt) => <li key={attempt.attemptNumber}>{attempt.attemptNumber}회 · {attempt.choiceContent} · {attempt.isCorrect ? '정답' : '오답'}</li>)}</ol></section>
    <section className="case-section"><h2>전체 단서</h2><ol className="result-clues">{result.clues.map((clue) => <li key={clue.id}><strong>{clue.title}</strong><p>{clue.content}</p></li>)}</ol></section>
    <div className="hero-actions"><button type="button" disabled={pending} onClick={retry}>{pending ? '준비 중…' : '재도전'}</button><Link className="button-link secondary-link" to={result.type === 'COMMUNITY' ? '/stories/community' : '/stories/official'}>다른 사건 보기</Link><Link className="button-link secondary-link" to="/mypage/history">플레이 기록</Link></div>
    {error && <p className="error" role="alert">{error}</p>}
  </main>;
}
