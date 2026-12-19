import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { recordApi } from '../api/recordApi.js';
import { difficultyLabels } from '../components/story/storyLabels.js';

const statusLabels = { IN_PROGRESS: '진행 중', CLEARED: '성공', FAILED: '실패' };
const filters = [['', '전체'], ['IN_PROGRESS', '진행 중'], ['CLEARED', '성공'], ['FAILED', '실패']];
const formatDate = (value) => value ? new Date(value).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' }) : '—';

function StatsSummary() {
  const [state, setState] = useState({ status: 'loading' });
  useEffect(() => {
    const controller = new AbortController();
    recordApi.stats(controller.signal).then((stats) => setState({ status: 'ready', stats }))
      .catch((error) => { if (error.name !== 'AbortError') setState({ status: 'error', message: error.message }); });
    return () => controller.abort();
  }, []);
  if (state.status === 'loading') return <p role="status">기록 요약을 불러오는 중입니다.</p>;
  if (state.status === 'error') return <p role="alert" className="error">{state.message}</p>;
  const { stats } = state;
  return <section aria-label="기록 요약">
    <dl className="stats-grid">
      <div><dt>공식 점수</dt><dd>{stats.score}점</dd></div>
      <div><dt>랭킹</dt><dd>{stats.rank ? `${stats.rank}위` : '—'}</dd></div>
      <div><dt>해결한 사건</dt><dd>{stats.clearedCount}건</dd></div>
      <div><dt>첫 도전 클리어율</dt><dd>{stats.clearRate === null ? '—' : `${stats.clearRate}%`}</dd></div>
      <div><dt>제작한 스토리</dt><dd>{stats.createdStoryCount}개</dd></div>
    </dl>
    <p className="stats-note">해결한 사건은 재도전을 포함해 한 번이라도 성공한 사건 수입니다. 클리어율은 첫 도전을 마친 {stats.finishedCount}건 중 성공 비율입니다. <Link to="/ranking">전체 랭킹 보기</Link></p>
  </section>;
}

export default function HistoryPage() {
  const [params, setParams] = useSearchParams();
  const [state, setState] = useState({ status: 'loading' });
  const [retry, setRetry] = useState(0);
  const status = params.get('status') || '';
  const page = Math.max(1, Number(params.get('page')) || 1);

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ page: String(page) });
    if (status) query.set('status', status);
    setState({ status: 'loading' });
    recordApi.history(query, controller.signal).then((data) => setState({ status: 'ready', data }))
      .catch((error) => { if (error.name !== 'AbortError') setState({ status: 'error', message: error.message }); });
    return () => controller.abort();
  }, [status, page, retry]);

  function update(next) { const query = new URLSearchParams(); if (next.status) query.set('status', next.status); if (next.page > 1) query.set('page', String(next.page)); setParams(query); }
  const counts = state.data?.counts;

  return <main className="container history-page">
    <span className="eyebrow">MY CASE RECORDS</span>
    <h1>플레이 기록</h1>
    <StatsSummary />
    <div className="filter-chips" role="group" aria-label="상태 필터">{filters.map(([value, label]) => <button key={value || 'all'} type="button" className="chip" aria-pressed={status === value} onClick={() => update({ status: value, page: 1 })}>
      {label}{counts && ` ${value ? counts[value] : counts.IN_PROGRESS + counts.CLEARED + counts.FAILED}`}</button>)}</div>
    {state.status === 'loading' && <p role="status">기록을 불러오는 중입니다.</p>}
    {state.status === 'error' && <div className="state-panel" role="alert"><p>기록을 불러오지 못했습니다. {state.message}</p><button onClick={() => setRetry((n) => n + 1)}>다시 시도</button></div>}
    {state.status === 'ready' && <>
      {state.data.items.length === 0 ? <div className="state-panel"><p>{status ? '이 상태의 기록이 없습니다.' : '아직 플레이한 사건이 없습니다.'}</p><Link to="/stories/official">공식 사건 보기</Link></div> :
        <ul className="history-list">{state.data.items.map((item) => <li key={item.sessionId} className="history-item">
          <div className="history-main">
            <span className={`status-badge status-${item.status.toLowerCase()}`}>{statusLabels[item.status]}</span>
            <h2>{item.storyAvailable ? <Link to={`/stories/${item.storyId}`}>{item.title}</Link> : item.title}</h2>
            <p>{item.type === 'OFFICIAL' ? '공식' : '사용자'} · {difficultyLabels[item.difficulty]} · {item.attemptNo === 1 ? '첫 도전' : `${item.attemptNo}번째 도전`} · 정답 제출 {item.attemptsUsed}회{!item.storyAvailable && ' · 현재 비공개된 사건'}</p>
            <p className="history-date">시작 {formatDate(item.startedAt)}{item.finishedAt && ` · 종료 ${formatDate(item.finishedAt)}`}</p>
          </div>
          <div className="history-side">
            {item.scoreEligible && item.status !== 'IN_PROGRESS' && <strong className="history-score">{item.scoreEarned === null ? '점수 기록 없음' : `${item.scoreEarned}점`}</strong>}
            {item.status === 'IN_PROGRESS' ? <Link className="button-link" to={`/play/${item.sessionId}`}>이어하기</Link> : <Link className="button-link secondary-link" to={`/result/${item.sessionId}`}>결과 보기</Link>}
          </div>
        </li>)}</ul>}
      {state.data.meta.totalPages > 1 && <nav className="pagination" aria-label="페이지 이동"><button disabled={page <= 1} onClick={() => update({ status, page: page - 1 })}>이전</button><span>{page} / {state.data.meta.totalPages}</span><button disabled={page >= state.data.meta.totalPages} onClick={() => update({ status, page: page + 1 })}>다음</button></nav>}
    </>}
  </main>;
}
