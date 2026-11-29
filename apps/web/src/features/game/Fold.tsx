import type { ReactNode } from 'react';

/** 面板里默认折叠的一栏：次要内容（显示设置、接着下）收起来，不占一屏的高度，也不干扰主要内容。 */
export function Fold({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <section className="fold">
      <details>
        <summary>
          <h3>{title}</h3>
          {hint && <span className="hint">{hint}</span>}
        </summary>
        <div className="fold-body">{children}</div>
      </details>
    </section>
  );
}
