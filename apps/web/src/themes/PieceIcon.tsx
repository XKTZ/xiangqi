import type { PieceKind } from '@xq/engine';

/** Pictogram 主题的棋子图标（24×24 坐标，描边绘制，颜色取 currentColor）。 */
export function PieceIconPaths({ kind }: { kind: PieceKind }) {
  switch (kind) {
    case 'K':
      return (
        <>
          <path d="M4 17V8l4 4 4-6 4 6 4-4v9z" />
          <path d="M4 20h16" />
        </>
      );
    case 'A':
      return (
        <>
          <path d="M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z" />
          <path d="M9 9l6 6M15 9l-6 6" />
        </>
      );
    case 'B':
      return (
        <>
          <circle cx="11" cy="10" r="5" />
          <path d="M6.5 7.5C3 7.5 3 14 6.5 14" />
          <path d="M15 12.5c.5 4 2.5 6.5 5 6" />
          <path d="M11.5 15l1.5 3" />
          <circle cx="12.5" cy="9" r=".9" fill="currentColor" stroke="none" />
        </>
      );
    case 'N':
      return (
        <>
          <path d="M7 20h11c0-4-1-7-2-9-1-3-3-5-6-6l-1-2-1 3c-2 1-4 3-4 5l2 1 3-1c0 3-2 5-2 9z" />
          <circle cx="10" cy="8.5" r=".9" fill="currentColor" stroke="none" />
        </>
      );
    case 'R':
      return (
        <>
          <circle cx="12" cy="12" r="8" />
          <circle cx="12" cy="12" r="1.6" />
          <path d="M12 4v16M4 12h16M6.3 6.3l11.4 11.4M17.7 6.3L6.3 17.7" />
        </>
      );
    case 'C':
      return (
        <>
          <path d="M4 14l13-7 2 3.4-13 7z" />
          <circle cx="9" cy="17" r="3.2" />
          <path d="M3 21h18" />
        </>
      );
    case 'P':
      return (
        <>
          <circle cx="12" cy="6.5" r="3" />
          <path d="M9.5 10.5h5l2 8h-9z" />
          <path d="M6 20.5h12" />
        </>
      );
  }
}

export function PieceIcon({ kind, size = 20 }: { kind: PieceKind; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <PieceIconPaths kind={kind} />
    </svg>
  );
}
