export type BubbleColor = 0 | 1 | 2 | 3 | 4 | 5;

export const BUBBLE_PALETTE: Array<{ name: string; base: string; light: string; dark: string }> = [
  { name: "Coral", base: "#ff6b6b", light: "#ffd0d0", dark: "#b82936" },
  { name: "Lagoon", base: "#4ecdc4", light: "#d4fbf8", dark: "#177d76" },
  { name: "Sunburst", base: "#ffd166", light: "#fff6d6", dark: "#b87c0f" },
  { name: "Iris", base: "#9b87f5", light: "#e7e1ff", dark: "#4b389d" },
  { name: "Mint", base: "#6ee7b7", light: "#dffcf0", dark: "#188f62" },
  { name: "Tangerine", base: "#ff9f43", light: "#ffe6cb", dark: "#b85c0b" },
];

export const BOARD_COLS = 9;
export const BOARD_ROWS = 12;
export const BUBBLE_RADIUS = 20;
export const ROW_STEP = Math.round(BUBBLE_RADIUS * Math.sqrt(3)); // ~35
export const WORLD_WIDTH = BOARD_COLS * BUBBLE_RADIUS * 2 + BUBBLE_RADIUS; // 380
export const WORLD_HEIGHT = 500;
export const CEILING_Y = 26;
export const LAUNCHER_X = WORLD_WIDTH / 2;
export const LAUNCHER_Y = WORLD_HEIGHT - 36;
export const DANGER_Y = LAUNCHER_Y - 46;

export type GridCell = { row: number; col: number };
export type BubbleCell = BubbleColor | null;

export type FlyingShot = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: BubbleColor;
};

export type FallingBubble = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: BubbleColor;
  alpha: number;
};

export type PopParticle = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  life: number;
  maxLife: number;
  size: number;
};

export type BubbleGameState = {
  grid: BubbleCell[][];
  level: number;
  score: number;
  bestScore: number;
  shotsUntilRow: number;
  shotsPerRow: number;
  colorCount: number;
  currentColor: BubbleColor;
  nextColor: BubbleColor;
  aimAngle: number; // radians, -PI+0.2 to -0.2 (pointing up)
  flying: FlyingShot | null;
  falling: FallingBubble[];
  particles: PopParticle[];
  status: "playing" | "won" | "lost";
  combo: number;
  rowOffset: number; // parity offset when ceiling rows drop
};

export const BUBBLE_STORAGE_KEY = "play-zone-bubble-v1";

export function rowCols(row: number, rowOffset = 0): number {
  const odd = (row + rowOffset) % 2 === 1;
  return odd ? BOARD_COLS - 1 : BOARD_COLS;
}

export function cellToWorld(row: number, col: number, rowOffset = 0): { x: number; y: number } {
  const odd = (row + rowOffset) % 2 === 1;
  return {
    x: BUBBLE_RADIUS + (odd ? BUBBLE_RADIUS : 0) + col * BUBBLE_RADIUS * 2,
    y: CEILING_Y + row * ROW_STEP,
  };
}

export function getNeighbors(row: number, col: number, rowOffset = 0): GridCell[] {
  const odd = (row + rowOffset) % 2 === 1;
  const deltas = odd
    ? [
        [0, -1],
        [0, 1],
        [-1, 0],
        [-1, 1],
        [1, 0],
        [1, 1],
      ]
    : [
        [0, -1],
        [0, 1],
        [-1, -1],
        [-1, 0],
        [1, -1],
        [1, 0],
      ];
  const out: GridCell[] = [];
  for (const [dr, dc] of deltas) {
    const nr = row + dr;
    const nc = col + dc;
    if (nr < 0 || nr >= BOARD_ROWS) continue;
    if (nc < 0 || nc >= rowCols(nr, rowOffset)) continue;
    out.push({ row: nr, col: nc });
  }
  return out;
}

export function createEmptyGrid(): BubbleCell[][] {
  return Array.from({ length: BOARD_ROWS }, () => Array.from({ length: BOARD_COLS }, () => null));
}

export function generateLevelGrid(level: number, colorCount: number, rowOffset = 0): BubbleCell[][] {
  const grid = createEmptyGrid();
  const filledRows = Math.min(6, 3 + Math.floor((level + 1) / 2));
  for (let r = 0; r < filledRows; r++) {
    const cols = rowCols(r, rowOffset);
    for (let c = 0; c < cols; c++) {
      // Deterministic pleasant pattern with variety
      const seed = (r * 13 + c * 7 + level * 19 + Math.floor((r + c) / 2)) % colorCount;
      grid[r][c] = seed as BubbleColor;
    }
  }
  return grid;
}

export function findAvailableColors(grid: BubbleCell[][], fallbackCount: number): BubbleColor[] {
  const set = new Set<BubbleColor>();
  for (const row of grid) {
    for (const cell of row) {
      if (cell !== null) set.add(cell);
    }
  }
  if (set.size === 0) {
    return Array.from({ length: fallbackCount }, (_, i) => i as BubbleColor);
  }
  return [...set];
}

function pickRandomColor(grid: BubbleCell[][], colorCount: number): BubbleColor {
  const avail = findAvailableColors(grid, colorCount);
  return avail[Math.floor(Math.random() * avail.length)];
}

export function createBubbleState(level = 1, bestScore = 0): BubbleGameState {
  const colorCount = Math.min(BUBBLE_PALETTE.length, 3 + Math.floor((level + 1) / 2));
  const shotsPerRow = Math.max(5, 9 - Math.floor((level - 1) / 2));
  const grid = generateLevelGrid(level, colorCount, 0);
  return {
    grid,
    level,
    score: 0,
    bestScore,
    shotsUntilRow: shotsPerRow,
    shotsPerRow,
    colorCount,
    currentColor: pickRandomColor(grid, colorCount),
    nextColor: pickRandomColor(grid, colorCount),
    aimAngle: -Math.PI / 2,
    flying: null,
    falling: [],
    particles: [],
    status: "playing",
    combo: 0,
    rowOffset: 0,
  };
}

export function clampAimAngle(angle: number): number {
  const min = -Math.PI + 0.18;
  const max = -0.18;
  return Math.max(min, Math.min(max, angle));
}

export function traceAimPath(
  state: Pick<BubbleGameState, "grid" | "aimAngle" | "rowOffset">,
  maxSteps = 160,
): Array<{ x: number; y: number }> {
  const points: Array<{ x: number; y: number }> = [{ x: LAUNCHER_X, y: LAUNCHER_Y }];
  let x = LAUNCHER_X;
  let y = LAUNCHER_Y;
  const speed = 7;
  let vx = Math.cos(state.aimAngle) * speed;
  const vy = Math.sin(state.aimAngle) * speed;
  const hitDistSq = (BUBBLE_RADIUS * 1.82) ** 2;

  for (let i = 0; i < maxSteps; i++) {
    x += vx;
    y += vy;
    if (x <= BUBBLE_RADIUS) {
      x = BUBBLE_RADIUS + (BUBBLE_RADIUS - x);
      vx = -vx;
      points.push({ x, y });
    } else if (x >= WORLD_WIDTH - BUBBLE_RADIUS) {
      x = WORLD_WIDTH - BUBBLE_RADIUS - (x - (WORLD_WIDTH - BUBBLE_RADIUS));
      vx = -vx;
      points.push({ x, y });
    }
    if (y <= CEILING_Y) {
      points.push({ x, y: CEILING_Y });
      break;
    }
    let hit = false;
    for (let r = 0; r < BOARD_ROWS && !hit; r++) {
      const cols = rowCols(r, state.rowOffset);
      for (let c = 0; c < cols; c++) {
        if (state.grid[r][c] === null) continue;
        const pos = cellToWorld(r, c, state.rowOffset);
        const dx = x - pos.x;
        const dy = y - pos.y;
        if (dx * dx + dy * dy <= hitDistSq) {
          hit = true;
          break;
        }
      }
    }
    if (i % 3 === 0 || hit) points.push({ x, y });
    if (hit) break;
  }
  return points;
}

export function snapToNearestEmptyCell(
  grid: BubbleCell[][],
  x: number,
  y: number,
  rowOffset = 0,
): GridCell {
  let best: GridCell = { row: 0, col: 0 };
  let bestDist = Infinity;
  for (let r = 0; r < BOARD_ROWS; r++) {
    const cols = rowCols(r, rowOffset);
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] !== null) continue;
      const pos = cellToWorld(r, c, rowOffset);
      const d = (pos.x - x) ** 2 + (pos.y - y) ** 2;
      if (d < bestDist) {
        bestDist = d;
        best = { row: r, col: c };
      }
    }
  }
  return best;
}

export function findColorCluster(
  grid: BubbleCell[][],
  startRow: number,
  startCol: number,
  rowOffset = 0,
): GridCell[] {
  const target = grid[startRow]?.[startCol];
  if (target === null || target === undefined) return [];
  const visited = new Set<string>();
  const stack: GridCell[] = [{ row: startRow, col: startCol }];
  const cluster: GridCell[] = [];
  visited.add(`${startRow},${startCol}`);

  while (stack.length) {
    const curr = stack.pop()!;
    cluster.push(curr);
    for (const n of getNeighbors(curr.row, curr.col, rowOffset)) {
      const key = `${n.row},${n.col}`;
      if (visited.has(key)) continue;
      if (grid[n.row][n.col] === target) {
        visited.add(key);
        stack.push(n);
      }
    }
  }
  return cluster;
}

export function findDetachedCells(grid: BubbleCell[][], rowOffset = 0): GridCell[] {
  const connected = new Set<string>();
  const queue: GridCell[] = [];
  const topCols = rowCols(0, rowOffset);
  for (let c = 0; c < topCols; c++) {
    if (grid[0][c] !== null) {
      queue.push({ row: 0, col: c });
      connected.add(`0,${c}`);
    }
  }
  while (queue.length) {
    const curr = queue.shift()!;
    for (const n of getNeighbors(curr.row, curr.col, rowOffset)) {
      const key = `${n.row},${n.col}`;
      if (connected.has(key)) continue;
      if (grid[n.row][n.col] !== null) {
        connected.add(key);
        queue.push(n);
      }
    }
  }
  const detached: GridCell[] = [];
  for (let r = 0; r < BOARD_ROWS; r++) {
    const cols = rowCols(r, rowOffset);
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] !== null && !connected.has(`${r},${c}`)) {
        detached.push({ row: r, col: c });
      }
    }
  }
  return detached;
}

export function addCeilingRow(state: BubbleGameState): { grid: BubbleCell[][]; rowOffset: number; lost: boolean } {
  const nextOffset = (state.rowOffset + 1) % 2;
  const newGrid = createEmptyGrid();
  const topCols = rowCols(0, nextOffset);
  const avail = findAvailableColors(state.grid, state.colorCount);
  for (let c = 0; c < topCols; c++) {
    newGrid[0][c] = avail[Math.floor(Math.random() * avail.length)];
  }
  for (let r = 0; r < BOARD_ROWS - 1; r++) {
    const cols = rowCols(r, state.rowOffset);
    for (let c = 0; c < cols; c++) {
      if (c < rowCols(r + 1, nextOffset)) {
        newGrid[r + 1][c] = state.grid[r][c];
      }
    }
  }
  return {
    grid: newGrid,
    rowOffset: nextOffset,
    lost: checkBoardLost(newGrid, nextOffset),
  };
}

export function checkBoardLost(grid: BubbleCell[][], rowOffset = 0): boolean {
  for (let r = 0; r < BOARD_ROWS; r++) {
    const cols = rowCols(r, rowOffset);
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] !== null) {
        const pos = cellToWorld(r, c, rowOffset);
        if (pos.y + BUBBLE_RADIUS >= DANGER_Y) return true;
      }
    }
  }
  return false;
}

export function isBoardCleared(grid: BubbleCell[][]): boolean {
  return grid.every((row) => row.every((cell) => cell === null));
}

export function launchBubble(state: BubbleGameState): BubbleGameState {
  if (state.status !== "playing" || state.flying) return state;
  const speed = 640;
  return {
    ...state,
    flying: {
      x: LAUNCHER_X,
      y: LAUNCHER_Y,
      vx: Math.cos(state.aimAngle) * speed,
      vy: Math.sin(state.aimAngle) * speed,
      color: state.currentColor,
    },
    currentColor: state.nextColor,
    nextColor: pickRandomColor(state.grid, state.colorCount),
  };
}

export function stepBubblePhysics(
  state: BubbleGameState,
  dtSeconds: number,
  hooks?: { onBounce?: () => void; onPop?: (count: number) => void; onDrop?: (count: number) => void },
): BubbleGameState {
  const dt = Math.max(0, Math.min(dtSeconds, 0.05));
  let { flying, grid, falling, particles, score, bestScore, shotsUntilRow, rowOffset, status, combo } = state;

  // Animate falling bubbles
  if (falling.length) {
    falling = falling
      .map((b) => ({
        ...b,
        x: b.x + b.vx * dt,
        y: b.y + b.vy * dt,
        vy: b.vy + 780 * dt,
        alpha: Math.max(0, b.alpha - dt * 1.1),
      }))
      .filter((b) => b.y < WORLD_HEIGHT + 40 && b.alpha > 0.05);
  }

  // Animate pop particles
  if (particles.length) {
    particles = particles
      .map((p) => ({
        ...p,
        x: p.x + p.vx * dt,
        y: p.y + p.vy * dt,
        vy: p.vy + 260 * dt,
        life: p.life + dt,
      }))
      .filter((p) => p.life < p.maxLife);
  }

  if (flying && status === "playing") {
    const subSteps = 3;
    const subDt = dt / subSteps;
    let collided = false;
    const nextFlying: FlyingShot = { ...flying };
    const hitDistSq = (BUBBLE_RADIUS * 1.82) ** 2;

    for (let s = 0; s < subSteps && !collided; s++) {
      nextFlying.x += nextFlying.vx * subDt;
      nextFlying.y += nextFlying.vy * subDt;
      if (nextFlying.x <= BUBBLE_RADIUS) {
        nextFlying.x = BUBBLE_RADIUS + (BUBBLE_RADIUS - nextFlying.x);
        nextFlying.vx = -nextFlying.vx;
        hooks?.onBounce?.();
      } else if (nextFlying.x >= WORLD_WIDTH - BUBBLE_RADIUS) {
        nextFlying.x = WORLD_WIDTH - BUBBLE_RADIUS - (nextFlying.x - (WORLD_WIDTH - BUBBLE_RADIUS));
        nextFlying.vx = -nextFlying.vx;
        hooks?.onBounce?.();
      }

      if (nextFlying.y <= CEILING_Y) {
        nextFlying.y = CEILING_Y;
        collided = true;
      } else {
        for (let r = 0; r < BOARD_ROWS && !collided; r++) {
          const cols = rowCols(r, rowOffset);
          for (let c = 0; c < cols; c++) {
            if (grid[r][c] === null) continue;
            const pos = cellToWorld(r, c, rowOffset);
            const dx = nextFlying.x - pos.x;
            const dy = nextFlying.y - pos.y;
            if (dx * dx + dy * dy <= hitDistSq) {
              collided = true;
              break;
            }
          }
        }
      }
    }

    if (collided) {
      grid = grid.map((r) => [...r]);
      const target = snapToNearestEmptyCell(grid, nextFlying.x, nextFlying.y, rowOffset);
      grid[target.row][target.col] = nextFlying.color;
      flying = null;

      const cluster = findColorCluster(grid, target.row, target.col, rowOffset);
      if (cluster.length >= 3) {
        combo += 1;
        const newParticles: PopParticle[] = [];
        for (const cell of cluster) {
          const colVal = grid[cell.row][cell.col];
          const pos = cellToWorld(cell.row, cell.col, rowOffset);
          grid[cell.row][cell.col] = null;
          if (colVal !== null && particles.length + newParticles.length < 96) {
            const swatch = BUBBLE_PALETTE[colVal].light;
            for (let k = 0; k < 4; k++) {
              const ang = (Math.PI * 2 * k) / 4 + Math.random() * 0.5;
              const spd = 70 + Math.random() * 110;
              newParticles.push({
                x: pos.x,
                y: pos.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 40,
                color: swatch,
                life: 0,
                maxLife: 0.42 + Math.random() * 0.2,
                size: 3 + Math.random() * 3,
              });
            }
          }
        }
        particles = [...particles, ...newParticles];
        const detached = findDetachedCells(grid, rowOffset);
        const dropped: FallingBubble[] = [];
        for (const cell of detached) {
          const colVal = grid[cell.row][cell.col];
          if (colVal !== null) {
            const pos = cellToWorld(cell.row, cell.col, rowOffset);
            dropped.push({
              x: pos.x,
              y: pos.y,
              vx: (Math.random() - 0.5) * 90,
              vy: -60 - Math.random() * 60,
              color: colVal,
              alpha: 1,
            });
          }
          grid[cell.row][cell.col] = null;
        }
        falling = [...falling, ...dropped];
        score += cluster.length * 10 * combo + detached.length * 20;
        bestScore = Math.max(bestScore, score);
        hooks?.onPop?.(cluster.length);
        if (dropped.length) hooks?.onDrop?.(dropped.length);
      } else {
        combo = 0;
        shotsUntilRow -= 1;
        if (shotsUntilRow <= 0) {
          const added = addCeilingRow({ ...state, grid, rowOffset });
          grid = added.grid;
          rowOffset = added.rowOffset;
          shotsUntilRow = state.shotsPerRow;
          if (added.lost) status = "lost";
        }
      }

      if (status === "playing") {
        if (isBoardCleared(grid)) {
          status = "won";
          score += 250 * state.level;
          bestScore = Math.max(bestScore, score);
        } else if (checkBoardLost(grid, rowOffset)) {
          status = "lost";
        }
      }
    } else {
      flying = nextFlying;
    }
  }

  return {
    ...state,
    grid,
    flying,
    falling,
    particles,
    score,
    bestScore,
    shotsUntilRow,
    rowOffset,
    status,
    combo,
  };
}

export function loadBubbleBest(): { bestScore: number; maxLevel: number } {
  try {
    if (typeof localStorage === "undefined") return { bestScore: 0, maxLevel: 1 };
    const raw = localStorage.getItem(BUBBLE_STORAGE_KEY);
    if (!raw) return { bestScore: 0, maxLevel: 1 };
    const parsed = JSON.parse(raw) as { bestScore?: number; maxLevel?: number };
    return {
      bestScore: typeof parsed.bestScore === "number" ? parsed.bestScore : 0,
      maxLevel: typeof parsed.maxLevel === "number" ? Math.max(1, parsed.maxLevel) : 1,
    };
  } catch {
    return { bestScore: 0, maxLevel: 1 };
  }
}

export function saveBubbleBest(bestScore: number, maxLevel: number) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(BUBBLE_STORAGE_KEY, JSON.stringify({ bestScore, maxLevel }));
  } catch {
    // Ignore storage failures
  }
}
