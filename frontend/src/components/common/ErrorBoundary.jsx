import { Component } from 'react';

// 렌더링 중 오류가 나도 앱 전체가 빈 화면이 되지 않도록 안내 화면을 보여 준다.
// resetKey(예: 현재 경로)가 바뀌면 오류 상태를 지워 다른 화면으로 이동했을 때 자동으로 복구한다.
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('화면 렌더링 오류', error, info?.componentStack);
  }

  componentDidUpdate(previous) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    return <main className="container error-page" role="alert">
      <span className="eyebrow">UNEXPECTED ERROR</span>
      <h1>화면을 표시하는 중 문제가 생겼습니다.</h1>
      <p>저장된 게임 기록과 스토리는 영향을 받지 않습니다. 다시 시도하거나 페이지를 새로고침해 주세요.</p>
      {import.meta.env.DEV && <pre className="error-detail">{String(error?.stack || error)}</pre>}
      <div className="hero-actions">
        <button type="button" onClick={() => this.setState({ error: null })}>다시 시도</button>
        <button type="button" className="secondary-button" onClick={() => window.location.reload()}>새로고침</button>
        <a className="button-link secondary-link" href="/">홈으로</a>
      </div>
    </main>;
  }
}
