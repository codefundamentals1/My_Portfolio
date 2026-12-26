import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Pause, Play, RotateCcw } from "lucide-react";
import { ArcadeSynth, loadBestScore, prefersReducedMotion, saveBestScore, setupHiDpiCanvas } from "./shared/arcade";
import { usePlayZoneMute } from "./shared/mute";
import "./shared/arcade.css";

const MAP = [
  "###################",
  "#........#........#",
  "#o##.###.#.###.##o#",
  "#.................#",
  "#.##.#.#####.#.##.#",
  "#....#...#...#....#",
  "####.###.#.###.####",
  "####.#.......#.####",
  "####.#.##-##.#.####",
  "T....#.#GGG#.#....T",
  "####.#.#####.#.####",
  "####.#.......#.####",
  "####.#.#####.#.####",
  "#........#........#",
  "#.##.###.#.###.##.#",
  "#o.#.....P.....#.o#",
  "##.#.#.#####.#.#.##",
  "#....#...#...#....#",
  "#.######.#.######.#",
  "#.................#",
  "###################",
];

const COLS = 19;
const ROWS = 21;
const S = 24;
const W = COLS * S;
const H = ROWS * S;
const BEST_KEY = "pz-best-pacman";

type Dir = "up" | "down" | "left" | "right";
type Phase = "menu" | "play" | "dying" | "pause" | "levelup" | "over";
type GhostState = "housed" | "exiting" | "roam" | "frightened" | "dead";

type Entity = { c: number; r: number; tc: number; tr: number; prog: number; dir: Dir; speed: number; x: number; y: number };
type Pac = Entity & { queued: Dir; mouth: number };
type Ghost = Entity & { id: number; state: GhostState; releaseAt: number; reviveT: number; exitStep: number; home: [number, number] };
type Popup = { x: number; y: number; text: string; life: number; color: string };

const DIRS: Record<Dir, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
const OPP: Record<Dir, Dir> = { up: "down", down: "up", left: "right", right: "left" };
const GHOST_COLORS = ["#fb7185", "#c084fc", "#38bdf8"];
const SCATTER: [number, number][] = [[1, 1], [COLS - 2, 1], [1, ROWS - 2]];

const tileAt = (c: number, r: number) => {
  if (r < 0 || r >= ROWS) return "#";
  if (c < 0) c = COLS - 1;
  if (c >= COLS) c = 0;
  return MAP[r][c];
};
const walkable = (c: number, r: number, isGhost: boolean) => {
  const t = tileAt(c, r);
  if (t === "#") return false;
  if ((t === "-" || t === "G") && !isGhost) return false;
  return true;
};
const idx = (c: number, r: number) => r * COLS + c;

function findTiles(ch: string): [number, number][] {
  const out: [number, number][] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (MAP[r][c] === ch) out.push([c, r]);
    }
  }
  return out;
}

function makeEntity(c: number, r: number, dir: Dir, speed: number): Entity {
  return { c, r, tc: c, tr: r, prog: 0, dir, speed, x: c * S + S / 2, y: r * S + S / 2 };
}

export function MazeMunch() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const synthRef = useRef<ArcadeSynth | null>(null);
  const swipeRef = useRef<{ x: number; y: number } | null>(null);
  const { muted } = usePlayZoneMute();

  const gameRef = useRef<{
    phase: Phase;
    pac: Pac;
    ghosts: Ghost[];
    pellets: Set<number>;
    powers: Set<number>;
    popups: Popup[];
    score: number;
    best: number;
    lives: number;
    level: number;
    frightT: number;
    combo: number;
    modeT: number;
    animT: number;
    deathT: number;
    fruitT: number;
    fruitActive: boolean;
  }>({
    phase: "menu",
    pac: { ...makeEntity(9, 15, "left", 2.25), queued: "left", mouth: 0 },
    ghosts: [],
    pellets: new Set(),
    powers: new Set(),
    popups: [],
    score: 0,
    best: loadBestScore(BEST_KEY),
    lives: 3,
    level: 1,
    frightT: 0,
    combo: 0,
    modeT: 0,
    animT: 0,
    deathT: 0,
    fruitT: 7000,
    fruitActive: false,
  });

  const [hud, setHud] = useState(() => ({
    phase: "menu" as Phase,
    score: 0,
    best: gameRef.current.best,
    lives: 3,
    level: 1,
    isNewBest: false,
  }));

  const syncHud = (isNewBest = false) => {
    const g = gameRef.current;
    setHud({ phase: g.phase, score: g.score, best: g.best, lives: g.lives, level: g.level, isNewBest });
  };

  const resetPositions = () => {
    const g = gameRef.current;
    const [pc, pr] = findTiles("P")[0];
    g.pac = { ...makeEntity(pc, pr, "left", 2.25), queued: "left", mouth: 0 };
    const homes = findTiles("G");
    g.ghosts = homes.map(([c, r], i) => ({
      ...makeEntity(c, r, "up", 1.85),
      id: i,
      state: "housed",
      releaseAt: i * 2400 + 700,
      reviveT: 0,
      exitStep: 0,
      home: [c, r],
    }));
    g.frightT = 0;
    g.combo = 0;
    g.modeT = 0;
  };

  const fillPellets = () => {
    const g = gameRef.current;
    g.pellets = new Set();
    g.powers = new Set();
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (MAP[r][c] === ".") g.pellets.add(idx(c, r));
        if (MAP[r][c] === "o") g.powers.add(idx(c, r));
      }
    }
    g.fruitActive = false;
    g.fruitT = 7500;
  };

  const initRound = () => {
    const g = gameRef.current;
    g.score = 0;
    g.lives = 3;
    g.level = 1;
    g.popups = [];
    fillPellets();
    resetPositions();
    syncHud(false);
  };

  const addScore = (n: number, x?: number, y?: number, color = "#d7f68f") => {
    const g = gameRef.current;
    g.score += n;
    if (g.score > g.best) {
      g.best = g.score;
      saveBestScore(BEST_KEY, g.best);
    }
    if (x !== undefined && y !== undefined) {
      g.popups.push({ x, y, text: `+${n}`, life: 1, color });
    }
    syncHud();
  };

  const begin = () => {
    const g = gameRef.current;
    if (g.phase === "menu" || g.phase === "over") initRound();
    g.phase = "play";
    syncHud();
    canvasRef.current?.focus();
  };

  const togglePause = () => {
    const g = gameRef.current;
    if (g.phase === "play") {
      g.phase = "pause";
      syncHud();
    } else if (g.phase === "pause") {
      g.phase = "play";
      syncHud();
    }
  };

  const queueDir = (d: Dir) => {
    gameRef.current.pac.queued = d;
  };

  useEffect(() => {
    initRound();
    const synth = new ArcadeSynth();
    synth.setMuted(muted);
    synthRef.current = synth;
    return () => {
      synth.dispose();
      synthRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    synthRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const map: Record<string, Dir> = {
        ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
        w: "up", s: "down", a: "left", d: "right",
      };
      const dir = map[event.key] ?? map[event.key.toLowerCase()];
      if (dir) {
        event.preventDefault();
        queueDir(dir);
      } else if (event.key.toLowerCase() === "p") {
        togglePause();
      } else if ((event.key === " " || event.key === "Enter") && (gameRef.current.phase === "menu" || gameRef.current.phase === "over" || gameRef.current.phase === "levelup" || gameRef.current.phase === "pause")) {
        event.preventDefault();
        begin();
      }
    };
    const onVis = () => {
      if (document.hidden && gameRef.current.phase === "play") {
        gameRef.current.phase = "pause";
        syncHud();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("visibilitychange", onVis);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = setupHiDpiCanvas(canvas, W, H);
    if (!ctx) return;
    const reduced = prefersReducedMotion();

    const setTarget = (e: Entity, dir: Dir) => {
      const [dx, dy] = DIRS[dir];
      e.dir = dir;
      e.tc = e.c + dx;
      e.tr = e.r + dy;
    };

    const stepEntity = (e: Entity, dt: number, mult: number) => {
      e.prog += e.speed * mult * dt;
      if (e.prog >= S) {
        e.prog = 0;
        e.c = e.tc;
        e.r = e.tr;
        if (e.c < 0) e.c = COLS - 1;
        if (e.c >= COLS) e.c = 0;
        e.x = e.c * S + S / 2;
        e.y = e.r * S + S / 2;
        return true;
      }
      const [dx, dy] = DIRS[e.dir];
      e.x = e.c * S + S / 2 + dx * e.prog;
      e.y = e.r * S + S / 2 + dy * e.prog;
      return false;
    };

    const ghostArrived = (ghost: Ghost) => {
      const g = gameRef.current;
      if (ghost.state === "housed" || ghost.state === "dead") {
        ghost.tc = ghost.c;
        ghost.tr = ghost.r;
        return;
      }
      if (ghost.state === "exiting") {
        const path: [number, number][] = [[9, 9], [9, 8], [9, 7]];
        if (ghost.exitStep < path.length) {
          const [c, r] = path[ghost.exitStep++];
          ghost.tc = c;
          ghost.tr = r;
          if (c === ghost.c && r === ghost.r) ghostArrived(ghost);
          return;
        }
        ghost.state = g.frightT > 0 ? "frightened" : "roam";
      }

      const options = (Object.keys(DIRS) as Dir[]).filter((d) => {
        if (d === OPP[ghost.dir]) return false;
        const [dx, dy] = DIRS[d];
        const t = tileAt(ghost.c + dx, ghost.r + dy);
        if (t === "-" || t === "G") return false;
        return walkable(ghost.c + dx, ghost.r + dy, true);
      });
      const opts = options.length ? options : [OPP[ghost.dir]];

      let choice: Dir = opts[0];
      if (ghost.state === "frightened") {
        choice = opts[Math.floor(Math.random() * opts.length)];
      } else {
        const scatter = g.modeT % 27000 < 7000;
        let target: [number, number] = SCATTER[ghost.id];
        if (!scatter) {
          if (ghost.id === 0) target = [g.pac.c, g.pac.r];
          else if (ghost.id === 1) {
            const [dx, dy] = DIRS[g.pac.dir];
            target = [g.pac.c + dx * 4, g.pac.r + dy * 4];
          } else {
            target = Math.random() < 0.25 ? SCATTER[2] : [g.pac.c, g.pac.r];
          }
        }
        let bestD = Infinity;
        for (const d of opts) {
          const [dx, dy] = DIRS[d];
          const dist = (ghost.c + dx - target[0]) ** 2 + (ghost.r + dy - target[1]) ** 2;
          if (dist < bestD) {
            bestD = dist;
            choice = d;
          }
        }
      }
      setTarget(ghost, choice);
    };

    const pacArrived = () => {
      const g = gameRef.current;
      const i = idx(g.pac.c, g.pac.r);
      if (g.pellets.has(i)) {
        g.pellets.delete(i);
        addScore(10);
        synthRef.current?.tone(g.pellets.size % 2 ? 480 : 560, 0.035, { type: "triangle", volume: 0.024 });
      }
      if (g.powers.has(i)) {
        g.powers.delete(i);
        addScore(50, g.pac.x, g.pac.y - 10, "#fcd34d");
        g.frightT = Math.max(3200, 6600 - g.level * 350);
        g.combo = 0;
        g.ghosts.forEach((gh) => {
          if (gh.state === "roam") gh.state = "frightened";
        });
        synthRef.current?.tone(260, 0.24, { type: "triangle", volume: 0.06, slideTo: 520 });
      }
      if (g.fruitActive && g.pac.c === 9 && g.pac.r === 11) {
        g.fruitActive = false;
        g.fruitT = 13000;
        addScore(150, g.pac.x, g.pac.y - 12, "#d7f68f");
        synthRef.current?.chord([660, 880, 1175], 0.055);
      }

      if (!g.pellets.size && !g.powers.size) {
        g.level += 1;
        addScore(100);
        fillPellets();
        resetPositions();
        g.phase = "levelup";
        synthRef.current?.chord([523, 659, 784, 1047], 0.08);
        syncHud();
        return;
      }

      for (const d of [g.pac.queued, g.pac.dir]) {
        const [dx, dy] = DIRS[d];
        if (walkable(g.pac.c + dx, g.pac.r + dy, false)) {
          setTarget(g.pac, d);
          return;
        }
      }
      g.pac.tc = g.pac.c;
      g.pac.tr = g.pac.r;
    };

    const drawEyes = (gx: number, gy: number, dir: Dir) => {
      const [dx, dy] = DIRS[dir];
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(gx - 3.6, gy - 2.6, 3.2, 0, Math.PI * 2);
      ctx.arc(gx + 3.6, gy - 2.6, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#161b3a";
      ctx.beginPath();
      ctx.arc(gx - 3.6 + dx * 1.4, gy - 2.6 + dy * 1.4, 1.6, 0, Math.PI * 2);
      ctx.arc(gx + 3.6 + dx * 1.4, gy - 2.6 + dy * 1.4, 1.6, 0, Math.PI * 2);
      ctx.fill();
    };

    const draw = () => {
      const g = gameRef.current;
      ctx.fillStyle = "#0b0d17";
      ctx.fillRect(0, 0, W, H);

      // neon blueprint grid lines
      ctx.strokeStyle = "rgba(131, 148, 255, 0.05)";
      ctx.lineWidth = 1;
      for (let x = 0; x <= W; x += S) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      for (let y = 0; y <= H; y += S) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
      }

      // walls
      for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
          const t = MAP[r][c];
          if (t === "#") {
            ctx.fillStyle = "#1c2447";
            ctx.strokeStyle = "#4d67c7";
            ctx.lineWidth = 1.25;
            ctx.beginPath();
            ctx.roundRect(c * S + 2, r * S + 2, S - 4, S - 4, 5);
            ctx.fill();
            ctx.stroke();
          } else if (t === "-") {
            ctx.fillStyle = "#f4a4d6";
            ctx.fillRect(c * S + 3, r * S + S / 2 - 2, S - 6, 4);
          }
        }
      }

      // pellets
      ctx.fillStyle = "#e8e7d6";
      g.pellets.forEach((i) => {
        const c = i % COLS;
        const r = Math.floor(i / COLS);
        ctx.beginPath();
        ctx.arc(c * S + S / 2, r * S + S / 2, 2.3, 0, Math.PI * 2);
        ctx.fill();
      });

      // power orbs
      const pulse = reduced ? 1 : 0.78 + Math.sin(g.animT / 140) * 0.22;
      g.powers.forEach((i) => {
        const c = i % COLS;
        const r = Math.floor(i / COLS);
        const cx = c * S + S / 2;
        const cy = r * S + S / 2;
        ctx.fillStyle = `rgba(215, 246, 143, ${pulse * 0.28})`;
        ctx.beginPath();
        ctx.arc(cx, cy, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#d7f68f";
        ctx.beginPath();
        ctx.arc(cx, cy, 5.2, 0, Math.PI * 2);
        ctx.fill();
      });

      // bonus starfruit in center corridor
      if (g.fruitActive) {
        const fx = 9 * S + S / 2;
        const fy = 11 * S + S / 2;
        ctx.fillStyle = "#fcd34d";
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
          const rad = k % 2 ? 4 : 8.5;
          if (k === 0) ctx.moveTo(fx + Math.cos(a) * rad, fy + Math.sin(a) * rad);
          else ctx.lineTo(fx + Math.cos(a) * rad, fy + Math.sin(a) * rad);
        }
        ctx.closePath();
        ctx.fill();
      }

      // player chomper
      const dirAngle = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[g.pac.dir];
      let mouth = Math.abs(Math.sin(g.pac.mouth)) * 0.27 * Math.PI + 0.04;
      if (g.phase === "dying") mouth = Math.min(Math.PI, ((70 - g.deathT) / 70) * Math.PI);
      ctx.fillStyle = "#d7f68f";
      ctx.beginPath();
      ctx.moveTo(g.pac.x, g.pac.y);
      ctx.arc(g.pac.x, g.pac.y, S * 0.44, dirAngle + mouth, dirAngle - mouth + Math.PI * 2);
      ctx.closePath();
      ctx.fill();

      // ghosts
      if (g.phase !== "dying") {
        for (const gh of g.ghosts) {
          if (gh.state === "dead") {
            drawEyes(gh.x, gh.y, gh.dir);
            continue;
          }
          const R = S * 0.42;
          const fright = gh.state === "frightened";
          const blink = fright && g.frightT < 1800 && Math.floor(g.animT / 190) % 2 === 0;
          ctx.fillStyle = fright ? (blink ? "#eef2ff" : "#3b5bfd") : GHOST_COLORS[gh.id];
          ctx.beginPath();
          ctx.arc(gh.x, gh.y - 1, R, Math.PI, 0);
          const bottom = gh.y + R - 1;
          ctx.lineTo(gh.x + R, bottom);
          const wave = Math.floor(g.animT / 160) % 2 === 0 ? 3 : 0;
          for (let k = 2; k >= 0; k--) {
            ctx.lineTo(gh.x - R + (k + 0.5) * ((R * 2) / 3), bottom - 4 - wave);
            ctx.lineTo(gh.x - R + k * ((R * 2) / 3), bottom);
          }
          ctx.closePath();
          ctx.fill();
          if (fright) {
            ctx.fillStyle = blink ? "#fb7185" : "#e8eaf2";
            ctx.beginPath();
            ctx.arc(gh.x - 3.6, gh.y - 2.6, 2, 0, Math.PI * 2);
            ctx.arc(gh.x + 3.6, gh.y - 2.6, 2, 0, Math.PI * 2);
            ctx.fill();
          } else {
            drawEyes(gh.x, gh.y, gh.dir);
          }
        }
      }

      // score popups
      ctx.font = "700 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      for (const p of g.popups) {
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
      }
      ctx.globalAlpha = 1;
    };

    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dtMs = Math.min(now - prev, 60);
      prev = now;
      const dt = dtMs / 16.667;
      const g = gameRef.current;

      if (!document.hidden && (g.phase === "play" || g.phase === "dying")) {
        g.animT += dtMs;
        g.modeT += dtMs;
        const mult = 1 + (g.level - 1) * 0.08;

        g.popups.forEach((p) => {
          p.y -= dt * 0.55;
          p.life -= dt * 0.025;
        });
        g.popups = g.popups.filter((p) => p.life > 0);

        if (g.phase === "dying") {
          g.deathT -= dt;
          if (g.deathT <= 0) {
            g.lives -= 1;
            if (g.lives <= 0) {
              g.phase = "over";
              syncHud(g.score > 0 && g.score >= g.best);
            } else {
              resetPositions();
              g.phase = "play";
              syncHud();
            }
          }
        } else {
          if (g.frightT > 0) {
            g.frightT -= dtMs;
            if (g.frightT <= 0) {
              g.ghosts.forEach((gh) => {
                if (gh.state === "frightened") gh.state = "roam";
              });
            }
          }

          g.fruitT -= dtMs;
          if (g.fruitT <= 0) {
            g.fruitActive = !g.fruitActive;
            g.fruitT = g.fruitActive ? 9000 : 12000;
          }

          g.pac.mouth += dt * 0.26;
          if (stepEntity(g.pac, dt, mult)) pacArrived();

          for (const gh of g.ghosts) {
            if (gh.state === "housed") {
              gh.releaseAt -= dtMs;
              if (gh.releaseAt <= 0) {
                gh.state = "exiting";
                gh.exitStep = 0;
                ghostArrived(gh);
              }
              continue;
            }
            if (gh.state === "dead") {
              gh.reviveT -= dtMs;
              if (gh.reviveT <= 0) {
                gh.state = "exiting";
                gh.exitStep = 0;
                ghostArrived(gh);
              }
              continue;
            }
            const saved = gh.speed;
            gh.speed = gh.state === "frightened" ? 1.15 : saved;
            if (stepEntity(gh, dt, mult)) ghostArrived(gh);
            gh.speed = saved;
          }

          for (const gh of g.ghosts) {
            if (gh.state === "housed" || gh.state === "dead" || gh.state === "exiting") continue;
            const d2 = (gh.x - g.pac.x) ** 2 + (gh.y - g.pac.y) ** 2;
            if (d2 < (S * 0.6) ** 2) {
              if (gh.state === "frightened") {
                g.combo += 1;
                addScore(200 * 2 ** (g.combo - 1), gh.x, gh.y - 8, "#7dd3fc");
                gh.state = "dead";
                gh.reviveT = 2200;
                gh.c = gh.tc = gh.home[0];
                gh.r = gh.tr = gh.home[1];
                gh.prog = 0;
                gh.x = gh.c * S + S / 2;
                gh.y = gh.r * S + S / 2;
                synthRef.current?.tone(660, 0.14, { type: "triangle", volume: 0.06, slideTo: 1120 });
              } else {
                g.phase = "dying";
                g.deathT = 70;
                synthRef.current?.tone(380, 0.42, { type: "sawtooth", volume: 0.06, slideTo: 95 });
                break;
              }
            }
          }
        }
      }
      draw();
      raf = requestAnimationFrame(tick);
    };

    draw();
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <section className="station" aria-labelledby="pacman-title">
      <header className="station-heading">
        <div>
          <h1 id="pacman-title">Maze Munch</h1>
          <p>Clear every glowing orb in the circuit maze. Power orbs flip the bots.</p>
        </div>
        <div className="station-actions arcade-actions">
          {(hud.phase === "play" || hud.phase === "pause") && (
            <button type="button" className="arcade-button" onClick={togglePause}>
              {hud.phase === "pause" ? <Play size={15} /> : <Pause size={15} />} {hud.phase === "pause" ? "Resume" : "Pause"}
            </button>
          )}
          <button type="button" className="arcade-button" onClick={() => { initRound(); gameRef.current.phase = "play"; syncHud(); }}>
            <RotateCcw size={15} aria-hidden="true" /> Reset
          </button>
        </div>
      </header>

      <div className="arcade-cabinet">
        <dl className="arcade-hud">
          <div><dt>Score</dt><dd>{hud.score}</dd></div>
          <div><dt>Best</dt><dd className="is-gold">{hud.best}</dd></div>
          <div><dt>Level</dt><dd className="is-cyan">{hud.level}</dd></div>
          <div><dt>Lives</dt><dd className="is-life">{hud.lives}</dd></div>
        </dl>

        <div className="arcade-stage">
          <canvas
            ref={canvasRef}
            className="arcade-canvas"
            style={{ width: `min(100cqw, calc(100cqh * ${W / H}))`, height: `min(100cqh, calc(100cqw * ${H / W}))` }}
            tabIndex={0}
            aria-label="Maze Munch game board"
            onPointerDown={(e) => { swipeRef.current = { x: e.clientX, y: e.clientY }; }}
            onPointerUp={(e) => {
              const s = swipeRef.current;
              swipeRef.current = null;
              if (!s) return;
              const dx = e.clientX - s.x;
              const dy = e.clientY - s.y;
              if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
              queueDir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up");
            }}
          />

          {(hud.phase === "menu" || hud.phase === "pause" || hud.phase === "levelup" || hud.phase === "over") && (
            <div className="arcade-overlay">
              <h2>
                {hud.phase === "menu" && "Maze Munch"}
                {hud.phase === "pause" && "Paused"}
                {hud.phase === "levelup" && `Maze ${hud.level} Ready`}
                {hud.phase === "over" && "Circuit Cleared?"}
              </h2>
              <p>
                {hud.phase === "menu" && "Eat every dot, warp through side tunnels, and grab the center star (+150)."}
                {hud.phase === "pause" && "Take a breather — press Resume or P to jump back in."}
                {hud.phase === "levelup" && "+100 bonus points. Bots are faster now!"}
                {hud.phase === "over" && `Score ${hud.score} · Level ${hud.level} · Best ${hud.best}`}
              </p>
              {hud.phase === "over" && hud.isNewBest && <span className="arcade-best-tag">New Best</span>}
              <button type="button" className="arcade-button primary" onClick={begin}>
                {hud.phase === "menu" ? "Start chomping" : hud.phase === "pause" ? "Resume" : hud.phase === "levelup" ? "Continue" : "Play again"}
              </button>
            </div>
          )}
        </div>

        <footer className="arcade-footer">
          <p className="arcade-help arcade-kb-hint">Arrows / WASD to steer · P to pause</p>
          <div className="arcade-dpad arcade-touch-only" aria-label="Maze steering">
            <button type="button" className="arcade-pad-btn up" aria-label="Steer up" onPointerDown={(e) => { e.preventDefault(); queueDir("up"); }}><ArrowUp size={18} /></button>
            <button type="button" className="arcade-pad-btn left" aria-label="Steer left" onPointerDown={(e) => { e.preventDefault(); queueDir("left"); }}><ArrowLeft size={18} /></button>
            <button type="button" className="arcade-pad-btn down" aria-label="Steer down" onPointerDown={(e) => { e.preventDefault(); queueDir("down"); }}><ArrowDown size={18} /></button>
            <button type="button" className="arcade-pad-btn right" aria-label="Steer right" onPointerDown={(e) => { e.preventDefault(); queueDir("right"); }}><ArrowRight size={18} /></button>
          </div>
        </footer>
      </div>
    </section>
  );
}
