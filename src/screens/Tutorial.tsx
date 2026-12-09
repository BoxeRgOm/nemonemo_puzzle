import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Close } from '../components/icons';
import { COLS, ROWS, type TileColor } from '../game/logic';
import './Game.css';
import './Tutorial.css';

/**
 * 튜토리얼에서 보여 주는 고정 보드. 글자 하나가 타일 하나다(P 피치, C 크림, M 모브, S 슬레이트).
 * 실제 게임 로직(rotateSquare → findMatches → collapseAndRefill)으로 아래 흐름이 맞는지 확인했다.
 * - START: 시작 판. 터질 정사각형이 없다
 * - SEL(가운데 3×3)을 시계 방향으로 90° 돌리면 ROTATED가 되고, 오른쪽 아래 피치 2×2가 생긴다
 * - 그 4칸이 터지면 위 타일이 두 칸씩 떨어지고 새 타일 두 개씩이 채워져 AFTER가 된다(연쇄 없음)
 */
const START = ['PCMSPC', 'SMCPMS', 'CPSMCP', 'MSPCSM', 'PCMSPC', 'SMPPCM', 'CSMCPS', 'MCSMPC', 'PMCSMP', 'CSPMCS'];
const ROTATED = ['PCMSPC', 'SMCPMS', 'CPSMCP', 'MSPCSM', 'PCMSPC', 'SCSMCM', 'CSMPPS', 'MMCPPC', 'PMCSMP', 'CSPMCS'];
const AFTER = ['PCMCMC', 'SMCSPS', 'CPSSPP', 'MSPPMM', 'PCMMCC', 'SCSCSM', 'CSMSPS', 'MMCMCC', 'PMCSMP', 'CSPMCS'];
const SEL = { top: 5, left: 1, size: 3 };
/** ROTATED에서 터지는 칸 */
const POPPED = new Set(['6,3', '6,4', '7,3', '7,4']);
/** AFTER에서 칸이 움직인 열과 칸 수(새 타일은 보드 위에서, 기존 타일은 두 칸 위에서 내려온다) */
const FALL_COLS = new Set([3, 4]);
const FALL_CELLS = 2;
const FALL_ROWS_END = 8;
/** 2×2(4개)가 한 번에 처음 터질 때 점수: 4² × 1² × 10 */
const POP_POINTS = 160;

const COLOR: Record<string, TileColor> = { P: 'peach', C: 'cream', M: 'mauve', S: 'slate' };

type Page = { title: string; body: string };

const PAGES: Page[] = [
  {
    title: '게임 시작',
    body: '네 가지 색 타일이 판을 채우면 게임이 시작돼요. 시간이 다 되기 전에 점수를 최대한 모아보세요.',
  },
  {
    title: '드래그해서 타일 선택',
    body: '타일을 누른 채 대각선으로 드래그해 2×2부터 6×6까지 정사각형을 골라요. 테두리가 초록색이면 선택할 수 있어요.',
  },
  {
    title: '회전해서 놓기',
    body: '선택한 영역 안을 누르고 빙글 돌리면 가운데를 중심으로 회전해요. 손을 떼면 90° 단위로 맞춰 놓여요.',
  },
  {
    title: '타일이 터져요',
    body: '같은 색 타일로 정사각형을 이루면 타일이 터지면서 점수를 얻어요.',
  },
  {
    title: '새로운 타일 생성',
    body: '터진 자리로 위의 타일이 떨어지고, 빈 곳에는 새 타일이 내려와요. 최대한 많은 점수를 얻어서 내 실력을 뽐내보세요.',
  },
];

type Props = { onClose: () => void };

/** 튜토리얼 화면: 게임 화면 미리보기와 설명, 다음(마지막 페이지는 닫기) 버튼, 왼쪽 위 X 버튼 */
export function Tutorial({ onClose }: Props) {
  const [index, setIndex] = useState(0);
  const page = PAGES[index];
  const isLast = index === PAGES.length - 1;

  return (
    <main className="tutorial canvas">
      <div className="tutorial-top">
        <button type="button" className="tutorial-close" aria-label="튜토리얼 닫기" onClick={onClose}>
          <Close size={24} />
        </button>
        <h1 className="tutorial-heading">튜토리얼</h1>
      </div>

      <header className="tutorial-head" aria-live="polite">
        <p className="tutorial-step">
          {index + 1} / {PAGES.length}
        </p>
        <h2 className="tutorial-title">{page.title}</h2>
        <p className="tutorial-desc">{page.body}</p>
      </header>

      <section className="tutorial-preview" aria-hidden="true">
        <div className="game-board-wrap">
          {/* 페이지가 바뀔 때마다 애니메이션을 처음부터 다시 돌린다 */}
          <div key={index} className="game-board tutorial-board">
            <PreviewBoard page={index} />
          </div>
        </div>
      </section>

      <footer className="tutorial-foot">
        <div className="tutorial-dots" aria-hidden="true">
          {PAGES.map((p, i) => (
            <span key={p.title} className={`tutorial-dot${i === index ? ' is-active' : ''}`} />
          ))}
        </div>
        <button
          type="button"
          className="nemo-btn nemo-btn-primary tutorial-next"
          onClick={isLast ? onClose : () => setIndex(index + 1)}
        >
          {isLast ? '닫기' : '다음'}
        </button>
      </footer>
    </main>
  );
}

function cellStyle(r: number, c: number): CSSProperties {
  return { left: `${(c * 100) / COLS}%`, top: `${(r * 100) / ROWS}%` };
}

function TileView({
  ch,
  style,
  className = '',
}: {
  ch: string;
  style: CSSProperties;
  className?: string;
}) {
  return (
    <div className={`tile tile-${COLOR[ch]} ${className}`} style={style}>
      <span className="tile-face" />
    </div>
  );
}

/** 선택 영역(SEL)을 보드 기준 위치·크기로 */
const selStyle: CSSProperties = {
  left: `${(SEL.left * 100) / COLS}%`,
  top: `${(SEL.top * 100) / ROWS}%`,
  width: `${(SEL.size * 100) / COLS}%`,
  height: `${(SEL.size * 100) / ROWS}%`,
};

function PreviewBoard({ page }: { page: number }) {
  if (page === 0 || page === 1) {
    return (
      <>
        {renderGrid(START)}
        {page === 1 && (
          <div className="tut-area" style={selStyle}>
            <div className="tut-drag">
              <span className="tut-finger tut-finger-corner" />
            </div>
          </div>
        )}
      </>
    );
  }

  if (page === 2) {
    // 선택 영역 밖 타일은 그대로, 안쪽 3×3은 묶어서 가운데를 중심으로 돌린다
    const inner: ReactNode[] = [];
    for (let i = 0; i < SEL.size; i++) {
      for (let j = 0; j < SEL.size; j++) {
        inner.push(
          <TileView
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
        {renderGrid(START, (r, c) => r >= SEL.top && r < SEL.top + SEL.size && c >= SEL.left && c < SEL.left + SEL.size)}
        <div className="tut-area tut-rotate" style={selStyle}>
          {inner}
          <div className="game-selection tut-fill" />
          <span className="tut-finger tut-finger-top-right" />
        </div>
      </>
    );
  }

  if (page === 3) {
    return (
      <>
        {ROTATED.flatMap((row, r) =>
          [...row].map((ch, c) => (
            <TileView
              key={`${r},${c}`}
              ch={ch}
              style={cellStyle(r, c)}
              className={POPPED.has(`${r},${c}`) ? 'tut-pop' : ''}
            />
          )),
        )}
        <span className="tut-points" style={{ left: `${(4 * 100) / COLS}%`, top: `${(7 * 100) / ROWS}%` }}>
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
          return (
            <TileView
              key={`${r},${c}`}
              ch={ch}
              style={style}
              className={moved ? `tut-fall${r < FALL_CELLS ? ' tut-new' : ''}` : ''}
            />
          );
        }),
      )}
    </>
  );
}

function renderGrid(grid: string[], skip?: (r: number, c: number) => boolean) {
  return grid.flatMap((row, r) =>
    [...row].map((ch, c) =>
      skip?.(r, c) ? null : <TileView key={`${r},${c}`} ch={ch} style={cellStyle(r, c)} />,
    ),
  );
}
