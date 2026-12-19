import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { storyApi } from '../api/storyApi.js';
import { categoryLabels, difficultyLabels } from '../components/story/storyLabels.js';

const statusLabels = { DRAFT: '임시저장', PUBLISHED: '게시됨', PRIVATE: '비공개' };
export default function MyStoriesPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingId, setPendingId] = useState(null);
  const lock = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    storyApi.mine(controller.signal).then((data) => { setItems(data.items); setLoading(false); })
      .catch((failure) => { if (failure.name !== 'AbortError') { setError(failure.message); setLoading(false); } });
    return () => controller.abort();
  }, []);
  async function action(story, operation) {
    if (lock.current || !window.confirm(operation === 'delete' ? '이 스토리를 삭제할까요? 복원할 수 없습니다.' : operation === 'PRIVATE' ? '이 스토리를 비공개할까요?' : '이 스토리를 게시할까요?')) return;
    lock.current = true; setPendingId(story.id); setError('');
    try {
      if (operation === 'delete') { await storyApi.remove(story.id); setItems((current) => current.filter((item) => item.id !== story.id)); }
      else { await storyApi.status(story.id, operation); setItems((current) => current.map((item) => item.id === story.id ? { ...item, status: operation } : item)); }
    } catch (failure) { setError(failure.message); }
    finally { lock.current = false; setPendingId(null); }
  }
  return <main className="container my-stories-page"><span className="eyebrow">MY CASE FILES</span><h1>내 스토리</h1>
    <p>게시된 스토리는 다른 사용자가 플레이할 수 있습니다. 플레이 기록이 생기면 내용 수정을 잠급니다.</p>
    <Link className="button-link" to="/create">새 스토리 제작</Link>
    {loading && <p role="status">내 스토리를 불러오는 중입니다.</p>}
    {error && <p role="alert" className="error">{error}</p>}
    {!loading && items.length === 0 && <div className="state-panel"><p>아직 제작한 스토리가 없습니다.</p></div>}
    <div className="my-story-list">{items.map((story) => <article className="story-card" key={story.id}>
      <div className="story-card-top"><span className="story-type">USER STORY · {statusLabels[story.status]}</span><span className={`difficulty difficulty-${story.difficulty.toLowerCase()}`}>{difficultyLabels[story.difficulty]}</span></div>
      <h2>{story.title}</h2><p>{categoryLabels[story.category]} {story.locked && '· 플레이 이력으로 수정 잠금'}</p>
      <div className="story-meta"><span>플레이 {story.playCount}</span><span>좋아요 {story.likeCount}</span></div>
      <div className="my-story-actions"><Link to={`/stories/${story.id}/edit`}>{story.locked ? '관리' : '편집'}</Link>
        {story.status === 'PUBLISHED' && <Link to={`/stories/${story.id}`}>공개 페이지</Link>}
        {story.status === 'PUBLISHED' && <button disabled={pendingId !== null} type="button" onClick={() => action(story, 'PRIVATE')}>비공개</button>}
        {story.status === 'PRIVATE' && <button disabled={pendingId !== null} type="button" onClick={() => action(story, 'PUBLISHED')}>재게시</button>}
        {story.status !== 'DRAFT' && <button disabled={pendingId !== null} type="button" onClick={() => action(story, 'delete')}>삭제</button>}
        {story.status === 'DRAFT' && <button disabled={pendingId !== null} type="button" onClick={() => action(story, 'delete')}>삭제</button>}
      </div></article>)}</div>
  </main>;
}
