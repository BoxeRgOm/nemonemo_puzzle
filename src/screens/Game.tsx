import { Device } from '@apps-in-toss/web-framework';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import {
  type Board,
  COLS,
  type DragRect,
  ROWS,
  type Square,
  TIME_BONUS_PER_TILE_SEC,
  TIME_LIMIT_SEC,
  WHOLE_BOARD,
  collapseAndRefill,
  createBoard,
  findHint,
  findMatches,
  inSquare,
  maxFallCells,
  rectFromDrag,
  rotateSquare,
  scoreFor,
} from '../game/logic';
import { submitLeaderboardScore } from '../game/leaderboard';
import './Game.css';

type Props = {
  best: bigint;
  onGameOver: (score: bigint) => void;
  onExit: () => void;
};

type Phase = 'countdown' | 'playing' | 'over';

const COUNTDOWN = ['3', '2', '1', 'Start'];
const POP_MS = 220;
/** 타일이 한 칸 내려가는 데 걸리는 시간 — 기존 타일과 새 타일이 같은 속도로 움직인다 */
const CELL_FALL_MS = 70;
/** 게임 시작 때 첫 보드가 내려오는 속도 — 일반 낙하의 2배 빠르게 */
const INITIAL_CELL_FALL_MS = CELL_FALL_MS / 2;
/** 낙하가 끝난 뒤 다음 연쇄 판정까지 잠깐 쉬는 시간 */
const SETTLE_MS = 60;
/** 이 시간 동안 아무 조작이 없으면 터트릴 수 있는 영역을 힌트로 보여 준다 */
const HINT_IDLE_MS = 3000;
/** 손가락이 이 거리(px) 안에서만 움직이고 떨어지면 드래그가 아니라 탭으로 본다 */
const TAP_SLOP_PX = 10;
/** 탭 한 번에 90° 돌아가는 애니메이션 시간 */
const TAP_ROTATE_MS = 180;
/** 마지막 탭 뒤 이 시간 안에 다시 탭하지 않으면 지금까지 돌린 만큼 확정한다 */
const TAP_GAP_MS = 320;
/** 탭으로 돌릴 수 있는 최대 횟수(3번 = 270°) */
const MAX_TAPS = 3;

type Drag =
  | { mode: 'select'; r0: number; c0: number; pointerId: number }
  | {
      mode: 'rotate';
      cx: number;
      cy: number;
      lastAngle: number;
      total: number;
      /** 탭으로 이미 돌려 둔 각도(°). 드래그는 이 각도에서 이어서 돈다 */
      base: number;
      startX: number;
      startY: number;
      /** TAP_SLOP_PX보다 멀리 움직였으면 드래그 회전, 아니면 탭 */
      moved: boolean;
      pointerId: number;
    };

/** 선택 영역을 탭해서 돌리는 중인 상태: 탭 수만큼 90°씩 시계 방향으로 돌고, 잠시 뒤 확정한다 */
type TapSpin = { sel: Square; count: number; timer: number };

function triggerHaptic() {
  try {
    Device.triggerHaptic({ type: 'success' }).catch(() => {});
  } catch {
    // 햅틱을 지원하지 않는 환경이면 조용히 넘어간다
  }
}

export function Game({ best, onGameOver, onExit }: Props) {
  const [phase, setPhase] = useState<Phase>('countdown');
  const [countIdx, setCountIdx] = useState(0);
  const [round, setRound] = useState(0);

  const [board, setBoard] = useState<Board | null>(null);
  const [selection, setSelection] = useState<Square | null>(null);
  const [dragRect, setDragRect] = useState<DragRect | null>(null);
  const [rotation, setRotationState] = useState(0);
  /** 화면에 그려진 회전 각도(애니메이션 시작점 계산용) */
  const rotationRef = useRef(0);
  const setRotation = useCallback((deg: number) => {
    rotationRef.current = deg;
    setRotationState(deg);
  }, []);
  const tapSpinRef = useRef<TapSpin | null>(null);
  const spinRafRef = useRef(0);
  /** 탭으로 돌리던 것을 없던 일로 한다(일시정지·게임 종료·다시하기) */
  const cancelTapSpin = useCallback(() => {
    const spin = tapSpinRef.current;
    if (spin) window.clearTimeout(spin.timer);
    tapSpinRef.current = null;
    cancelAnimationFrame(spinRafRef.current);
  }, []);
  const [removing, setRemoving] = useState<Set<number>>(new Set());
  const [instant, setInstant] = useState<Set<number>>(new Set());
  const [score, setScore] = useState<bigint>(0n);
  const [remaining, setRemaining] = useState(TIME_LIMIT_SEC);
  const [paused, setPaused] = useState(false);
  /** 힌트 영역과 그 힌트를 계산한 보드. 보드가 바뀌면 그 힌트는 더 이상 보이지 않는다 */
  const [hint, setHint] = useState<{ square: Square; board: Board } | null>(null);
  /** 누르거나 손을 뗄 때마다 늘려서 힌트 대기 시간을 처음부터 다시 잰다 */
  const [activity, setActivity] = useState(0);
  const pausedRef = useRef(false);
  /** 턴 진행 중에 시간이 다 됐는지 — 턴이 끝나면 게임을 끝낸다 */
  const timeUpRef = useRef(false);

  const boardRef = useRef<HTMLDivElement | null>(null);
  /**
   * iOS에서 타일을 길게 누르면 돋보기(텍스트 선택 루페)가 뜨는 것을 막는다.
   * React의 touchstart 리스너는 passive라 preventDefault가 안 먹어서 직접 단다.
   * 보드는 버튼이 없어 클릭 합성이 막혀도 괜찮고, 포인터 이벤트는 그대로 온다.
   */
  const attachBoard = useCallback((el: HTMLDivElement | null) => {
    const prev = boardRef.current as (HTMLDivElement & { __offTouch?: () => void }) | null;
    prev?.__offTouch?.();
    boardRef.current = el;
    if (!el) return;
    const block = (e: TouchEvent) => e.preventDefault();
    el.addEventListener('touchstart', block, { passive: false });
    (el as HTMLDivElement & { __offTouch?: () => void }).__offTouch = () =>
      el.removeEventListener('touchstart', block);
  }, []);
  const dragRef = useRef<Drag | null>(null);
  const selectionRef = useRef<Square | null>(null);
  const boardStateRef = useRef<Board | null>(null);
  const remainingRef = useRef(TIME_LIMIT_SEC);
  const busyRef = useRef(false);
  const phaseRef = useRef<Phase>('countdown');
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    selectionRef.current = selection;
    boardStateRef.current = board;
    phaseRef.current = phase;
  }, [selection, board, phase]);

  const later = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
  }, []);

  // 화면을 떠나면 남은 타이머를 정리한다
  useEffect(() => {
    return () => {
      for (const id of timersRef.current) window.clearTimeout(id);
      if (tapSpinRef.current) window.clearTimeout(tapSpinRef.current.timer);
      cancelAnimationFrame(spinRafRef.current);
    };
  }, []);

  // 카운트다운: 3 → 2 → 1 → Start, 1초 간격
  useEffect(() => {
    if (phase !== 'countdown') return;
    const id = window.setTimeout(() => {
      if (countIdx < COUNTDOWN.length - 1) {
        setCountIdx(countIdx + 1);
      } else {
        remainingRef.current = TIME_LIMIT_SEC;
        setRemaining(TIME_LIMIT_SEC);
        setScore(0n);
        setSelection(null);
        setRemoving(new Set());
        busyRef.current = false;
        setBoard(createBoard());
        setPhase('playing');
      }
    }, 1000);
    return () => window.clearTimeout(id);
  }, [phase, countIdx, round]);

  // 앱이 백그라운드(홈 화면 등)로 가면 게임을 일시정지한다
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && phaseRef.current === 'playing' && !pausedRef.current) {
        pausedRef.current = true;
        dragRef.current = null;
        cancelTapSpin();
        setDragRect(null);
        setRotation(0);
        setPaused(true);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [cancelTapSpin, setRotation]);

  const resume = () => {
    pausedRef.current = false;
    setPaused(false);
  };

  // 게임이 끝나면 최고 점수 갱신을 알린다
  useEffect(() => {
    if (phase === 'over') {
      onGameOver(score);
      // 플레이가 끝난 뒤 한 번만 토스 게임센터 리더보드에 점수를 제출한다
      void submitLeaderboardScore(score);
    }
    // 끝난 순간의 점수 한 번만 보고한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const endGame = () => {
    dragRef.current = null;
    cancelTapSpin();
    setSelection(null);
    setDragRect(null);
    setRotation(0);
    setPhase('over');
  };

  // 타이머: 일시정지 중이거나 앱이 백그라운드에 있는 동안에는 줄어들지 않는다
  useEffect(() => {
    if (phase !== 'playing') return;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      const elapsed = (now - last) / 1000;
      last = now;
      if (document.hidden || pausedRef.current) return;
      remainingRef.current = Math.max(0, remainingRef.current - elapsed);
      setRemaining(remainingRef.current);
      if (remainingRef.current <= 0) {
        // 턴(터트리기·연쇄)이 진행 중이면 기다렸다가 그 턴의 점수·시간을 더한 뒤 판단한다
        if (busyRef.current) {
          timeUpRef.current = true;
          return;
        }
        endGame();
      }
    }, 100);
    return () => window.clearInterval(id);
    // endGame은 ref와 setter만 쓰므로 phase가 바뀔 때만 타이머를 다시 건다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  // 3초 동안 조작이 없으면 한 번 돌려서 터트릴 수 있는 영역을 찾아 보여 준다(없으면 보여 주지 않는다)
  useEffect(() => {
    if (phase !== 'playing' || paused || !board) return;
    const id = window.setTimeout(() => {
      if (busyRef.current || dragRef.current || pausedRef.current) return;
      const square = findHint(board);
      if (square) setHint({ square, board });
    }, HINT_IDLE_MS);
    return () => window.clearTimeout(id);
  }, [phase, paused, board, score, activity]);

  const restart = () => {
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
    dragRef.current = null;
    cancelTapSpin();
    busyRef.current = false;
    timeUpRef.current = false;
    pausedRef.current = false;
    setPaused(false);
    setBoard(null);
    setSelection(null);
    setDragRect(null);
    setRemoving(new Set());
    setRotation(0);
    setCountIdx(0);
    setRound((n) => n + 1);
    setPhase('countdown');
  };

  const cellAt = (clientX: number, clientY: number) => {
    const el = boardRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    const c = Math.floor(((clientX - rect.left) / rect.width) * COLS);
    const r = Math.floor(((clientY - rect.top) / rect.height) * ROWS);
    return {
      r: Math.max(0, Math.min(ROWS - 1, r)),
      c: Math.max(0, Math.min(COLS - 1, c)),
      inside: c >= 0 && c < COLS && r >= 0 && r < ROWS,
      rect,
    };
  };

  /** 턴이 끝났을 때: 웨이브 점수의 합(10×Σ k²·m_k²)과 터트린 타일 1개당 0.25초를 더한다 */
  const finishTurn = (tilesThisTurn: number, pointsThisTurn: bigint) => {
    busyRef.current = false;
    setScore((sc) => sc + pointsThisTurn);
    // 턴 도중 0초가 됐어도 이번 턴(연쇄 포함)의 점수와 시간을 모두 더한다.
    // 더한 시간이 남아 있으면 게임을 이어 가고, 그래도 0초면 끝낸다
    timeUpRef.current = false;
    remainingRef.current = Math.min(
      TIME_LIMIT_SEC,
      remainingRef.current + tilesThisTurn * TIME_BONUS_PER_TILE_SEC,
    );
    setRemaining(remainingRef.current);
    if (remainingRef.current <= 0) endGame();
  };

  /** 한 번 터트리기: 낙하가 끝나면 보드 전체를 다시 검사해 콤보로 이어간다. 콤보도 같은 턴이다 */
  const popWave = (
    current: Board,
    matched: Set<number>,
    tilesSoFar: number,
    combosSoFar: number,
    pointsSoFar: bigint,
  ) => {
    const tilesThisTurn = tilesSoFar + matched.size;
    const combos = combosSoFar + 1;
    const pointsThisTurn = pointsSoFar + scoreFor(matched.size, combos);
    setRemoving(matched);
    triggerHaptic();

    later(() => {
      const next = collapseAndRefill(current, matched);
      setRemoving(new Set());
      setBoard(next);
      later(() => {
        const more = findMatches(next, WHOLE_BOARD);
        if (more.size > 0) {
          popWave(next, more, tilesThisTurn, combos, pointsThisTurn);
        } else {
          finishTurn(tilesThisTurn, pointsThisTurn);
        }
      }, maxFallCells(next) * CELL_FALL_MS + SETTLE_MS);
    }, POP_MS);
  };

  const resolveRotation = (sq: Square, quarterTurns: number) => {
    const current = boardStateRef.current;
    if (!current) return;
    const rotated = rotateSquare(current, sq, quarterTurns);

    // 돌린 타일은 제자리로 바로 옮긴다(미끄러지는 애니메이션 없이)
    const ids = new Set<number>();
    for (let r = sq.top; r < sq.top + sq.size; r++) {
      for (let c = sq.left; c < sq.left + sq.size; c++) ids.add(rotated[r][c].id);
    }
    setInstant(ids);
    requestAnimationFrame(() => requestAnimationFrame(() => setInstant(new Set())));
    setBoard(rotated);

    // 터지지 않으면 선택을 그대로 두어 이어서 다시 돌릴 수 있게 하고, 터지면 선택을 해제한다
    const matched = findMatches(rotated, sq);
    if (matched.size === 0) return;
    setSelection(null);
    busyRef.current = true;
    popWave(rotated, matched, 0, 0, 0n);
  };

  /** 회전 각도를 지금 값에서 target(°)까지 부드럽게 돌린다 */
  const animateRotation = (target: number) => {
    cancelAnimationFrame(spinRafRef.current);
    const from = rotationRef.current;
    const duration = (Math.abs(target - from) / 90) * TAP_ROTATE_MS;
    if (duration <= 0) {
      setRotation(target);
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 3;
      setRotation(from + (target - from) * eased);
      if (t < 1) spinRafRef.current = requestAnimationFrame(step);
    };
    spinRafRef.current = requestAnimationFrame(step);
  };

  /** 탭한 횟수만큼(90°×횟수) 돌린 것을 보드에 확정한다 */
  const commitTapSpin = () => {
    const spin = tapSpinRef.current;
    if (!spin) return;
    cancelTapSpin();
    setRotation(0);
    if (phaseRef.current !== 'playing' || pausedRef.current) return;
    resolveRotation(spin.sel, spin.count);
  };

  /** 선택 영역을 한 번 탭할 때마다 90°씩 더 돌리고, 잠시 더 탭이 없으면 확정한다 */
  const onSelectionTap = (sel: Square) => {
    const prev = tapSpinRef.current;
    if (prev) window.clearTimeout(prev.timer);
    const count = Math.min(MAX_TAPS, (prev?.count ?? 0) + 1);
    if (count !== prev?.count) animateRotation(count * 90);
    // 세 번째 탭이면 더 기다리지 않고 애니메이션이 끝나는 대로 확정한다
    const wait = count >= MAX_TAPS ? TAP_ROTATE_MS + 40 : TAP_GAP_MS;
    tapSpinRef.current = { sel: prev?.sel ?? sel, count, timer: window.setTimeout(commitTapSpin, wait) };
  };

  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (phaseRef.current !== 'playing' || pausedRef.current || busyRef.current || dragRef.current)
      return;
    const hit = cellAt(e.clientX, e.clientY);
    if (!hit || !hit.inside) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setHint(null);
    setActivity((n) => n + 1);

    const sel = selectionRef.current;
    const spin = tapSpinRef.current;
    if (sel && inSquare(sel, hit.r, hit.c)) {
      // 탭으로 돌리는 중이면 확정을 미루고, 이번 누름이 탭인지 드래그인지 손을 뗄 때 정한다
      if (spin) window.clearTimeout(spin.timer);
      const cellW = hit.rect.width / COLS;
      const cellH = hit.rect.height / ROWS;
      const cx = hit.rect.left + (sel.left + sel.size / 2) * cellW;
      const cy = hit.rect.top + (sel.top + sel.size / 2) * cellH;
      dragRef.current = {
        mode: 'rotate',
        cx,
        cy,
        lastAngle: Math.atan2(e.clientY - cy, e.clientX - cx),
        total: 0,
        base: spin ? spin.count * 90 : 0,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        pointerId: e.pointerId,
      };
      return;
    }

    // 탭으로 돌리는 중에 선택 영역 밖을 누르면 지금까지 돌린 만큼 바로 확정한다
    if (spin) {
      commitTapSpin();
      return;
    }

    setSelection(null);
    setDragRect(rectFromDrag(hit.r, hit.c, hit.r, hit.c));
    dragRef.current = { mode: 'select', r0: hit.r, c0: hit.c, pointerId: e.pointerId };
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    if (drag.mode === 'select') {
      const hit = cellAt(e.clientX, e.clientY);
      if (!hit) return;
      setDragRect(rectFromDrag(drag.r0, drag.c0, hit.r, hit.c));
      return;
    }

    const angle = Math.atan2(e.clientY - drag.cy, e.clientX - drag.cx);
    let diff = angle - drag.lastAngle;
    if (diff > Math.PI) diff -= 2 * Math.PI;
    if (diff < -Math.PI) diff += 2 * Math.PI;
    drag.lastAngle = angle;
    drag.total += diff;
    if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > TAP_SLOP_PX) {
      drag.moved = true;
      cancelAnimationFrame(spinRafRef.current);
    }
    // 탭할 때 손가락이 살짝 흔들리는 정도로는 돌리지 않는다
    if (drag.moved) setRotation(drag.base + (drag.total * 180) / Math.PI);
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setActivity((n) => n + 1);
    if (drag.mode === 'select') {
      // 손을 뗀 위치까지 다시 계산한다(마지막 move 이벤트를 놓쳐도 맞게)
      const hit = cellAt(e.clientX, e.clientY);
      const rect = hit ? rectFromDrag(drag.r0, drag.c0, hit.r, hit.c) : null;
      setDragRect(null);
      if (rect?.valid && phaseRef.current === 'playing') {
        setSelection({ top: rect.top, left: rect.left, size: rect.width });
      }
      return;
    }

    const sel = selectionRef.current;
    if (!drag.moved) {
      if (sel && phaseRef.current === 'playing') onSelectionTap(sel);
      return;
    }

    // 드래그로 돌렸다: 탭으로 돌려 둔 각도(base)에 이어서 90° 단위로 맞춘다
    cancelTapSpin();
    const quarterTurns = Math.round((drag.base + (drag.total * 180) / Math.PI) / 90);
    setRotation(0);
    if (!sel || quarterTurns % 4 === 0 || phaseRef.current !== 'playing') return;
    resolveRotation(sel, quarterTurns);
  };

  const timeRatio = remaining / TIME_LIMIT_SEC;
  // 타일 DOM 순서를 id 순으로 고정한다. 순서가 바뀌면 브라우저가 이동 애니메이션을 건너뛰어
  // 기존 타일이 순간이동하고 새 타일만 내려오는 것처럼 보인다.
  const tiles = board
    ? board
        .flatMap((row, r) => row.map((tile, c) => ({ tile, r, c })))
        .sort((a, b) => a.tile.id - b.tile.id)
    : [];

  return (
    <main className="game canvas">
      {phase === 'countdown' && (
        <div className="game-countdown" aria-live="assertive">
          <span key={`${round}-${countIdx}`} className="game-countdown-text">
            {COUNTDOWN[countIdx]}
          </span>
        </div>
      )}

      {phase === 'playing' && paused && (
        <div className="game-paused">
          <dl className="game-paused-stats">
            <div className="game-paused-stat">
              <dt>남은 시간</dt>
              <dd>{Math.ceil(remaining)}초</dd>
            </div>
            <div className="game-paused-stat">
              <dt>점수</dt>
              <dd>{score.toLocaleString('ko-KR')}점</dd>
            </div>
          </dl>
          <button type="button" className="nemo-btn nemo-btn-primary game-resume" onClick={resume}>
            계속하기
          </button>
        </div>
      )}

      {phase !== 'countdown' && board && !(phase === 'playing' && paused) && (
        <>
          <section className="game-hud">
            <div className="game-hud-row">
              <span className="game-hud-label">점수</span>
              <span className="game-hud-score">{score.toLocaleString('ko-KR')}</span>
            </div>
            <div
              className="game-timebar"
              role="progressbar"
              aria-label="남은 시간"
              aria-valuemin={0}
              aria-valuemax={TIME_LIMIT_SEC}
              aria-valuenow={Math.ceil(remaining)}
            >
              <div
                className={`game-timebar-fill${remaining <= 10 ? ' is-low' : ''}`}
                style={{ transform: `scaleX(${timeRatio})` }}
              />
            </div>
            <span className="game-hud-time">{Math.ceil(remaining)}초</span>
          </section>

          <div className="game-board-wrap">
            <div
              ref={attachBoard}
              className="game-board"
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endDrag}
              onPointerCancel={endDrag}
            >
              {tiles.map(({ tile, r, c }) => {
                const selected = selection !== null && inSquare(selection, r, c);
                const rotating = selected && rotation !== 0;
                const classes = ['tile', `tile-${tile.color}`];
                if (tile.drop > 0) classes.push('tile-spawn');
                if (removing.has(tile.id)) classes.push('tile-pop');
                if (instant.has(tile.id) || rotating) classes.push('tile-instant');
                const style: CSSProperties & Record<string, string | number> = {
                  left: `${(c * 100) / COLS}%`,
                  top: `${(r * 100) / ROWS}%`,
                  '--drop': tile.drop,
                  // 움직인 칸 수에 비례한 시간 → 모든 타일이 같은 속도로 내려온다
                  transitionDuration: `${tile.fall * CELL_FALL_MS}ms`,
                  animationDuration: `${tile.drop * (tile.initial ? INITIAL_CELL_FALL_MS : CELL_FALL_MS)}ms`,
                };
                if (rotating && selection) {
                  const ox = (selection.left + selection.size / 2 - c) * 100;
                  const oy = (selection.top + selection.size / 2 - r) * 100;
                  style.transformOrigin = `${ox}% ${oy}%`;
                  style.transform = `rotate(${rotation}deg)`;
                  style.zIndex = 2;
                }
                return (
                  <div key={tile.id} className={classes.join(' ')} style={style}>
                    <span className="tile-face" />
                  </div>
                );
              })}

              {hint && hint.board === board && !dragRect && (
                <div
                  className="game-hint-area"
                  aria-hidden="true"
                  style={
                    {
                      left: `${(hint.square.left * 100) / COLS}%`,
                      top: `${(hint.square.top * 100) / ROWS}%`,
                      width: `${(hint.square.size * 100) / COLS}%`,
                      height: `${(hint.square.size * 100) / ROWS}%`,
                      '--hint-size': hint.square.size,
                    } as CSSProperties
                  }
                >
                  {/* 왼쪽 위 한 칸에서 오른쪽 아래까지 한 칸씩 드래그하듯 커지기를 반복한다 */}
                  <div className="game-hint">
                    <span className="game-hint-finger" />
                  </div>
                </div>
              )}

              {dragRect && (
                <div
                  className={`game-drag-rect ${dragRect.valid ? 'is-valid' : 'is-invalid'}`}
                  style={{
                    left: `${(dragRect.left * 100) / COLS}%`,
                    top: `${(dragRect.top * 100) / ROWS}%`,
                    width: `${(dragRect.width * 100) / COLS}%`,
                    height: `${(dragRect.height * 100) / ROWS}%`,
                  }}
                />
              )}

              {selection && (
                <div
                  className="game-selection"
                  style={{
                    left: `${(selection.left * 100) / COLS}%`,
                    top: `${(selection.top * 100) / ROWS}%`,
                    width: `${(selection.size * 100) / COLS}%`,
                    height: `${(selection.size * 100) / ROWS}%`,
                    transform: `rotate(${rotation}deg)`,
                  }}
                />
              )}
            </div>
          </div>
        </>
      )}

      {phase === 'over' && (
        <div className="game-dim">
          <div className="game-modal" role="dialog" aria-modal="true" aria-labelledby="game-result">
            <p id="game-result" className="game-modal-score">
              점수 : {score.toLocaleString('ko-KR')}점.
            </p>
            <p className="game-modal-best">
              최고 점수 {(score > best ? score : best).toLocaleString('ko-KR')}점
            </p>
            <div className="game-modal-actions">
              <button type="button" className="nemo-btn nemo-btn-secondary" onClick={onExit}>
                메인화면
              </button>
              <button type="button" className="nemo-btn nemo-btn-primary" onClick={restart}>
                다시하기
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
