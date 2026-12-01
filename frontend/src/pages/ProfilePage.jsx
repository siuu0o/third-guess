import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function ProfilePage() {
  const { user, updateProfile, changePassword } = useAuth();
  const navigate = useNavigate();
  const [nickname, setNickname] = useState(user.nickname);
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const lock = useRef(false);

  async function run(action) {
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError('');
    setMessage('');
    try { await action(); } catch (failure) { setError(failure.message); }
    finally { lock.current = false; setPending(false); }
  }

  function saveNickname(event) {
    event.preventDefault();
    run(async () => {
      await updateProfile({ nickname });
      setMessage('닉네임이 변경되었습니다.');
    });
  }

  function savePassword(event) {
    event.preventDefault();
    if (passwords.newPassword !== passwords.confirm) return setError('새 비밀번호 확인이 일치하지 않습니다.');
    if (passwords.newPassword.length < 8 || new TextEncoder().encode(passwords.newPassword).length > 72) return setError('새 비밀번호는 8자 이상, 72바이트 이하로 입력해 주세요.');
    run(async () => {
      await changePassword({ currentPassword: passwords.currentPassword, newPassword: passwords.newPassword });
      navigate('/login', { replace: true, state: { passwordChanged: true } });
    });
  }

  return <main className="container page-narrow">
    <span className="eyebrow">INVESTIGATOR PROFILE</span>
    <h1>내 정보</h1>
    <p>아이디: <strong>{user.username}</strong></p>
    <p>가입일: {new Date(user.createdAt).toLocaleDateString('ko-KR')}</p>
    <form className="form-card" onSubmit={saveNickname}>
      <h2>닉네임 변경</h2>
      <label htmlFor="profile-nickname">닉네임</label>
      <input id="profile-nickname" minLength={2} maxLength={24} required value={nickname} onChange={(event) => setNickname(event.target.value)} />
      <button disabled={pending} type="submit">저장</button>
    </form>
    <form className="form-card" onSubmit={savePassword}>
      <h2>비밀번호 변경</h2>
      <label htmlFor="current-password">현재 비밀번호</label>
      <input id="current-password" type="password" autoComplete="current-password" required value={passwords.currentPassword} onChange={(event) => setPasswords({ ...passwords, currentPassword: event.target.value })} />
      <label htmlFor="new-password">새 비밀번호</label>
      <input id="new-password" type="password" autoComplete="new-password" minLength={8} required value={passwords.newPassword} onChange={(event) => setPasswords({ ...passwords, newPassword: event.target.value })} />
      <label htmlFor="confirm-password">새 비밀번호 확인</label>
      <input id="confirm-password" type="password" autoComplete="new-password" required value={passwords.confirm} onChange={(event) => setPasswords({ ...passwords, confirm: event.target.value })} />
      <button disabled={pending} type="submit">비밀번호 변경</button>
    </form>
    {message && <p className="success" role="status">{message}</p>}
    {error && <p className="error" role="alert">{error}</p>}
  </main>;
}
