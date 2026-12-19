import { Link } from 'react-router-dom';
import MyStoriesPage from './MyStoriesPage.jsx';
import ProfilePage from './ProfilePage.jsx';

export default function MyPagePage({ section }) {
  return <>
    <nav className="container account-tabs" aria-label="사용자 정보 메뉴">
      <Link to="/mypage" aria-current={section === 'stories' ? 'page' : undefined}>내 스토리</Link>
      <Link to="/mypage/profile" aria-current={section === 'profile' ? 'page' : undefined}>내 정보</Link>
    </nav>
    {section === 'stories' ? <MyStoriesPage /> : <ProfilePage />}
  </>;
}
