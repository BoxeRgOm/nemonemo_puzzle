export const COLS = 6;
export const ROWS = 10;
export const MIN_SQUARE = 2;
export const MAX_SQUARE = 6;

export const TIME_LIMIT_SEC = 60;
/** 한 턴에 터트린 타일 1개당 턴이 끝날 때 늘어나는 시간(초). 남은 시간은 TIME_LIMIT_SEC를 넘지 않는다. */
export const TIME_BONUS_PER_TILE_SEC = 0.25;

/** 타일 4색 — 실제 색값은 Game.css의 --tile-* 변수 */
export type TileColor = 'peach' | 'cream' | 'mauve' | 'slate';
export const TILE_COLORS: TileColor[] = ['peach', 'cream', 'mauve', 'slate'];

export type Tile = {
  id: number;
  color: TileColor;
  /** 새로 생긴 타일이 보드 위 보이지 않는 곳에서 몇 칸 내려오는지(등장 애니메이션용). 0이면 등장 애니메이션 없음 */
  drop: number;
  /** 기존 타일이 이번 낙하에서 몇 칸 내려갔는지(이동 애니메이션 시간 계산용) */
  fall: number;
  /** 게임 시작 때 처음 깔린 타일이면 true — 첫 등장 낙하를 더 빠르게 보여 준다 */
  initial?: boolean;
};

/** board[row][col], row 0이 맨 위 */
export type Board = Tile[][];

export type Square = { top: number; left: number; size: number };

/** 드래그 중 그리는 사각형. 정사각형이 아닐 수도 있다 */
export type DragRect = { top: number; left: number; width: number; height: number; valid: boolean };

/** 보드 전체를 덮는 영역(연쇄 판정용) */
export const WHOLE_BOARD = { top: 0, left: 0, width: COLS, height: ROWS };

type Region = { top: number; left: number; width: number; height: number };

let nextId = 1;

function randomColor(): TileColor {
  return TILE_COLORS[Math.floor(Math.random() * TILE_COLORS.length)];
}

function newTile(drop: number): Tile {
  return { id: nextId++, color: randomColor(), drop, fall: 0 };
}

/**
 * 첫 보드: 시작부터 터질 수 있는 정사각형이 없게 만든다.
 * 같은 색 정사각형은 크기와 상관없이 같은 색 2×2를 반드시 포함하므로, 칸을 채울 때
 * 왼쪽·위·왼쪽 위 세 칸이 모두 같은 색이면 그 색만 빼고 고르면 된다(항상 3색이 남는다).
 * 열마다 보드 높이만큼 위에서 한꺼번에 내려온다.
 */
export function createBoard(): Board {
  const board: Board = [];
  for (let r = 0; r < ROWS; r++) {
    const row: Tile[] = [];
    for (let c = 0; c < COLS; c++) {
      let choices = TILE_COLORS;
      if (r > 0 && c > 0) {
        const up = board[r - 1][c].color;
        if (board[r - 1][c - 1].color === up && row[c - 1].color === up) {
          choices = TILE_COLORS.filter((color) => color !== up);
        }
      }
      const color = choices[Math.floor(Math.random() * choices.length)];
      row.push({ id: nextId++, color, drop: ROWS, fall: 0, initial: true });
    }
    board.push(row);
  }
  return board;
}

/**
 * 드래그 시작 칸부터 현재 칸까지를 덮는 사각형.
 * 가로·세로가 같고 2칸 이상(2×2~6×6)일 때만 선택할 수 있다.
 */
export function rectFromDrag(r0: number, c0: number, r1: number, c1: number): DragRect {
  const top = Math.min(r0, r1);
  const left = Math.min(c0, c1);
  const height = Math.abs(r1 - r0) + 1;
  const width = Math.abs(c1 - c0) + 1;
  const valid = width === height && width >= MIN_SQUARE && width <= MAX_SQUARE;
  return { top, left, width, height, valid };
}

export function inSquare(sq: Square, r: number, c: number) {
  return r >= sq.top && r < sq.top + sq.size && c >= sq.left && c < sq.left + sq.size;
}

/** 선택 영역을 시계 방향으로 quarterTurns × 90° 돌린 새 보드 */
export function rotateSquare(board: Board, sq: Square, quarterTurns: number): Board {
  const turns = ((quarterTurns % 4) + 4) % 4;
  if (turns === 0) return board;
  const next = board.map((row) => row.slice());
  const { top, left, size: s } = sq;
  let sub = Array.from({ length: s }, (_, i) =>
    Array.from({ length: s }, (_, j) => board[top + i][left + j]),
  );
  for (let t = 0; t < turns; t++) {
    // 시계 방향: new[i][j] = old[s-1-j][i]
    sub = Array.from({ length: s }, (_, i) =>
      Array.from({ length: s }, (_, j) => sub[s - 1 - j][i]),
    );
  }
  for (let i = 0; i < s; i++) {
    for (let j = 0; j < s; j++) {
      next[top + i][left + j] = { ...sub[i][j], drop: 0, fall: 0 };
    }
  }
  return next;
}

function toRegion(area: Square | Region): Region {
  return 'size' in area
    ? { top: area.top, left: area.left, width: area.size, height: area.size }
    : area;
}

/** 주어진 영역과 한 칸이라도 겹치는, 같은 색으로 채워진 정사각형(2×2 이상)을 모두 찾는다 */
function findMatchSquares(board: Board, area: Square | Region): Square[] {
  const region = toRegion(area);
  const squares: Square[] = [];
  for (let size = MIN_SQUARE; size <= MAX_SQUARE; size++) {
    for (let top = 0; top + size <= ROWS; top++) {
      for (let left = 0; left + size <= COLS; left++) {
        const overlaps =
          top < region.top + region.height &&
          top + size > region.top &&
          left < region.left + region.width &&
          left + size > region.left;
        if (!overlaps) continue;
        const color = board[top][left].color;
        let same = true;
        for (let r = top; r < top + size && same; r++) {
          for (let c = left; c < left + size; c++) {
            if (board[r][c].color !== color) {
              same = false;
              break;
            }
          }
        }
        if (same) squares.push({ top, left, size });
      }
    }
  }
  return squares;
}

/**
 * 주어진 영역과 한 칸이라도 겹치는, 같은 색으로 채워진 정사각형(2×2 이상)의 타일 id 집합.
 * 연쇄 판정은 WHOLE_BOARD를 넘긴다.
 */
export function findMatches(board: Board, area: Square | Region): Set<number> {
  const matched = new Set<number>();
  for (const sq of findMatchSquares(board, area)) {
    for (let r = sq.top; r < sq.top + sq.size; r++) {
      for (let c = sq.left; c < sq.left + sq.size; c++) matched.add(board[r][c].id);
    }
  }
  return matched;
}

/**
 * 힌트: 한 번 돌려서 바로 터트릴 수 있는 선택 영역을 고른다. 없으면 null.
 * - 돌렸을 때 생기는 같은 색 정사각형이 가장 많은 영역을 고른다
 * - 개수가 같으면 더 작은 영역을 고른다
 * - 크기까지 같으면(예: 2×2를 돌려 2×2 하나씩) 가장 아래, 그다음 가장 오른쪽에 있는 영역을 고른다
 */
export function findHint(board: Board): Square | null {
  let best: { sq: Square; count: number } | null = null;
  for (let size = MIN_SQUARE; size <= MAX_SQUARE; size++) {
    for (let top = 0; top + size <= ROWS; top++) {
      for (let left = 0; left + size <= COLS; left++) {
        const sq = { top, left, size };
        let count = 0;
        for (let turns = 1; turns <= 3; turns++) {
          count = Math.max(count, findMatchSquares(rotateSquare(board, sq, turns), sq).length);
        }
        if (count === 0) continue;
        if (!best || isBetterHint(sq, count, best.sq, best.count)) best = { sq, count };
      }
    }
  }
  return best?.sq ?? null;
}

function isBetterHint(a: Square, aCount: number, b: Square, bCount: number) {
  if (aCount !== bCount) return aCount > bCount;
  if (a.size !== b.size) return a.size < b.size;
  const aBottom = a.top + a.size;
  const bBottom = b.top + b.size;
  if (aBottom !== bBottom) return aBottom > bBottom;
  const aRight = a.left + a.size;
  const bRight = b.left + b.size;
  return aRight > bRight;
}

/** 지운 타일 자리를 위쪽 타일이 채우고, 맨 위 빈칸에는 새 타일을 만든다 */
export function collapseAndRefill(board: Board, removed: Set<number>): Board {
  const next: Board = Array.from({ length: ROWS }, () => new Array<Tile>(COLS));
  for (let c = 0; c < COLS; c++) {
    const kept: { tile: Tile; from: number }[] = [];
    for (let r = 0; r < ROWS; r++) {
      const t = board[r][c];
      if (!removed.has(t.id)) kept.push({ tile: t, from: r });
    }
    const missing = ROWS - kept.length;
    // 새 타일은 보드 위에서 빈칸 수만큼 내려온다 — 기존 타일과 같은 속도로 맞추기 위해 칸 수를 기록한다
    for (let r = 0; r < missing; r++) next[r][c] = newTile(missing);
    kept.forEach(({ tile, from }, i) => {
      const to = missing + i;
      next[to][c] = { ...tile, drop: 0, fall: to - from };
    });
  }
  return next;
}

/** 이번 낙하에서 가장 멀리 움직인 칸 수(낙하가 끝나는 시점 계산용) */
export function maxFallCells(board: Board): number {
  let max = 0;
  for (const row of board) for (const t of row) max = Math.max(max, t.drop, t.fall);
  return max;
}

/**
 * 한 번 터질 때(웨이브)의 점수 = 10 × (터진 타일 수)² × k²
 * - k: 그 턴에서 몇 번째로 터졌는지. 처음 터진 것이 1, 낙하 뒤 다시 터지면 2, 3…
 * 한 턴의 점수는 웨이브 점수의 합이다: 10 × (m1²×1 + m2²×4 + m3²×9 + …)
 */
export function scoreFor(tileCount: number, waveIndex: number): bigint {
  const m = BigInt(tileCount);
  const k = BigInt(waveIndex);
  return 10n * m * m * k * k;
}
