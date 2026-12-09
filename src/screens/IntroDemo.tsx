import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { TileColor } from '../game/logic';
import './Game.css';
import './IntroDemo.css';

/**
 * 인트로 '게임 방법'에서 반복 재생하는 5×8 미니 보드. 글자 하나가 타일 하나다(P 피치, C 크림, M 모브, S 슬레이트).
 * 흐름(시계 방향 회전·낙하 규칙은 실제 게임과 같다):
 * - START: 터질 정사각형이 없다
 * - SEL(가운데 아래 2×2)을 시계 방향으로 90° 돌리면 ROTATED가 되고, 맨 아래에 슬레이트 2×2가 생긴다
 * - 그 4칸이 터지면 위 타일이 두 칸씩 떨어지고 새 타일 두 개씩이 채워져 AFTER가 된다(연쇄 없음)
 */
const COLS = 5;
const ROWS = 8;
const START = ['CPMMC', 'PCMPC', 'PMSMC', 'MPCPS', 'SPSPS', 'CPCSM', 'SMMSP', 'MMSSP'];
const ROTATED = ['CPMMC', 'PCMPC', 'PMSMC', 'MPCPS', 'SPSPS', 'CPMCM', 'SMSSP', 'MMSSP'];
const AFTER = ['CPMSC', 'PCCSC', 'PMMMC', 'MPMPS', 'SPSMS', 'CPCPM', 'SMSPP', 'MMMCP'];
const SEL = { top: 5, left: 2, size: 2 };
const POPPED = new Set(['6,2', '6,3', '7,2', '7,3']);
/** 터진 칸 위로 움직이는 열과 칸 수 */
const FALL_COLS = new Set([2, 3]);
const FALL_CELLS = 2;
const FALL_ROWS_END = 8;
/** 2×2(4개)가 처음 터질 때 점수: 4² × 1² × 10 */
const POP_POINTS = 160;

const COLOR: Record<string, TileColor> = { P: 'peach', C: 'cream', M: 'mauve', S: 'slate' };

type Phase = 'idle' | 'select' | 'rotate' | 'pop' | 'fall';
/** 단계와 머무는 시간(ms). 마지막 단계가 끝나면 처음으로 돌아간다. CSS 애니메이션 시간도 같은 비율(1.2배속)로 맞춰 두었다 */
const PHASES: [Phase, number][] = [
  ['idle', 580],
  ['select', 1080],
  ['rotate', 920],
  ['pop', 830],
  ['fall', 1420],
];

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

/** 드래그로 고르고, 돌리고, 터지고, 새 타일이 내려오는 흐름을 계속 반복해 보여 준다 */
export function IntroDemo() {
  const [step, setStep] = useState(0);
  const reduced = prefersReducedMotion();

  useEffect(() => {
    if (reduced) return;
    const id = window.setTimeout(() => setStep((s) => (s + 1) % PHASES.length), PHASES[step][1]);
    return () => window.clearTimeout(id);
  }, [step, reduced]);

  const phase = reduced ? 'idle' : PHASES[step][0];

  return (
    <div className="intro-demo" aria-hidden="true">
      {/* 단계가 바뀔 때마다 새로 그려 애니메이션을 처음부터 돌린다 */}
      <div key={phase} className="intro-demo-board">
        <DemoFrame phase={phase} />
      </div>
    </div>
  );
}

function cellStyle(r: number, c: number): CSSProperties {
  return { left: `${(c * 100) / COLS}%`, top: `${(r * 100) / ROWS}%` };
}

function Tile({ ch, style, className = '' }: { ch: string; style: CSSProperties; className?: string }) {
  return (
    <div className={`tile demo-tile tile-${COLOR[ch]} ${className}`} style={style}>
      <span className="tile-face" />
    </div>
  );
}

const selStyle: CSSProperties = {
  left: `${(SEL.left * 100) / COLS}%`,
  top: `${(SEL.top * 100) / ROWS}%`,
  width: `${(SEL.size * 100) / COLS}%`,
  height: `${(SEL.size * 100) / ROWS}%`,
};

const inSel = (r: number, c: number) =>
  r >= SEL.top && r < SEL.top + SEL.size && c >= SEL.left && c < SEL.left + SEL.size;

function grid(rows: string[], className?: (r: number, c: number) => string, skip?: (r: number, c: number) => boolean) {
  return rows.flatMap((row, r) =>
    [...row].map((ch, c) =>
      skip?.(r, c) ? null : (
        <Tile key={`${r},${c}`} ch={ch} style={cellStyle(r, c)} className={className?.(r, c)} />
      ),
    ),
  );
}

function DemoFrame({ phase }: { phase: Phase }) {
  if (phase === 'idle' || phase === 'select') {
    return (
      <>
        {grid(START)}
        {phase === 'select' && (
          <div className="demo-area" style={selStyle}>
            <div className="demo-drag">
              <span className="demo-finger" />
            </div>
          </div>
        )}
      </>
    );
  }

  if (phase === 'rotate') {
    const inner: ReactNode[] = [];
    for (let i = 0; i < SEL.size; i++) {
      for (let j = 0; j < SEL.size; j++) {
        inner.push(
          <Tile
            key={`${i},${j}`}
            ch={START[SEL.top + i][SEL.left + j]}
            style={{
              left: `${(j * 100) / SEL.size}%`,
              top: `${(i * 100) / SEL.size}%`,
              width: `${100 / SEL.size}%`,
              height: `${100 / SEL.size}%`,
            }}
          />,
        );
      }
    }
    return (
      <>
        {grid(START, undefined, inSel)}
        <div className="demo-area demo-rotate" style={selStyle}>
          {inner}
          <div className="demo-selection" />
        </div>
      </>
    );
  }

  if (phase === 'pop') {
    return (
      <>
        {grid(ROTATED, (r, c) => (POPPED.has(`${r},${c}`) ? 'demo-pop' : ''))}
        <span className="demo-points" style={{ left: `${(3 * 100) / COLS}%`, top: `${(7 * 100) / ROWS}%` }}>
          +{POP_POINTS}
        </span>
      </>
    );
  }

  return (
    <>
      {AFTER.flatMap((row, r) =>
        [...row].map((ch, c) => {
          const moved = FALL_COLS.has(c) && r < FALL_ROWS_END;
          const style = { ...cellStyle(r, c), ...(moved ? { '--from': FALL_CELLS } : {}) } as CSSProperties;
          return <Tile key={`${r},${c}`} ch={ch} style={style} className={moved ? 'demo-fall' : ''} />;
        }),
      )}
    </>
  );
}
