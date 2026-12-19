import { Link } from 'react-router-dom';
import MyStoriesPage from './MyStoriesPage.jsx';
import HistoryPage from './HistoryPage.jsx';
import ProfilePage from './ProfilePage.jsx';

const sections = { stories: MyStoriesPage, history: HistoryPage, profile: ProfilePage };

export default function MyPagePage({ section }) {
  const Section = sections[section] || MyStoriesPage;
  return <>
    <nav className="container account-tabs" aria-label="사용자 정보 메뉴">
      <Link to="/mypage" aria-current={section === 'stories' ? 'page' : undefined}>내 스토리</Link>
      <Link to="/mypage/history" aria-current={section === 'history' ? 'page' : undefined}>플레이 기록</Link>
      <Link to="/mypage/profile" aria-current={section === 'profile' ? 'page' : undefined}>내 정보</Link>
    </nav>
    <Section />
  </>;
}
