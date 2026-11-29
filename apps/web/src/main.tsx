import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { ErrorBoundary } from './ErrorBoundary.tsx';
import './styles.css';

declare global {
  interface Window {
    __xqBooted?: boolean;
  }
}

const root = document.getElementById('root');
if (!root) throw new Error('#root not found');
// 脚本已经跑起来了：告诉 index.html 里的兜底脚本不用再报"没加载出来"
window.__xqBooted = true;
createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);
