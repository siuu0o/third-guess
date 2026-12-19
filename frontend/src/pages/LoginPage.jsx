import { useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const lock = useRef(false);

  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setError('');
    try {
      await login(values);
      const target = location.state?.from;
      navigate(typeof target === 'string' && target.startsWith('/') && !target.startsWith('//') ? target : '/stories/official', { replace: true });
    } catch (failure) {
      setError(failure.message);
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return <main className="container page-narrow">
    <span className="eyebrow">ACCESS THE ARCHIVE</span>
    <h1>로그인</h1>
    <p>수사 기록을 이어서 확인하세요.</p>
    {location.state?.registered && <p className="success" role="status">가입이 완료되었습니다. 로그인해 주세요.</p>}
    {location.state?.passwordChanged && <p className="success" role="status">비밀번호가 변경되었습니다. 다시 로그인해 주세요.</p>}
    <form className="form-card" onSubmit={submit}>
      <label htmlFor="login-username">아이디</label>
      <input id="login-username" autoComplete="username" required value={values.username} onChange={(event) => setValues({ ...values, username: event.target.value })} />
      <label htmlFor="login-password">비밀번호</label>
      <input id="login-password" type="password" autoComplete="current-password" required value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} />
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={pending} type="submit">{pending ? '확인 중…' : '로그인'}</button>
    </form>
    <p>처음 방문했나요? <Link to="/register">회원가입</Link></p>
  </main>;
}
