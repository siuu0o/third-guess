import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { storyApi } from '../api/storyApi.js';
import { categoryLabels, difficultyLabels } from '../components/story/storyLabels.js';

const defaults = { EASY: { initial: 4, afterFirstWrong: 1, afterSecondWrong: 1 }, NORMAL: { initial: 2, afterFirstWrong: 2, afterSecondWrong: 2 }, HARD: { initial: 2, afterFirstWrong: 2, afterSecondWrong: 1 }, EXPERT: { initial: 1, afterFirstWrong: 1, afterSecondWrong: 2 } };
const empty = { title: '', category: 'MYSTERY', difficulty: 'NORMAL', description: '', question: '', explanation: '', cluePolicy: defaults.NORMAL, clues: Array.from({ length: 6 }, () => ({ title: '', content: '' })), choices: Array(6).fill(''), correctChoiceIndex: null };

export default function StoryEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState(empty);
  const [status, setStatus] = useState('DRAFT');
  const [locked, setLocked] = useState(false);
  const [loading, setLoading] = useState(Boolean(id));
  const [pending, setPending] = useState(false);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState(false);
  const [policyTouched, setPolicyTouched] = useState(false);
  const lock = useRef(false);

  useEffect(() => {
    if (!id) return undefined;
    const controller = new AbortController();
    storyApi.edit(id, controller.signal).then((data) => {
      setForm({ ...data, clues: data.clues.length ? data.clues : empty.clues,
        choices: Array.from({ length: 6 }, (_, i) => data.choices[i] || ''),
        correctChoiceIndex: data.correctChoiceIndex < 0 ? null : data.correctChoiceIndex });
      setStatus(data.status); setLocked(data.locked); setLoading(false);
      setPolicyTouched(Object.keys(data.cluePolicy).some((key) => data.cluePolicy[key] !== defaults[data.difficulty][key]));
    }).catch((failure) => { if (failure.name !== 'AbortError') { setError(failure.message); setLoading(false); } });
    return () => controller.abort();
  }, [id]);
  useEffect(() => {
    const warn = (event) => { if (dirty) { event.preventDefault(); event.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const change = (patch) => { setForm((current) => ({ ...current, ...patch })); setDirty(true); setError(''); };
  const updateClue = (index, key, value) => change({ clues: form.clues.map((clue, i) => i === index ? { ...clue, [key]: value } : clue) });
  const updateChoice = (index, value) => change({ choices: form.choices.map((choice, i) => i === index ? value : choice) });
  const payload = (publish) => {
    const base = Object.fromEntries(['title', 'description', 'question', 'category', 'difficulty', 'cluePolicy', 'clues', 'choices', 'correctChoiceIndex', 'explanation'].map((key) => [key, form[key]]));
    if (publish) return { ...base, choices: form.choices.slice(0, 6) };
    const clues = form.clues.filter((clue) => clue.title.trim() || clue.content.trim());
    const choices = form.choices.filter((choice) => choice.trim());
    const correct = form.correctChoiceIndex === null ? null : form.choices.slice(0, form.correctChoiceIndex).filter((choice) => choice.trim()).length;
    return { ...base, clues, choices, correctChoiceIndex: choices.length && form.choices[form.correctChoiceIndex]?.trim() ? correct : null };
  };
  const clientError = (data) => {
    if (!data.title.trim()) return '기본 정보 · 제목을 입력해 주세요.';
    if (data.description.trim().length < 20) return '기본 정보 · 사건 설명은 20자 이상이어야 합니다.';
    if (!data.question.trim()) return '기본 정보 · 해결할 질문을 입력해 주세요.';
    if (data.clues.length < 3 || data.clues.length > 12 || data.clues.some((clue) => !clue.title.trim() || !clue.content.trim())) return '단서 · 3~12개의 제목과 본문을 모두 입력해 주세요.';
    const p = data.cluePolicy;
    if ([p.initial, p.afterFirstWrong, p.afterSecondWrong].some((n) => !Number.isInteger(n) || n < 1) || p.initial >= data.clues.length || p.initial + p.afterFirstWrong + p.afterSecondWrong > data.clues.length) return '열람 정책 · 최초 열람권은 단서 수보다 작아야 하며 세 값의 합계는 단서 수를 넘을 수 없습니다.';
    if (data.choices.length !== 6 || data.choices.some((choice) => !choice.trim()) || data.correctChoiceIndex === null) return '정답과 선택지 · 6개 선택지와 정답 하나를 입력해 주세요.';
    if (!data.explanation.trim()) return '정답과 선택지 · 정답 해설을 입력해 주세요.';
    return '';
  };

  async function save(publish) {
    if (lock.current || locked) return;
    const data = payload(publish);
    const problem = publish ? clientError(data) : !data.title.trim() ? '기본 정보 · 제목을 입력해 주세요.' : '';
    if (problem) { setError(problem); return; }
    lock.current = true; setPending(true); setError('');
    let savedId = id;
    try {
      if (savedId) await storyApi.update(savedId, data);
      else { const created = await storyApi.create(data); savedId = created.id; }
      setDirty(false);
      if (publish) {
        try { await storyApi.status(savedId, 'PUBLISHED'); navigate(`/stories/${savedId}`, { replace: true, state: { published: true } }); }
        catch (failure) { setError(`게시 실패: ${failure.message} 임시저장은 보존되었습니다.`); navigate(`/stories/${savedId}/edit`, { replace: true, state: { publishError: failure.message } }); }
      } else navigate(`/stories/${savedId}/edit`, { replace: true, state: { saved: true } });
    } catch (failure) { setError(failure.message); }
    finally { lock.current = false; setPending(false); }
  }
  async function changeStatus(next) {
    if (lock.current || !window.confirm(next === 'PRIVATE' ? '이 스토리를 비공개할까요? 진행 중인 게임은 계속할 수 있습니다.' : '이 스토리를 다시 게시할까요?')) return;
    lock.current = true; setPending(true); setError('');
    try { await storyApi.status(id, next); setStatus(next); }
    catch (failure) { setError(failure.message); }
    finally { lock.current = false; setPending(false); }
  }
  async function remove() {
    if (lock.current || !window.confirm('스토리를 삭제할까요? 게시된 스토리는 복원할 수 없습니다.')) return;
    lock.current = true; setPending(true); setError('');
    try { await storyApi.remove(id); navigate('/mypage/stories', { replace: true }); }
    catch (failure) { setError(failure.message); }
    finally { lock.current = false; setPending(false); }
  }
  if (loading) return <main className="container page-narrow" role="status">편집 데이터를 불러오는 중입니다.</main>;
  return <main className="container editor-page">
    <span className="eyebrow">COMMUNITY CASE EDITOR</span><h1>{id ? '스토리 수정' : '스토리 제작'}</h1>
    <p>상태: {status} {locked && '· 플레이 기록이 있어 내용 수정이 잠겼습니다.'}</p>
    {location.state?.saved && <p className="success" role="status">스토리를 저장했습니다.</p>}
    {location.state?.publishError && <p className="error" role="alert">게시 실패: {location.state.publishError} 임시저장은 보존되었습니다.</p>}
    {error && <p className="error" role="alert">{error}</p>}
    {preview ? <section className="state-panel preview-panel"><h2>제작 내용 미리보기</h2><p>미리보기는 게임 기록을 만들지 않습니다.</p><h3>{form.title || '제목 없음'}</h3><p>{form.description}</p><strong>{form.question}</strong><ol>{form.clues.map((clue, i) => <li key={i}><strong>{clue.title || `단서 ${i + 1}`}</strong><p>{clue.content}</p></li>)}</ol><p>최초 {form.cluePolicy.initial} · 첫 오답 +{form.cluePolicy.afterFirstWrong} · 둘째 오답 +{form.cluePolicy.afterSecondWrong}</p><ol>{form.choices.map((choice, i) => <li key={i}>{choice} {form.correctChoiceIndex === i && '✓ 정답'}</li>)}</ol><p>{form.explanation}</p><button type="button" onClick={() => setPreview(false)}>편집으로 돌아가기</button></section> : <div className="editor-sections">
      <fieldset disabled={locked || pending} className="editor-section"><legend>기본 정보</legend>
        <label>제목 (1~80자)<input value={form.title} maxLength={80} onChange={(e) => change({ title: e.target.value })} /></label>
        <div className="editor-two"><label>카테고리<select value={form.category} onChange={(e) => change({ category: e.target.value })}>{Object.entries(categoryLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
          <label>난이도<select value={form.difficulty} onChange={(e) => change({ difficulty: e.target.value, cluePolicy: policyTouched ? form.cluePolicy : defaults[e.target.value] })}>{Object.entries(difficultyLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label></div>
        <label>사건 설명 (20~3000자)<textarea value={form.description} maxLength={3000} rows={6} onChange={(e) => change({ description: e.target.value })} /></label>
        <label>해결해야 할 질문 (1~300자)<textarea value={form.question} maxLength={300} rows={2} onChange={(e) => change({ question: e.target.value })} /></label>
      </fieldset>
      <fieldset disabled={locked || pending} className="editor-section"><legend>단서 ({form.clues.length}/12)</legend><p>플레이어에게는 제목만 먼저 보입니다. 제목에 정답을 드러내지 마세요.</p>
        {form.clues.map((clue, i) => <div className="editor-item" key={i}><div className="editor-item-head"><strong>단서 {i + 1}</strong><button type="button" disabled={form.clues.length <= 1} onClick={() => change({ clues: form.clues.filter((_, index) => index !== i) })}>제거</button></div>
          <label>제목 (1~60자)<input value={clue.title} maxLength={60} onChange={(e) => updateClue(i, 'title', e.target.value)} /></label><label>본문 (1~500자)<textarea rows={2} value={clue.content} maxLength={500} onChange={(e) => updateClue(i, 'content', e.target.value)} /></label></div>)}
        <button type="button" disabled={form.clues.length >= 12} onClick={() => change({ clues: [...form.clues, { title: '', content: '' }] })}>단서 추가</button>
      </fieldset>
      <fieldset disabled={locked || pending} className="editor-section"><legend>열람 정책</legend><p>난이도 기본값은 제안값이며 스토리마다 수정할 수 있습니다.</p><button type="button" onClick={() => { change({ cluePolicy: { ...defaults[form.difficulty] } }); setPolicyTouched(false); }}>현재 난이도 기본값 적용</button>
        <div className="editor-three">{[['initial', '최초'], ['afterFirstWrong', '첫 오답 후 추가'], ['afterSecondWrong', '둘째 오답 후 추가']].map(([key, label]) => <label key={key}>{label}<input type="number" min="1" max="12" value={form.cluePolicy[key]} onChange={(e) => { change({ cluePolicy: { ...form.cluePolicy, [key]: e.target.value === '' ? '' : Number(e.target.value) } }); setPolicyTouched(true); }} /></label>)}</div>
        <p>전체 단서 {form.clues.length}개 · 설정상 최대 {Number(form.cluePolicy.initial || 0) + Number(form.cluePolicy.afterFirstWrong || 0) + Number(form.cluePolicy.afterSecondWrong || 0)}개 열람</p>
      </fieldset>
      <fieldset disabled={locked || pending} className="editor-section"><legend>정답과 선택지</legend><p>선택지 6개를 작성하고 정답을 하나 선택하세요.</p>
        {form.choices.map((choice, i) => <div className="editor-choice" key={i}><label className="correct-radio"><input type="radio" name="correctChoice" checked={form.correctChoiceIndex === i} onChange={() => change({ correctChoiceIndex: i })} />정답</label><label>선택지 {i + 1}<input value={choice} maxLength={300} onChange={(e) => updateChoice(i, e.target.value)} /></label></div>)}
        <label>정답 해설 (1~2000자)<textarea rows={5} maxLength={2000} value={form.explanation} onChange={(e) => change({ explanation: e.target.value })} /></label>
      </fieldset></div>}
    <div className="editor-actions">{!preview && !locked && <><button type="button" disabled={pending} onClick={() => save(false)}>{status === 'PUBLISHED' ? '수정 저장' : '임시 저장'}</button>{status !== 'PUBLISHED' && <button type="button" disabled={pending} onClick={() => save(true)}>검증 후 즉시 게시</button>}</>}
      {!preview && <button type="button" disabled={pending} onClick={() => setPreview(true)}>미리보기</button>}
      {id && status === 'PUBLISHED' && <button type="button" disabled={pending} onClick={() => changeStatus('PRIVATE')}>비공개</button>}
      {id && status === 'PRIVATE' && <button type="button" disabled={pending || dirty} onClick={() => changeStatus('PUBLISHED')}>재게시</button>}
      {id && <button type="button" disabled={pending} onClick={remove}>삭제</button>}
      <Link to="/mypage/stories">내 스토리로</Link></div>
  </main>;
}
