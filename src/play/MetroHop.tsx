import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, RotateCcw } from "lucide-react";
import { ArcadeSynth, loadBestScore, prefersReducedMotion, saveBestScore, setupHiDpiCanvas } from "./shared/arcade";
import { usePlayZoneMute } from "./shared/mute";
import "./shared/arcade.css";

const W = 380;
const H = 560;
const COLS = 9;
const CELL = 42;
const GRID_X = (W - COLS * CELL) / 2;
const CAR_W = 62;
const CAR_H = 28;
const BEST_KEY = "pz-best-hopper";
const CAR_COLORS = ["#fb7185", "#fcd34d", "#38bdf8", "#c084fc", "#e2e8f0"];
const colX = (c: number) => GRID_X + c * CELL + CELL / 2;

type Phase = "menu" | "play" | "over";
type DeathKind = "car" | "train" | "behind";
type Row =
  | { type: "grass"; trees: Set<number>; coinCol: number }
  | { type: "road"; cars: { x: number; color: string }[]; dir: 1 | -1; speed: number; timer: number; coinCol: number }
  | { type: "rail"; train: number | null; warn: number; timer: number };

export function MetroHop() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const synthRef = useRef<ArcadeSynth | null>(null);
  const touchRef = useRef<{ x: number; y: number } | null>(null);
  const { muted } = usePlayZoneMute();

  const gameRef = useRef({
    phase: "menu" as Phase,
    world: {} as Record<number, Row>,
    chunkType: "grass" as Row["type"],
    chunkLeft: 0,
    genRow: 0,
    pc: 4,
    pr: 0,
    hop: 0,
    camera: -6,
    moved: false,
    autoSpeed: 0.006,
    score: 0,
    coins: 0,
    best: loadBestScore(BEST_KEY),
    deathKind: "car" as DeathKind,
    t: 0,
  });

  const [hud, setHud] = useState(() => ({
    phase: "menu" as Phase,
    score: 0,
    coins: 0,
    best: gameRef.current.best,
    deathKind: "car" as DeathKind,
    isNewBest: false,
  }));

  const syncHud = (isNewBest = false) => {
    const g = gameRef.current;
    setHud({ phase: g.phase, score: g.score, coins: g.coins, best: g.best, deathKind: g.deathKind, isNewBest });
  };

  const makeRow = (r: number): Row => {
    const g = gameRef.current;
    if (r < 3 || g.chunkLeft <= 0) {
      if (r < 3) { g.chunkType = "grass"; g.chunkLeft = 1; }
      else {
        const roll = Math.random();
        if (roll < 0.42) { g.chunkType = "grass"; g.chunkLeft = 1 + Math.floor(Math.random() * 2); }
        else if (roll < 0.89) { g.chunkType = "road"; g.chunkLeft = 1 + Math.floor(Math.random() * Math.min(4, 2 + r / 42)); }
        else { g.chunkType = "rail"; g.chunkLeft = 1; }
      }
    }
    g.chunkLeft -= 1;

    if (g.chunkType === "grass") {
      const trees = new Set<number>();
      if (r > 0) {
        const n = Math.floor(Math.random() * 4);
        while (trees.size < n) {
          const c = Math.floor(Math.random() * COLS);
          if (!(r <= 3 && c === 4)) trees.add(c);
        }
      }
      let coinCol = -1;
      if (r > 2 && Math.random() < 0.25) {
        const open = Array.from({ length: COLS }, (_, i) => i).filter((c) => !trees.has(c));
        if (open.length) coinCol = open[Math.floor(Math.random() * open.length)];
      }
      return { type: "grass", trees, coinCol };
    }
    if (g.chunkType === "road") {
      return {
        type: "road",
        cars: [],
        dir: Math.random() < 0.5 ? 1 : -1,
        speed: 1.2 + Math.random() * 1.65 + Math.min(1.4, r / 92),
        timer: Math.random() * 55,
        coinCol: Math.random() < 0.28 ? Math.floor(Math.random() * COLS) : -1,
      };
    }
    return { type: "rail", train: null, warn: 0, timer: 110 + Math.random() * 220 };
  };

  const ensureRows = () => {
    const g = gameRef.current;
    while (g.genRow < g.camera + 16) {
      g.world[g.genRow] = makeRow(g.genRow);
      g.genRow += 1;
    }
  };

  const start = () => {
    const g = gameRef.current;
    g.world = {};
    g.chunkLeft = 0;
    g.genRow = 0;
    g.pc = 4;
    g.pr = 0;
    g.hop = 0;
    g.camera = -6;
    g.moved = false;
    g.autoSpeed = 0.006;
    g.score = 0;
    g.coins = 0;
    g.t = 0;
    ensureRows();
    g.phase = "play";
    syncHud(false);
    canvasRef.current?.focus();
  };

  const tryHop = (dc: number, dr: number) => {
    const g = gameRef.current;
    if (g.phase !== "play" || g.hop > 0.35) return;
    const nc = g.pc + dc;
    const nr = g.pr + dr;
    if (nc < 0 || nc >= COLS || nr < 0 || nr < Math.floor(g.camera) + 1) return;
    ensureRows();
    const row = g.world[nr];
    if (row.type === "grass" && row.trees.has(nc)) return;
    g.pc = nc;
    g.pr = nr;
    g.hop = 1;
    g.moved = true;
    synthRef.current?.tone(470 + Math.random() * 90, 0.05, { type: "triangle", volume: 0.04, slideTo: 650 });
    if ("coinCol" in row && row.coinCol === nc) {
      row.coinCol = -1;
      g.coins += 1;
      g.score += 3;
      synthRef.current?.chord([784, 1047], 0.045, "triangle", 0.04);
    }
    if (g.pr > g.score - g.coins * 3) {
      g.score = g.pr + g.coins * 3;
    }
    syncHud();
  };

  useEffect(() => {
    ensureRows();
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
    const onDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k) || (k.length === 1 && "wasd".includes(k))) {
        e.preventDefault();
      }
      if (gameRef.current.phase !== "play") {
        if (k === "arrowup" || k === "w" || e.key === " " || e.key === "Enter") {
          e.preventDefault();
          start();
        }
        return;
      }
      if (k === "arrowup" || k === "w") tryHop(0, 1);
      else if (k === "arrowdown" || k === "s") tryHop(0, -1);
      else if (k === "arrowleft" || k === "a") tryHop(-1, 0);
      else if (k === "arrowright" || k === "d") tryHop(1, 0);
    };
    window.addEventListener("keydown", onDown);
    return () => window.removeEventListener("keydown", onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = setupHiDpiCanvas(canvas, W, H);
    if (!ctx) return;
    const reduced = prefersReducedMotion();

    const die = (kind: DeathKind) => {
      const g = gameRef.current;
      g.phase = "over";
      g.deathKind = kind;
      const isNew = g.score > g.best;
      if (isNew) {
        g.best = g.score;
        saveBestScore(BEST_KEY, g.best);
      }
      synthRef.current?.tone(160, 0.36, { type: "sawtooth", volume: 0.065, slideTo: 65 });
      syncHud(isNew);
    };

    const rowY = (r: number) => H - 80 - (r - gameRef.current.camera) * CELL;

    const draw = () => {
      const g = gameRef.current;
      ctx.fillStyle = "#18241d";
      ctx.fillRect(0, 0, W, H);

      const lo = Math.floor(g.camera) - 1;
      const hi = Math.floor(g.camera) + 15;
      for (let r = lo; r <= hi; r++) {
        const row = g.world[r];
        if (!row) continue;
        const y = rowY(r);
        if (row.type === "grass") {
          ctx.fillStyle = r % 2 ? "#1e3226" : "#192b21";
          ctx.fillRect(0, y - CELL / 2, W, CELL);
          // subtle sidewalk flecks
          ctx.fillStyle = "rgba(215, 246, 143, 0.06)";
          for (let c = 0; c < COLS; c += 2) ctx.fillRect(colX(c) - 10, y - 2, 20, 4);

          if (row.coinCol >= 0) {
            const cx = colX(row.coinCol);
            const bob = reduced ? 0 : Math.sin(g.t * 0.1 + r) * 2.5;
            ctx.fillStyle = "rgba(252, 211, 77, 0.25)";
            ctx.beginPath(); ctx.arc(cx, y + bob, 11, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#fcd34d";
            ctx.beginPath(); ctx.arc(cx, y + bob, 6.5, 0, Math.PI * 2); ctx.fill();
          }

          row.trees.forEach((c) => {
            const x = colX(c);
            ctx.fillStyle = "rgba(0,0,0,0.28)";
            ctx.beginPath(); ctx.ellipse(x + 2, y + 9, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#5d432e";
            ctx.fillRect(x - 4, y - 2, 8, 12);
            ctx.fillStyle = "#2d6a44";
            ctx.beginPath(); ctx.arc(x, y - 10, 15, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#489660";
            ctx.beginPath(); ctx.arc(x - 5, y - 13, 8, 0, Math.PI * 2); ctx.fill();
          });
        } else if (row.type === "road") {
          ctx.fillStyle = "#222634";
          ctx.fillRect(0, y - CELL / 2, W, CELL);
          ctx.fillStyle = "rgba(226, 232, 240, 0.3)";
          for (let x = 8; x < W; x += 42) ctx.fillRect(x, y - 1.5, 22, 3);
          if (row.coinCol >= 0) {
            const cx = colX(row.coinCol);
            ctx.fillStyle = "#fcd34d";
            ctx.beginPath(); ctx.arc(cx, y, 6, 0, Math.PI * 2); ctx.fill();
          }
          for (const car of row.cars) {
            ctx.fillStyle = "rgba(0,0,0,0.34)";
            ctx.beginPath(); ctx.roundRect(car.x - CAR_W / 2 + 1, y - CAR_H / 2 + 3, CAR_W, CAR_H, 8); ctx.fill();
            ctx.fillStyle = car.color;
            ctx.beginPath(); ctx.roundRect(car.x - CAR_W / 2, y - CAR_H / 2, CAR_W, CAR_H, 8); ctx.fill();
            ctx.fillStyle = "#111521";
            ctx.beginPath();
            ctx.roundRect(car.x - CAR_W / 2 + (row.dir > 0 ? 12 : 16), y - CAR_H / 2 + 5, 34, CAR_H - 10, 5);
            ctx.fill();
            const front = row.dir > 0 ? car.x + CAR_W / 2 - 3 : car.x - CAR_W / 2;
            ctx.fillStyle = "#fef9c3";
            ctx.fillRect(front, y - CAR_H / 2 + 4, 3, 5);
            ctx.fillRect(front, y + CAR_H / 2 - 9, 3, 5);
          }
        } else {
          ctx.fillStyle = "#2b2835";
          ctx.fillRect(0, y - CELL / 2, W, CELL);
          ctx.fillStyle = "#484255";
          for (let x = 6; x < W; x += 26) ctx.fillRect(x, y - CELL / 2 + 5, 12, CELL - 10);
          ctx.fillStyle = "#7c748c";
          ctx.fillRect(0, y - 8, W, 4);
          ctx.fillRect(0, y + 4, W, 4);

          const warnOn = row.train === null && row.warn > 0 && Math.floor(row.warn / 7) % 2 === 0;
          ctx.fillStyle = warnOn ? "#fb7185" : "#4b4559";
          ctx.beginPath(); ctx.arc(16, y - CELL / 2 + 10, 6.5, 0, Math.PI * 2); ctx.fill();
          if (warnOn) {
            ctx.fillStyle = "rgba(251, 113, 133, 0.35)";
            ctx.beginPath(); ctx.arc(16, y - CELL / 2 + 10, 12, 0, Math.PI * 2); ctx.fill();
          }

          if (row.train !== null) {
            ctx.fillStyle = "#64748b";
            ctx.beginPath(); ctx.roundRect(row.train - 210, y - 16, 420, 32, 9); ctx.fill();
            ctx.fillStyle = "#d7f68f";
            ctx.fillRect(row.train - 210, y + 10, 420, 3);
            ctx.fillStyle = "#fef08a";
            for (let i = 0; i < 6; i++) ctx.fillRect(row.train - 190 + i * 68, y - 8, 26, 13);
          }
        }
      }

      // Play Zone courier duck
      const x = colX(g.pc);
      const jump = reduced ? 0 : Math.sin(g.hop * Math.PI);
      const y = rowY(g.pr) - 6 - jump * 12;
      const squash = 1 + jump * 0.16;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1 / squash, squash);
      ctx.fillStyle = "rgba(0,0,0,0.28)";
      ctx.beginPath(); ctx.ellipse(0, 15 + jump * 9, 12, 4, 0, 0, Math.PI * 2); ctx.fill();
      // mini courier backpack
      ctx.fillStyle = "#d7f68f";
      ctx.beginPath(); ctx.roundRect(-13, -3, 7, 11, 3); ctx.fill();
      // body
      ctx.fillStyle = "#f8faf5";
      ctx.beginPath(); ctx.ellipse(0, 0, 11.5, 13, 0, 0, Math.PI * 2); ctx.fill();
      // tuft
      ctx.fillStyle = "#fb7185";
      ctx.beginPath(); ctx.arc(-2, -13, 3, 0, Math.PI * 2); ctx.arc(2.5, -14, 3, 0, Math.PI * 2); ctx.fill();
      // beak & eyes
      ctx.fillStyle = "#fb923c";
      ctx.beginPath(); ctx.moveTo(-3.5, -5.5); ctx.lineTo(0, 0); ctx.lineTo(3.5, -5.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#141824";
      ctx.beginPath(); ctx.arc(-4.8, -7, 1.8, 0, Math.PI * 2); ctx.arc(4.8, -7, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };

    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - prev) / 16.667, 3);
      prev = now;
      const g = gameRef.current;

      if (!document.hidden && g.phase === "play") {
        g.t += dt;
        g.hop = Math.max(0, g.hop - 0.14 * dt);
        if (g.moved) {
          g.autoSpeed = Math.min(0.02, g.autoSpeed + 0.000012 * dt);
          g.camera += g.autoSpeed * dt;
        }
        g.camera = Math.max(g.camera, g.pr - 8);
        ensureRows();
        if (g.pr < g.camera - 0.2) die("behind");

        for (let r = Math.floor(g.camera) - 1; r < g.camera + 16; r++) {
          const row = g.world[r];
          if (!row) continue;
          if (row.type === "road") {
            row.timer -= dt;
            if (row.timer <= 0) {
              row.cars.push({
                x: row.dir > 0 ? -CAR_W : W + CAR_W,
                color: CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)],
              });
              row.timer = (110 + Math.random() * 105) / row.speed;
            }
            row.cars.forEach((c) => { c.x += row.dir * row.speed * dt; });
            row.cars = row.cars.filter((c) => c.x > -CAR_W * 2 && c.x < W + CAR_W * 2);
            if (r === g.pr && g.phase === "play") {
              for (const c of row.cars) {
                if (Math.abs(c.x - colX(g.pc)) < (CAR_W + CELL * 0.56) / 2) {
                  die("car");
                  break;
                }
              }
            }
          } else if (row.type === "rail") {
            if (row.train === null) {
              row.timer -= dt;
              if (row.timer <= 0) {
                row.warn += dt;
                if (row.warn > 55) {
                  row.train = -260;
                  row.warn = 0;
                  synthRef.current?.tone(240, 0.22, { type: "sawtooth", volume: 0.04, slideTo: 185 });
                }
              }
            } else {
              row.train += 20 * dt;
              if (row.train > W + 620) {
                row.train = null;
                row.timer = 240 + Math.random() * 280;
              } else if (r === g.pr && g.phase === "play" && row.train > -220 && row.train < W + 40) {
                die("train");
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
    <section className="station" aria-labelledby="hopper-title">
      <header className="station-heading">
        <div>
          <h1 id="hopper-title">Metro Hop</h1>
          <p>Dodge rush-hour traffic and metro trains while grabbing bonus coins.</p>
        </div>
        <div className="station-actions arcade-actions">
          <button type="button" className="arcade-button" onClick={start}>
            <RotateCcw size={15} aria-hidden="true" /> Reset
          </button>
        </div>
      </header>

      <div className="arcade-cabinet">
        <dl className="arcade-hud">
          <div><dt>Score</dt><dd>{hud.score}</dd></div>
          <div><dt>Coins</dt><dd className="is-cyan">{hud.coins}</dd></div>
          <div><dt>Best</dt><dd className="is-gold">{hud.best}</dd></div>
        </dl>

        <div className="arcade-stage">
          <canvas
            ref={canvasRef}
            className="arcade-canvas"
            style={{ width: `min(100cqw, calc(100cqh * ${W / H}))`, height: `min(100cqh, calc(100cqw * ${H / W}))`, cursor: "pointer" }}
            tabIndex={0}
            aria-label="Metro Hop crossing board"
            onPointerDown={(e) => {
              if (gameRef.current.phase !== "play") { start(); return; }
              touchRef.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={(e) => {
              const s = touchRef.current;
              touchRef.current = null;
              if (!s || gameRef.current.phase !== "play") return;
              const dx = e.clientX - s.x;
              const dy = e.clientY - s.y;
              if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) { tryHop(0, 1); return; }
              if (Math.abs(dx) > Math.abs(dy)) tryHop(dx > 0 ? 1 : -1, 0);
              else tryHop(0, dy < 0 ? 1 : -1);
            }}
          />

          {(hud.phase === "menu" || hud.phase === "over") && (
            <div className="arcade-overlay">
              <h2>
                {hud.phase === "menu" && "Metro Hop"}
                {hud.phase === "over" && (hud.deathKind === "car" ? "Bumper Checked" : hud.deathKind === "train" ? "Missed the Signal" : "Outrun by Camera")}
              </h2>
              <p>
                {hud.phase === "menu"
                  ? "Cross roads and flashing rail gates. Tap to hop forward, swipe to dodge. Coins add +3!"
                  : `Score ${hud.score} · ${hud.coins} coins · Best ${hud.best}`}
              </p>
              {hud.phase === "over" && hud.isNewBest && <span className="arcade-best-tag">New Best</span>}
              <button type="button" className="arcade-button primary" onClick={start}>
                {hud.phase === "menu" ? "Start hopping" : "Hop again"}
              </button>
            </div>
          )}
        </div>

        <footer className="arcade-footer">
          <p className="arcade-help arcade-kb-hint">Arrows / WASD to hop · Watch red signals for incoming trains</p>
          <div className="arcade-dpad arcade-touch-only" aria-label="Hop controls">
            <button type="button" className="arcade-pad-btn up" aria-label="Hop forward" onPointerDown={(e) => { e.preventDefault(); tryHop(0, 1); }}><ArrowUp size={18} /></button>
            <button type="button" className="arcade-pad-btn left" aria-label="Hop left" onPointerDown={(e) => { e.preventDefault(); tryHop(-1, 0); }}><ArrowLeft size={18} /></button>
            <button type="button" className="arcade-pad-btn down" aria-label="Hop back" onPointerDown={(e) => { e.preventDefault(); tryHop(0, -1); }}><ArrowDown size={18} /></button>
            <button type="button" className="arcade-pad-btn right" aria-label="Hop right" onPointerDown={(e) => { e.preventDefault(); tryHop(1, 0); }}><ArrowRight size={18} /></button>
          </div>
        </footer>
      </div>
    </section>
  );
}
