import type { CSSProperties, ReactNode } from 'react';

/* ---------------------------------------------------------------------------
   The travelling edge.

   One hairline around the verdict surface with a light that walks it. CSS only:
   a conic gradient on a rotating pseudo-element, clipped by the shell, with the
   card's own fill laid on top so only the 1px rim shows. The colour is the
   verdict's, never a decoration, and the motion stops when the reader asks for
   less motion.
--------------------------------------------------------------------------- */

export function VerdictShine({ colour, children, className = '' }: { colour: string; children: ReactNode; className?: string }) {
  return (
    <div className={`vh-shell ${className}`} style={{ '--vh': colour } as CSSProperties}>
      <style>{`
        @keyframes vh-travel { to { transform: rotate(1turn); } }
        .vh-shell { position: relative; border-radius: 26px; padding: 1px; overflow: hidden; isolation: isolate; }
        .vh-shell::before {
          content: '';
          position: absolute;
          left: 50%;
          top: 50%;
          width: 200%;
          aspect-ratio: 1 / 1;
          margin: -100% 0 0 -100%;
          background: conic-gradient(from 0deg, transparent 0deg 292deg, var(--vh) 332deg, color-mix(in srgb, var(--vh) 55%, white) 344deg, transparent 356deg 360deg);
          animation: vh-travel 7s linear infinite;
          opacity: .95;
        }
        .vh-shell::after {
          content: '';
          position: absolute;
          inset: 0;
          border-radius: inherit;
          box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--vh) 42%, transparent);
          pointer-events: none;
        }
        .vh-core { position: relative; z-index: 1; border-radius: 25px; overflow: hidden; background: #070D18; }
        @media (prefers-reduced-motion: reduce) { .vh-shell::before { animation: none; } }
      `}</style>
      <div className="vh-core">{children}</div>
    </div>
  );
}
