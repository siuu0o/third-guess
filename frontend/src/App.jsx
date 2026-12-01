import { useEffect, useState } from 'react';
import { Link, Route, Routes } from 'react-router-dom';
import { Search } from 'lucide-react';
import { getHealth } from './api/client.js';

function Home() {
  const [health, setHealth] = useState({ state: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    getHealth(controller.signal)
      .then((data) => setHealth({ state: 'ready', data }))
      .catch((error) => {
        if (error.name !== 'AbortError') setHealth({ state: 'error', message: error.message });
      });
    return () => controller.abort();
  }, []);

  return <main className="container">
    <span className="eyebrow">CASE FILES · THE THIRD GUESS</span>
    <h1>세 번의 기회, 하나의 진실.</h1>
    <p>사건의 이면을 밝혀내세요. 게임 기능은 다음 개발 단계에서 열립니다.</p>
    <section className="status-card" aria-live="polite">
      <h2>개발 서버 연결 상태</h2>
      {health.state === 'loading' && <p>API와 데이터베이스 연결 확인 중…</p>}
      {health.state === 'error' && <p className="error">연결 실패: {health.message}</p>}
      {health.state === 'ready' && <p className="success">API {health.data.status} · SQLite {health.data.database}</p>}
    </section>
    <p className="next"><Search size={18} aria-hidden="true" /> 공식 사건 탐색은 스토리 API 구현 후 제공됩니다.</p>
  </main>;
}

export default function App() {
  return <>
    <header className="site-header"><div className="container"><Link to="/" className="brand">THE THIRD GUESS</Link></div></header>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="*" element={<main className="container"><h1>페이지를 찾을 수 없습니다.</h1><Link to="/">홈으로 돌아가기</Link></main>} />
    </Routes>
  </>;
}
