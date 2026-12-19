import { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../api/authApi.js';

export default function RegisterPage() {
  const navigate = useNavigate();
  const [values, setValues] = useState({ username: '', nickname: '', password: '', confirm: '' });
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);
  const lock = useRef(false);

  async function submit(event) {
    event.preventDefault();
    if (lock.current) return;
    if (!/^[a-z0-9_]{4,24}$/.test(values.username)) return setError('아이디는 소문자 영문·숫자·밑줄 4~24자로 입력해 주세요.');
    if (values.nickname.trim().length < 2 || values.nickname.trim().length > 24) return setError('닉네임은 2~24자로 입력해 주세요.');
    if (values.password.length < 8 || new TextEncoder().encode(values.password).length > 72) return setError('비밀번호는 8자 이상, UTF-8 기준 72바이트 이하로 입력해 주세요.');
    if (values.password !== values.confirm) return setError('비밀번호 확인이 일치하지 않습니다.');
    lock.current = true;
    setPending(true);
    setError('');
    try {
      await authApi.register({ username: values.username, nickname: values.nickname, password: values.password });
      navigate('/login', { replace: true, state: { registered: true } });
    } catch (failure) {
      setError(failure.message);
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  return <main className="container page-narrow">
    <span className="eyebrow">NEW INVESTIGATOR</span>
    <h1>회원가입</h1>
    <p>새 수사 기록을 시작할 계정을 만드세요.</p>
    <form className="form-card" onSubmit={submit}>
      <label htmlFor="register-username">아이디</label>
      <input id="register-username" autoComplete="username" minLength={4} maxLength={24} required value={values.username} onChange={(event) => setValues({ ...values, username: event.target.value })} />
      <label htmlFor="register-nickname">닉네임</label>
      <input id="register-nickname" minLength={2} maxLength={24} required value={values.nickname} onChange={(event) => setValues({ ...values, nickname: event.target.value })} />
      <label htmlFor="register-password">비밀번호</label>
      <input id="register-password" type="password" autoComplete="new-password" minLength={8} required value={values.password} onChange={(event) => setValues({ ...values, password: event.target.value })} />
      <label htmlFor="register-confirm">비밀번호 확인</label>
      <input id="register-confirm" type="password" autoComplete="new-password" required value={values.confirm} onChange={(event) => setValues({ ...values, confirm: event.target.value })} />
      {error && <p className="error" role="alert">{error}</p>}
      <button disabled={pending} type="submit">{pending ? '가입 중…' : '계정 만들기'}</button>
    </form>
    <p>이미 계정이 있나요? <Link to="/login">로그인</Link></p>
  </main>;
}
