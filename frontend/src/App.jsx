import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { getHealth } from './api/client.js';
import { useAuth } from './context/AuthContext.jsx';
import ProtectedRoute from './components/common/ProtectedRoute.jsx';
import ErrorBoundary from './components/common/ErrorBoundary.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import MyPagePage from './pages/MyPagePage.jsx';
import OfficialStoriesPage from './pages/OfficialStoriesPage.jsx';
import StoryDetailPage from './pages/StoryDetailPage.jsx';
import GamePage from './pages/GamePage.jsx';
import GameResultPage from './pages/GameResultPage.jsx';
import StoryEditorPage from './pages/StoryEditorPage.jsx';
import RankingPage from './pages/RankingPage.jsx';

function Header() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const lock = useRef(false);

  async function signOut() {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError('');
    try { await logout(); navigate('/', { replace: true }); }
    catch (failure) { setError(failure.message); }
    finally { lock.current = false; setPending(false); }
  }

  return <header className="site-header">
    <div className="container header-inner">
      <Link to="/" className="brand">THE THIRD GUESS</Link>
      <nav aria-label="주 메뉴" className="header-links">
        <Link to="/stories/official">공식 스토리</Link>
        <Link to="/stories/community">사용자 스토리</Link>
        <Link to="/ranking">랭킹</Link>
        {!loading && (user ? <>
          <Link to="/mypage">사용자 정보</Link>
          <button className="text-button" type="button" onClick={signOut} disabled={pending}>로그아웃</button>
        </> : <>
          <Link to="/login">로그인</Link>
        </>)}
      </nav>
    </div>
    {error && <p className="container error" role="alert">{error}</p>}
  </header>;
}

function Home() {
  const [health, setHealth] = useState({ state: 'loading' });
  const { user } = useAuth();
  useEffect(() => {
    const controller = new AbortController();
    getHealth(controller.signal)
      .then((data) => setHealth({ state: 'ready', data }))
      .catch((error) => { if (error.name !== 'AbortError') setHealth({ state: 'error', message: error.message }); });
    return () => controller.abort();
  }, []);

  return <main className="container hero">
    <span className="eyebrow">CASE FILES · THE THIRD GUESS</span>
    <h1>세 번의 기회, 하나의 진실.</h1>
    <p>사건의 이면을 밝혀내세요. 여덟 개의 공식 사건 파일을 살펴볼 수 있습니다.</p>
    <div className="hero-actions"><Link className="button-link" to="/stories/official">공식 사건 보기</Link><Link className="button-link secondary-link" to="/ranking">랭킹 보기</Link>{!user && <Link className="button-link secondary-link" to="/register">수사관 등록</Link>}</div>
    <section className="status-card" aria-live="polite">
      <h2>개발 서버 연결 상태</h2>
      {health.state === 'loading' && <p>API와 데이터베이스 연결 확인 중…</p>}
      {health.state === 'error' && <p className="error">연결 실패: {health.message}</p>}
      {health.state === 'ready' && <p className="success">API {health.data.status} · SQLite {health.data.database}</p>}
    </section>
    <p className="next"><Search size={18} aria-hidden="true" /> 사건의 단서 제목을 확인하고 추리를 준비하세요.</p>
  </main>;
}

export default function App() {
  const location = useLocation();
  return <>
    <Header />
    <ErrorBoundary resetKey={location.pathname}>
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/stories/official" element={<OfficialStoriesPage />} />
      <Route path="/stories/community" element={<OfficialStoriesPage type="COMMUNITY" />} />
      <Route path="/create" element={<ProtectedRoute><StoryEditorPage /></ProtectedRoute>} />
      <Route path="/stories/:id/edit" element={<ProtectedRoute><StoryEditorPage /></ProtectedRoute>} />
      <Route path="/mypage/stories" element={<Navigate to="/mypage" replace />} />
      <Route path="/stories/:id" element={<StoryDetailPage />} />
      <Route path="/play/:sessionId" element={<ProtectedRoute><GamePage /></ProtectedRoute>} />
      <Route path="/result/:sessionId" element={<ProtectedRoute><GameResultPage /></ProtectedRoute>} />
      <Route path="/mypage" element={<ProtectedRoute><MyPagePage section="stories" /></ProtectedRoute>} />
      <Route path="/mypage/profile" element={<ProtectedRoute><MyPagePage section="profile" /></ProtectedRoute>} />
      <Route path="/mypage/history" element={<ProtectedRoute><MyPagePage section="history" /></ProtectedRoute>} />
      <Route path="/ranking" element={<RankingPage />} />
      <Route path="*" element={<main className="container"><h1>페이지를 찾을 수 없습니다.</h1><Link to="/">홈으로 돌아가기</Link></main>} />
    </Routes>
    </ErrorBoundary>
  </>;
}
