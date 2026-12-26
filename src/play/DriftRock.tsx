import { useEffect, useRef, useState } from "react";
import { Crosshair, Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { ArcadeSynth, loadBestScore, prefersReducedMotion, saveBestScore, setupHiDpiCanvas } from "./shared/arcade";
import { usePlayZoneMute } from "./shared/mute";
import "./shared/arcade.css";

const W = 620;
const H = 460;
const BEST_KEY = "pz-best-asteroids";
const SIZE_R: Record<number, number> = { 3: 42, 2: 25, 1: 13 };
const SIZE_PTS: Record<number, number> = { 3: 20, 2: 50, 1: 100 };

type Phase = "menu" | "play" | "pause" | "over";
type Rock = { x: number; y: number; size: 1 | 2 | 3; verts: number[]; dx: number; dy: number; rot: number; rotV: number };
type Bullet = { x: number; y: number; dx: number; dy: number; life: number };
type Particle = { x: number; y: number; dx: number; dy: number; life: number; color: string };
type Crystal = { x: number; y: number; dx: number; dy: number; life: number; rot: number } | null;

function wrap(e: { x: number; y: number }, margin: number) {
  if (e.x < -margin) e.x = W + margin;
  if (e.x > W + margin) e.x = -margin;
  if (e.y < -margin) e.y = H + margin;
  if (e.y > H + margin) e.y = -margin;
}

function makeRock(size: 1 | 2 | 3, x: number, y: number): Rock {
  const speed = (0.58 + Math.random() * 0.78) * (4 - size) * 0.68 + 0.3;
  const a = Math.random() * Math.PI * 2;
  const n = 9 + Math.floor(Math.random() * 4);
  return {
    x, y, size,
    verts: Array.from({ length: n }, () => 0.74 + Math.random() * 0.38),
    dx: Math.cos(a) * speed, dy: Math.sin(a) * speed,
    rot: Math.random() * 7, rotV: (Math.random() - 0.5) * 0.028,
  };
}

export function DriftRock() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const synthRef = useRef<ArcadeSynth | null>(null);
  const keysRef = useRef({ left: false, right: false, thrust: false, fire: false });
  const starsRef = useRef(
    Array.from({ length: 72 }, () => ({
      x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.4 + 0.4, tw: Math.random() * 6.28,
    })),
  );
  const { muted } = usePlayZoneMute();

  const gameRef = useRef({
    phase: "menu" as Phase,
    ship: { x: W / 2, y: H / 2, a: -Math.PI / 2, vx: 0, vy: 0 },
    rocks: [] as Rock[],
    bullets: [] as Bullet[],
    particles: [] as Particle[],
    crystal: null as Crystal,
    crystalTimer: 480,
    score: 0,
    best: loadBestScore(BEST_KEY),
    lives: 3,
    wave: 1,
    invincible: 130,
    cooldown: 0,
    shake: 0,
    t: 0,
  });

  const [hud, setHud] = useState(() => ({
    phase: "menu" as Phase,
    score: 0,
    best: gameRef.current.best,
    lives: 3,
    wave: 1,
    isNewBest: false,
  }));

  const syncHud = (isNewBest = false) => {
    const g = gameRef.current;
    setHud({ phase: g.phase, score: g.score, best: g.best, lives: g.lives, wave: g.wave, isNewBest });
  };

  const spawnWave = () => {
    const g = gameRef.current;
    g.rocks = [];
    const count = 3 + g.wave;
    for (let i = 0; i < count; i++) {
      let x = 0;
      let y = 0;
      do {
        x = Math.random() * W;
        y = Math.random() * H;
      } while (Math.hypot(x - g.ship.x, y - g.ship.y) < 150);
      g.rocks.push(makeRock(3, x, y));
    }
  };

  const newGame = () => {
    const g = gameRef.current;
    g.ship = { x: W / 2, y: H / 2, a: -Math.PI / 2, vx: 0, vy: 0 };
    g.bullets = [];
    g.particles = [];
    g.crystal = null;
    g.crystalTimer = 460;
    g.score = 0;
    g.lives = 3;
    g.wave = 1;
    g.invincible = 140;
    g.cooldown = 0;
    g.shake = 0;
    spawnWave();
    syncHud(false);
  };

  const begin = () => {
    const g = gameRef.current;
    if (g.phase === "menu" || g.phase === "over") newGame();
    g.phase = "play";
    syncHud();
    canvasRef.current?.focus();
  };

  const togglePause = () => {
    const g = gameRef.current;
    if (g.phase === "play") { g.phase = "pause"; syncHud(); }
    else if (g.phase === "pause") { g.phase = "play"; syncHud(); }
  };

  useEffect(() => {
    newGame();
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
      if (e.key === "ArrowLeft" || k === "a") { e.preventDefault(); keysRef.current.left = true; }
      else if (e.key === "ArrowRight" || k === "d") { e.preventDefault(); keysRef.current.right = true; }
      else if (e.key === "ArrowUp" || k === "w") { e.preventDefault(); keysRef.current.thrust = true; }
      else if (e.key === " ") {
        e.preventDefault();
        if (gameRef.current.phase === "play") keysRef.current.fire = true;
        else begin();
      } else if (k === "p") togglePause();
    };
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.key === "ArrowLeft" || k === "a") keysRef.current.left = false;
      else if (e.key === "ArrowRight" || k === "d") keysRef.current.right = false;
      else if (e.key === "ArrowUp" || k === "w") keysRef.current.thrust = false;
      else if (e.key === " ") keysRef.current.fire = false;
    };
    const onVis = () => {
      if (document.hidden && gameRef.current.phase === "play") {
        gameRef.current.phase = "pause";
        syncHud();
      }
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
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

    const addScore = (pts: number) => {
      const g = gameRef.current;
      g.score += pts;
      if (g.score > g.best) {
        g.best = g.score;
        saveBestScore(BEST_KEY, g.best);
      }
      syncHud();
    };

    const explode = (x: number, y: number, n: number, color: string) => {
      const g = gameRef.current;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = Math.random() * 3.1 + 0.6;
        g.particles.push({ x, y, dx: Math.cos(a) * s, dy: Math.sin(a) * s, life: 26 + Math.random() * 18, color });
      }
    };

    const draw = () => {
      const g = gameRef.current;
      ctx.save();
      if (g.shake > 0.2 && !reduced) {
        ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
      }

      ctx.fillStyle = "#080b14";
      ctx.fillRect(0, 0, W, H);

      // faint radar grid
      ctx.strokeStyle = "rgba(131, 223, 255, 0.045)";
      ctx.lineWidth = 1;
      for (let x = 62; x < W; x += 62) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 46; y < H; y += 46) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      // stars
      for (const s of starsRef.current) {
        ctx.globalAlpha = 0.35 + (reduced ? 0.2 : Math.sin(g.t / 40 + s.tw) * 0.28);
        ctx.fillStyle = "#dbeafe";
        ctx.fillRect(s.x, s.y, s.r * 1.8, s.r * 1.8);
      }
      ctx.globalAlpha = 1;

      // asteroids
      for (const r of g.rocks) {
        const R = SIZE_R[r.size];
        ctx.beginPath();
        r.verts.forEach((v, i) => {
          const a = r.rot + (i / r.verts.length) * Math.PI * 2;
          const px = r.x + Math.cos(a) * R * v;
          const py = r.y + Math.sin(a) * R * v;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
        ctx.fillStyle = "rgba(44, 52, 78, 0.42)";
        ctx.fill();
        ctx.strokeStyle = r.size === 3 ? "#8c96b8" : r.size === 2 ? "#a5b4fc" : "#7dd3fc";
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      // bonus salvage crystal
      if (g.crystal) {
        ctx.save();
        ctx.translate(g.crystal.x, g.crystal.y);
        ctx.rotate(g.crystal.rot);
        ctx.fillStyle = "#fcd34d";
        ctx.strokeStyle = "#fff7ed";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(0, -11); ctx.lineTo(9, 0); ctx.lineTo(0, 11); ctx.lineTo(-9, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // bullets
      ctx.fillStyle = "#d7f68f";
      for (const b of g.bullets) {
        ctx.beginPath();
        ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // particles
      for (const p of g.particles) {
        ctx.globalAlpha = Math.min(1, p.life / 20);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 1.5, p.y - 1.5, 3, 3);
      }
      ctx.globalAlpha = 1;

      // ship
      if (g.lives > 0 && (g.invincible <= 0 || Math.floor(g.t / 7) % 2 === 0)) {
        ctx.save();
        ctx.translate(g.ship.x, g.ship.y);
        if (g.invincible > 0) {
          ctx.strokeStyle = "rgba(125, 211, 252, 0.45)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(0, 0, 19, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.rotate(g.ship.a);
        const grad = ctx.createLinearGradient(-10, 0, 15, 0);
        grad.addColorStop(0, "#83dfff");
        grad.addColorStop(1, "#d7f68f");
        ctx.fillStyle = "rgba(131, 223, 255, 0.14)";
        ctx.strokeStyle = grad;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(15, 0); ctx.lineTo(-10, 9); ctx.lineTo(-5, 0); ctx.lineTo(-10, -9);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (keysRef.current.thrust && Math.floor(g.t / 3) % 2 === 0) {
          ctx.strokeStyle = "#fcd34d";
          ctx.beginPath();
          ctx.moveTo(-7, 4.5); ctx.lineTo(-18, 0); ctx.lineTo(-7, -4.5);
          ctx.stroke();
        }
        ctx.restore();
      }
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
        g.shake *= 0.88;
        if (g.cooldown > 0) g.cooldown -= dt;
        if (g.invincible > 0) g.invincible -= dt;

        const keys = keysRef.current;
        if (keys.left) g.ship.a -= 0.075 * dt;
        if (keys.right) g.ship.a += 0.075 * dt;
        if (keys.thrust) {
          g.ship.vx += Math.cos(g.ship.a) * 0.135 * dt;
          g.ship.vy += Math.sin(g.ship.a) * 0.135 * dt;
          const sp = Math.hypot(g.ship.vx, g.ship.vy);
          if (sp > 7) { g.ship.vx *= 7 / sp; g.ship.vy *= 7 / sp; }
        }
        if (keys.fire && g.cooldown <= 0 && g.bullets.length < 5) {
          g.bullets.push({
            x: g.ship.x + Math.cos(g.ship.a) * 15,
            y: g.ship.y + Math.sin(g.ship.a) * 15,
            dx: Math.cos(g.ship.a) * 8.6 + g.ship.vx * 0.35,
            dy: Math.sin(g.ship.a) * 8.6 + g.ship.vy * 0.35,
            life: 52,
          });
          g.cooldown = 11;
          synthRef.current?.tone(700, 0.05, { type: "triangle", volume: 0.04, slideTo: 290 });
        }

        const drag = Math.pow(0.996, dt);
        g.ship.vx *= drag;
        g.ship.vy *= drag;
        g.ship.x += g.ship.vx * dt;
        g.ship.y += g.ship.vy * dt;
        wrap(g.ship, 14);

        g.bullets.forEach((b) => { b.x += b.dx * dt; b.y += b.dy * dt; b.life -= dt; wrap(b, 4); });
        g.bullets = g.bullets.filter((b) => b.life > 0);
        g.rocks.forEach((r) => { r.x += r.dx * dt; r.y += r.dy * dt; r.rot += r.rotV * dt; wrap(r, SIZE_R[r.size]); });

        // crystal salvage spawn
        if (!g.crystal) {
          g.crystalTimer -= dt;
          if (g.crystalTimer <= 0) {
            const fromLeft = Math.random() < 0.5;
            g.crystal = {
              x: fromLeft ? -16 : W + 16,
              y: 70 + Math.random() * (H - 140),
              dx: (fromLeft ? 1 : -1) * 1.45,
              dy: (Math.random() - 0.5) * 0.6,
              life: 500,
              rot: 0,
            };
          }
        } else {
          g.crystal.x += g.crystal.dx * dt;
          g.crystal.y += g.crystal.dy * dt;
          g.crystal.rot += dt * 0.05;
          g.crystal.life -= dt;
          if (Math.hypot(g.ship.x - g.crystal.x, g.ship.y - g.crystal.y) < 22) {
            addScore(150);
            explode(g.crystal.x, g.crystal.y, 16, "#fcd34d");
            synthRef.current?.chord([784, 1047], 0.05);
            g.crystal = null;
            g.crystalTimer = 580;
          } else if (g.crystal.life <= 0) {
            g.crystal = null;
            g.crystalTimer = 460;
          }
        }

        // bullets vs rocks
        for (let i = g.rocks.length - 1; i >= 0; i--) {
          const r = g.rocks[i];
          const R = SIZE_R[r.size];
          let hit = false;
          for (let j = g.bullets.length - 1; j >= 0; j--) {
            const b = g.bullets[j];
            if ((b.x - r.x) ** 2 + (b.y - r.y) ** 2 < R * R) {
              g.bullets.splice(j, 1);
              hit = true;
              break;
            }
          }
          if (hit) {
            addScore(SIZE_PTS[r.size]);
            explode(r.x, r.y, 8 + r.size * 3, r.size === 1 ? "#7dd3fc" : "#a5b4fc");
            g.shake = Math.max(g.shake, r.size * 1.8);
            synthRef.current?.tone(130 + r.size * 50, 0.12, { type: "sawtooth", volume: 0.045, slideTo: 65 });
            if (r.size > 1) {
              g.rocks.push(makeRock((r.size - 1) as 1 | 2, r.x, r.y));
              g.rocks.push(makeRock((r.size - 1) as 1 | 2, r.x, r.y));
            }
            g.rocks.splice(i, 1);
            if (!g.rocks.length) {
              g.wave += 1;
              addScore(100);
              g.invincible = Math.max(g.invincible, 95);
              spawnWave();
              synthRef.current?.chord([587, 880, 1175], 0.07);
            }
          }
        }

        // ship vs rocks
        if (g.invincible <= 0) {
          for (const r of g.rocks) {
            const R = SIZE_R[r.size];
            if ((g.ship.x - r.x) ** 2 + (g.ship.y - r.y) ** 2 < (R + 8) ** 2) {
              g.lives -= 1;
              explode(g.ship.x, g.ship.y, 24, "#83dfff");
              g.shake = 10;
              synthRef.current?.tone(120, 0.45, { type: "sawtooth", volume: 0.07, slideTo: 50 });
              if (g.lives <= 0) {
                g.phase = "over";
                syncHud(g.score > 0 && g.score >= g.best);
              } else {
                g.ship = { x: W / 2, y: H / 2, a: -Math.PI / 2, vx: 0, vy: 0 };
                g.invincible = 160;
                syncHud();
              }
              break;
            }
          }
        }

        g.particles.forEach((p) => { p.x += p.dx * dt; p.y += p.dy * dt; p.life -= dt; });
        g.particles = g.particles.filter((p) => p.life > 0);
      }
      draw();
      raf = requestAnimationFrame(tick);
    };

    draw();
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const hold = (key: keyof typeof keysRef.current) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); keysRef.current[key] = true; },
    onPointerUp: () => { keysRef.current[key] = false; },
    onPointerLeave: () => { keysRef.current[key] = false; },
    onPointerCancel: () => { keysRef.current[key] = false; },
  });

  return (
    <section className="station" aria-labelledby="asteroids-title">
      <header className="station-heading">
        <div>
          <h1 id="asteroids-title">Drift Rock</h1>
          <p>Split drifting asteroid fields and scoop gold salvage crystals (+150).</p>
        </div>
        <div className="station-actions arcade-actions">
          {(hud.phase === "play" || hud.phase === "pause") && (
            <button type="button" className="arcade-button" onClick={togglePause}>
              {hud.phase === "pause" ? <Play size={15} /> : <Pause size={15} />} {hud.phase === "pause" ? "Resume" : "Pause"}
            </button>
          )}
          <button type="button" className="arcade-button" onClick={() => { newGame(); gameRef.current.phase = "play"; syncHud(); }}>
            <RotateCcw size={15} aria-hidden="true" /> Reset
          </button>
        </div>
      </header>

      <div className="arcade-cabinet">
        <dl className="arcade-hud">
          <div><dt>Score</dt><dd>{hud.score}</dd></div>
          <div><dt>Best</dt><dd className="is-gold">{hud.best}</dd></div>
          <div><dt>Wave</dt><dd className="is-cyan">{hud.wave}</dd></div>
          <div><dt>Lives</dt><dd className="is-life">{hud.lives}</dd></div>
        </dl>

        <div className="arcade-stage">
          <canvas
            ref={canvasRef}
            className="arcade-canvas"
            style={{ width: `min(100cqw, calc(100cqh * ${W / H}))`, height: `min(100cqh, calc(100cqw * ${H / W}))` }}
            tabIndex={0}
            aria-label="Drift Rock space arena"
          />

          {(hud.phase === "menu" || hud.phase === "pause" || hud.phase === "over") && (
            <div className="arcade-overlay">
              <h2>
                {hud.phase === "menu" && "Drift Rock"}
                {hud.phase === "pause" && "Paused"}
                {hud.phase === "over" && "Hull Breached"}
              </h2>
              <p>
                {hud.phase === "menu" && "Large 20 · Medium 50 · Small 100 · Gold crystal 150. Zero brakes in orbit!"}
                {hud.phase === "pause" && "Press Resume or P to re-engage thrusters."}
                {hud.phase === "over" && `Score ${hud.score} · Wave ${hud.wave} · Best ${hud.best}`}
              </p>
              {hud.phase === "over" && hud.isNewBest && <span className="arcade-best-tag">New Best</span>}
              <button type="button" className="arcade-button primary" onClick={begin}>
                {hud.phase === "menu" ? "Launch ship" : hud.phase === "pause" ? "Resume" : "Play again"}
              </button>
            </div>
          )}
        </div>

        <footer className="arcade-footer">
          <p className="arcade-help arcade-kb-hint">← → rotate · ↑ thrust · Space fire · P pause</p>
          <div className="arcade-touch-pad arcade-touch-only" aria-label="Ship controls">
            <button type="button" className="arcade-pad-btn" aria-label="Rotate left" {...hold("left")}><RotateCcw size={18} /></button>
            <button type="button" className="arcade-pad-btn" aria-label="Rotate right" {...hold("right")}><RotateCw size={18} /></button>
            <button type="button" className="arcade-pad-btn" aria-label="Thrust" {...hold("thrust")}>Boost</button>
            <button type="button" className="arcade-pad-btn is-fire" aria-label="Fire" {...hold("fire")}><Crosshair size={18} /></button>
          </div>
        </footer>
      </div>
    </section>
  );
}
