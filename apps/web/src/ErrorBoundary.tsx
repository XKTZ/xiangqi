import { Component, type ReactNode } from 'react';

interface State {
  readonly error: Error | null;
}

/**
 * 渲染出错时不要留下一片空白（深色模式下就是"黑屏"），而是把错误和浏览器版本显示出来，方便截图排查。
 * 这里不用 i18n：出错的可能正是它。
 */
export class ErrorBoundary extends Component<{ readonly children: ReactNode }, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: error instanceof Error ? error : new Error(String(error)) };
  }

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;
    return (
      <div className="crash">
        <h2>页面出错了 · Something went wrong</h2>
        <p>请把这一屏截图发给管理员。Please send a screenshot of this page.</p>
        <pre>{`${error.name}: ${error.message}\n\n${navigator.userAgent}`}</pre>
        <button type="button" className="btn primary" onClick={() => location.reload()}>
          刷新 · Reload
        </button>
      </div>
    );
  }
}
