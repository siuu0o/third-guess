import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { storyApi } from '../api/storyApi.js';
import { gameApi } from '../api/gameApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { categoryLabels, difficultyLabels } from '../components/story/storyLabels.js';

export default function StoryDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, loading } = useAuth();
  const [state, setState] = useState({ status: 'loading' });
  const [retry, setRetry] = useState(0);
  const [notice, setNotice] = useState('');
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  useEffect(() => {
    if (loading) return undefined;
    const controller = new AbortController();
    setState({ status: 'loading' });
    storyApi.detail(id, controller.signal)
      .then((story) => setState({ status: 'ready', story }))
      .catch((error) => { if (error.name !== 'AbortError') setState({ status: error.status === 404 ? 'missing' : 'error', message: error.message }); });
    return () => controller.abort();
  }, [id, retry, loading, user?.id]);

  async function begin(story) {
    if (lock.current || loading) return;
    if (!user) { navigate('/login', { state: { from: `/stories/${id}` } }); return; }
    lock.current = true;
    setPending(true);
    setNotice('');
    try {
      const game = story.lastSessionId && story.progressStatus !== 'IN_PROGRESS'
        ? await gameApi.retry(story.lastSessionId) : await gameApi.start(story.id);
      navigate(`/play/${game.id}`);
    } catch (error) { setNotice(error.message); }
    finally { lock.current = false; setPending(false); }
  }

  if (state.status === 'loading') return <main className="container story-detail" role="status">사건 파일을 불러오는 중…</main>;
  if (state.status !== 'ready') return <main className="container story-detail"><h1>{state.status === 'missing' ? '사건을 찾을 수 없습니다.' : '사건 파일을 불러오지 못했습니다.'}</h1><p role="alert">{state.message}</p>{state.status === 'error' && <button onClick={() => setRetry((value) => value + 1)}>다시 시도</button>}<p><Link to="/stories/official">공식 사건 목록</Link></p></main>;
  const { story } = state;
  return <main className="container story-detail">
    {location.state?.published && <p className="success" role="status">스토리가 게시되었습니다. 다른 사용자가 지금 플레이할 수 있습니다.</p>}
    <Link to={story.type === 'OFFICIAL' ? '/stories/official' : '/stories/community'} className="back-link">← {story.type === 'OFFICIAL' ? '공식 사건' : '사용자 스토리'} 목록</Link>
    <div className="story-detail-head"><span className="eyebrow">{story.type === 'OFFICIAL' ? 'OFFICIAL' : 'COMMUNITY'} CASE · {categoryLabels[story.category]}</span><span className={`difficulty difficulty-${story.difficulty.toLowerCase()}`}>{difficultyLabels[story.difficulty]}</span></div>
    <h1>{story.title}</h1>
    <p className="story-byline">{story.author}</p>
    <section className="case-section"><h2>사건 기록</h2><p>{story.description}</p></section>
    <section className="case-section"><h2>풀어야 할 질문</h2><p>{story.question}</p></section>
    <section className="case-section"><h2>단서 목록</h2><p>제목만 공개됩니다. 게임 단계에서 직접 선택해 본문을 열람할 수 있습니다.</p><ol className="clue-titles">{story.clues.map((clue) => <li key={clue.id}>{clue.title} <span>잠김</span></li>)}</ol><p>최초 열람 {story.cluePolicy.initial}개 · 첫 오답 후 +{story.cluePolicy.afterFirstWrong}개 · 둘째 오답 후 +{story.cluePolicy.afterSecondWrong}개</p></section>
    <div className="hero-actions">
      {story.lastSessionId && story.progressStatus !== 'IN_PROGRESS' && <Link className="button-link secondary-link" to={`/result/${story.lastSessionId}`}>지난 결과 보기</Link>}
      {story.isAuthor ? <><span className="muted-notice">제작자는 자신의 스토리를 플레이할 수 없습니다.</span><Link className="button-link secondary-link" to={`/stories/${story.id}/edit`}>스토리 관리</Link></> : <button type="button" disabled={pending || loading} onClick={() => begin(story)}>{pending ? '준비 중…' : story.progressStatus === 'IN_PROGRESS' ? '이어하기' : story.lastSessionId ? '재도전' : '게임 시작'}</button>}
    </div>
    {notice && <p role="status" className="muted-notice">{notice}</p>}
  </main>;
}
