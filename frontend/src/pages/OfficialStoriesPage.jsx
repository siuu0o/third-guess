import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { storyApi } from '../api/storyApi.js';
import StoryCard from '../components/story/StoryCard.jsx';
import { categoryLabels, difficultyLabels } from '../components/story/storyLabels.js';

export default function OfficialStoriesPage() {
  const [params, setParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(params.get('search') || '');
  const [state, setState] = useState({ status: 'loading', data: null });
  const [retry, setRetry] = useState(0);
  const difficulty = params.get('difficulty') || '';
  const category = params.get('category') || '';
  const sort = params.get('sort') || 'latest';
  const page = Math.max(1, Number(params.get('page')) || 1);

  function change(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    next.delete('page');
    setParams(next);
  }

  useEffect(() => { setSearchInput(params.get('search') || ''); }, [params]);
  useEffect(() => {
    const current = params.get('search') || '';
    if (searchInput === current) return;
    const timer = setTimeout(() => change('search', searchInput.trim()), 300);
    return () => clearTimeout(timer);
  }, [searchInput, params]);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams(params);
    query.set('type', 'OFFICIAL');
    setState({ status: 'loading', data: null });
    storyApi.list(query, controller.signal)
      .then((data) => setState({ status: 'ready', data }))
      .catch((error) => { if (error.name !== 'AbortError') setState({ status: 'error', message: error.message }); });
    return () => controller.abort();
  }, [params, retry]);

  function goToPage(number) {
    const next = new URLSearchParams(params);
    next.set('page', String(number));
    setParams(next);
  }

  const data = state.data;
  return <main className="container stories-page">
    <span className="eyebrow">THE THIRD GUESS · OFFICIAL FILES</span>
    <h1>공식 사건 파일</h1>
    <p>사건을 고르고, 단서의 제목을 먼저 살펴보세요.</p>
    <div className="story-filters">
      <label>제목 검색<input type="search" value={searchInput} maxLength={100} onChange={(event) => setSearchInput(event.target.value)} placeholder="사건 제목" /></label>
      <label>난이도<select value={difficulty} onChange={(event) => change('difficulty', event.target.value)}><option value="">전체</option>{Object.entries(difficultyLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>카테고리<select value={category} onChange={(event) => change('category', event.target.value)}><option value="">전체</option>{Object.entries(categoryLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
      <label>정렬<select value={sort} onChange={(event) => change('sort', event.target.value)}><option value="latest">최신순</option><option value="popular">인기순</option><option value="clearRate">클리어율순</option></select></label>
    </div>
    {state.status === 'loading' && <p role="status">사건 파일을 불러오는 중…</p>}
    {state.status === 'error' && <div className="state-panel" role="alert"><p>사건 파일을 불러오지 못했습니다. {state.message}</p><button onClick={() => setRetry((value) => value + 1)}>다시 시도</button></div>}
    {state.status === 'ready' && <>
      <p className="results-count">총 {data.meta.totalCount}개</p>
      {data.items.length === 0 ? <div className="state-panel"><p>조건에 맞는 사건이 없습니다.</p><button onClick={() => setParams(new URLSearchParams())}>필터 초기화</button></div> : <div className="story-grid">{data.items.map((story) => <StoryCard key={story.id} story={story} />)}</div>}
      {data.meta.totalPages > 1 && <nav className="pagination" aria-label="페이지 이동">
        <button disabled={page <= 1} onClick={() => goToPage(page - 1)}>이전</button>
        <span>{page} / {data.meta.totalPages}</span>
        <button disabled={page >= data.meta.totalPages} onClick={() => goToPage(page + 1)}>다음</button>
      </nav>}
    </>}
    <p className="subtle-link"><Link to="/">홈으로 돌아가기</Link></p>
  </main>;
}
