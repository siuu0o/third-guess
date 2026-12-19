import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Trophy } from 'lucide-react';
import { recordApi } from '../api/recordApi.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function RankingPage() {
  const { user, loading } = useAuth();
  const [params, setParams] = useSearchParams();
  const [state, setState] = useState({ status: 'loading' });
  const [retry, setRetry] = useState(0);
  const page = Math.max(1, Number(params.get('page')) || 1);

  useEffect(() => {
    if (loading) return undefined;
    const controller = new AbortController();
    const query = new URLSearchParams({ page: String(page) });
    setState({ status: 'loading' });
    recordApi.rankings(query, controller.signal)
      .then((data) => setState({ status: 'ready', data }))
      .catch((error) => { if (error.name !== 'AbortError') setState({ status: 'error', message: error.message }); });
    return () => controller.abort();
  }, [page, retry, loading, user?.id]);

  function goToPage(number) { setParams(new URLSearchParams({ page: String(number) })); }

  return <main className="container ranking-page">
    <span className="eyebrow">THE THIRD GUESS · RANKING</span>
    <h1>수사관 랭킹</h1>
    <p>공식 사건의 <strong>첫 도전</strong> 결과만 점수에 반영됩니다. 1회 성공 100점, 2회 70점, 3회 40점, 실패 0점에 난이도 배율(쉬움 ×1, 보통 ×1.5, 어려움 ×2, 전문가 ×2.5)을 곱합니다. 재도전과 사용자 스토리는 점수가 없습니다.</p>
    {state.status === 'loading' && <p role="status">랭킹을 불러오는 중입니다.</p>}
    {state.status === 'error' && <div className="state-panel" role="alert"><p>랭킹을 불러오지 못했습니다. {state.message}</p><button onClick={() => setRetry((n) => n + 1)}>다시 시도</button></div>}
    {state.status === 'ready' && <>
      {state.data.me ? <div className="my-rank"><Trophy size={20} aria-hidden="true" /><span>내 순위 <strong>{state.data.me.rank}위</strong> · {state.data.me.score}점 · 해결 {state.data.me.clearedCount}건</span></div>
        : user && <div className="my-rank"><span>아직 점수 기록이 없습니다. <Link to="/stories/official">공식 사건</Link>에 첫 도전해 보세요.</span></div>}
      {state.data.items.length === 0 ? <div className="state-panel"><p>아직 랭킹에 오른 수사관이 없습니다.</p></div> :
        <div className="table-wrap"><table className="ranking-table">
          <caption className="sr-only">수사관 순위</caption>
          <thead><tr><th scope="col">순위</th><th scope="col">닉네임</th><th scope="col">점수</th><th scope="col">해결 건수</th></tr></thead>
          <tbody>{state.data.items.map((item) => <tr key={item.userId} className={user?.id === item.userId ? 'is-me' : undefined}>
            <td className={`rank rank-${item.rank}`}>{item.rank}</td><td>{item.nickname}{user?.id === item.userId && <span className="me-badge">나</span>}</td><td>{item.score}</td><td>{item.clearedCount}</td>
          </tr>)}</tbody>
        </table></div>}
      {state.data.meta.totalPages > 1 && <nav className="pagination" aria-label="페이지 이동"><button disabled={page <= 1} onClick={() => goToPage(page - 1)}>이전</button><span>{page} / {state.data.meta.totalPages}</span><button disabled={page >= state.data.meta.totalPages} onClick={() => goToPage(page + 1)}>다음</button></nav>}
    </>}
  </main>;
}
