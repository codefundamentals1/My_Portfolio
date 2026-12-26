import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Crosshair, Pause, Play, RotateCcw } from "lucide-react";
import { ArcadeSynth, loadBestScore, prefersReducedMotion, saveBestScore, setupHiDpiCanvas } from "./shared/arcade";
import { usePlayZoneMute } from "./shared/mute";
import "./shared/arcade.css";

const W = 600;
const H = 440;
const ALIEN_W = 34;
const ALIEN_H = 24;
const BEST_KEY = "pz-best-invaders";

type Phase = "menu" | "play" | "pause" | "over";
type Alien = { x: number; y: number; tier: 0 | 1 | 2; pts: number };
type Shield = { x: number; y: number; hp: number };
type Particle = { x: number; y: number; dx: number; dy: number; life: number; color: string };
type Ufo = { x: number; dx: number; pts: number } | null;

const ROW_CONFIG: { tier: 0 | 1 | 2; pts: number }[] = [
  { tier: 0, pts: 30 },
  { tier: 1, pts: 20 },
  { tier: 1, pts: 20 },
  { tier: 2, pts: 10 },
];
const TIER_COLORS = ["#fb7185", "#c084fc", "#d7f68f"];

export function StarDefense() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const synthRef = useRef<ArcadeSynth | null>(null);
  const inputRef = useRef({ left: false, right: false, fire: false });
  const starsRef = useRef(
    Array.from({ length: 64 }, () => ({
      x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.3 + 0.3, tw: Math.random() * 6.28,
    })),
  );
  const { muted } = usePlayZoneMute();

  const gameRef = useRef({
    phase: "menu" as Phase,
    playerX: W / 2 - 20,
    playerW: 40,
    playerH: 18,
    bullets: [] as { x: number; y: number }[],
    alienBullets: [] as { x: number; y: number }[],
    aliens: [] as Alien[],
    shields: [] as Shield[],
    particles: [] as Particle[],
    ufo: null as Ufo,
    ufoTimer: 480,
    dir: 1,
    speed: 0.6,
    cooldown: 0,
    invincible: 0,
    score: 0,
    best: loadBestScore(BEST_KEY),
    lives: 3,
    wave: 1,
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
    g.aliens = [];
    const cols = 8;
    const startX = (W - cols * (ALIEN_W + 18)) / 2 + 9;
    ROW_CONFIG.forEach((row, r) => {
      for (let c = 0; c < cols; c++) {
        g.aliens.push({ x: startX + c * (ALIEN_W + 18), y: 64 + r * (ALIEN_H + 16), tier: row.tier, pts: row.pts });
      }
    });
    g.dir = 1;
    g.speed = 0.56 + g.wave * 0.17;
  };

  const spawnShields = () => {
    gameRef.current.shields = [105, 225, 345, 465].map((x) => ({ x, y: H - 84, hp: 5 }));
  };

  const newGame = () => {
    const g = gameRef.current;
    g.playerX = W / 2 - 20;
    g.bullets = [];
    g.alienBullets = [];
    g.particles = [];
    g.ufo = null;
    g.ufoTimer = 460;
    g.score = 0;
    g.lives = 3;
    g.wave = 1;
    g.cooldown = 0;
    g.invincible = 0;
    spawnShields();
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
      if (e.key === "ArrowLeft" || k === "a") inputRef.current.left = true;
      else if (e.key === "ArrowRight" || k === "d") inputRef.current.right = true;
      else if (e.key === " ") {
        e.preventDefault();
        if (gameRef.current.phase === "play") inputRef.current.fire = true;
        else begin();
      } else if (k === "p") togglePause();
    };
    const onUp = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (e.key === "ArrowLeft" || k === "a") inputRef.current.left = false;
      else if (e.key === "ArrowRight" || k === "d") inputRef.current.right = false;
      else if (e.key === " ") inputRef.current.fire = false;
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

    const explode = (x: number, y: number, color: string) => {
      const g = gameRef.current;
      for (let i = 0; i < 12; i++) {
        const a = Math.random() * Math.PI * 2;
        const s = Math.random() * 2.8 + 0.9;
        g.particles.push({ x, y, dx: Math.cos(a) * s, dy: Math.sin(a) * s, life: 22, color });
      }
    };

    const drawAlien = (a: Alien, frame: number) => {
      const color = TIER_COLORS[a.tier];
      ctx.fillStyle = color;
      const cx = a.x + ALIEN_W / 2;
      const cy = a.y + ALIEN_H / 2;

      if (a.tier === 0) {
        // saucer invader
        ctx.beginPath(); ctx.ellipse(cx, cy, 14, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#ffe4e6";
        ctx.beginPath(); ctx.ellipse(cx, cy - 4, 7, 4, 0, Math.PI, 0); ctx.fill();
        ctx.fillStyle = frame ? "#fef08a" : "#fda4af";
        ctx.fillRect(cx - 8, cy, 3, 3);
        ctx.fillRect(cx - 1.5, cy, 3, 3);
        ctx.fillRect(cx + 5, cy, 3, 3);
      } else if (a.tier === 1) {
        // horned crab drone
        ctx.beginPath(); ctx.roundRect(cx - 11, cy - 7, 22, 13, 5); ctx.fill();
        ctx.fillRect(cx - 13, cy - (frame ? 10 : 4), 4, 7);
        ctx.fillRect(cx + 9, cy - (frame ? 10 : 4), 4, 7);
        ctx.fillRect(cx - 9, cy + 5, 4, frame ? 6 : 3);
        ctx.fillRect(cx + 5, cy + 5, 4, frame ? 6 : 3);
        ctx.fillStyle = "#161124";
        ctx.fillRect(cx - 6, cy - 2, 3, 3);
        ctx.fillRect(cx + 3, cy - 2, 3, 3);
      } else {
        // lime squid scout
        ctx.beginPath(); ctx.roundRect(cx - 10, cy - 8, 20, 12, 6); ctx.fill();
        const spread = frame ? 2 : 0;
        ctx.fillRect(cx - 10 - spread, cy + 4, 4, 5);
        ctx.fillRect(cx - 2, cy + 4, 4, 6);
        ctx.fillRect(cx + 6 + spread, cy + 4, 4, 5);
        ctx.fillStyle = "#17200b";
        ctx.fillRect(cx - 5, cy - 3, 3, 3);
        ctx.fillRect(cx + 2, cy - 3, 3, 3);
      }
    };

    const draw = () => {
      const g = gameRef.current;
      const frame = Math.floor(g.t / 24) % 2;
      ctx.fillStyle = "#080b14";
      ctx.fillRect(0, 0, W, H);

      for (const s of starsRef.current) {
        ctx.globalAlpha = 0.35 + (reduced ? 0.2 : Math.sin(g.t / 28 + s.tw) * 0.28);
        ctx.fillStyle = "#e2e8f0";
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // bonus command UFO
      if (g.ufo) {
        ctx.fillStyle = "#fb7185";
        ctx.beginPath(); ctx.ellipse(g.ufo.x, 30, 20, 7, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#fcd34d";
        ctx.beginPath(); ctx.ellipse(g.ufo.x, 25, 10, 5, 0, Math.PI, 0); ctx.fill();
      }

      for (const a of g.aliens) drawAlien(a, frame);

      // energy bunker shields
      for (const sh of g.shields) {
        if (sh.hp <= 0) continue;
        ctx.fillStyle = sh.hp >= 4 ? "#38bdf8" : sh.hp >= 2 ? "#818cf8" : "#fb7185";
        ctx.globalAlpha = 0.4 + sh.hp * 0.12;
        ctx.beginPath(); ctx.roundRect(sh.x - 24, sh.y, 48, 12, 4); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = "#080b14";
        ctx.fillRect(sh.x - 8, sh.y + 8, 16, 4);
      }

      // player ship
      if (g.invincible <= 0 || Math.floor(g.t / 6) % 2 === 0) {
        const px = g.playerX;
        const py = H - 34;
        const grad = ctx.createLinearGradient(px, py, px + g.playerW, py);
        grad.addColorStop(0, "#38bdf8");
        grad.addColorStop(1, "#d7f68f");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(px + g.playerW / 2, py - 10);
        ctx.lineTo(px + g.playerW, py + g.playerH);
        ctx.lineTo(px + g.playerW - 10, py + g.playerH - 3);
        ctx.lineTo(px + 10, py + g.playerH - 3);
        ctx.lineTo(px, py + g.playerH);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#fcd34d";
        ctx.fillRect(px + g.playerW / 2 - 2, py + g.playerH - 1, 4, 4 + Math.random() * 4);
      }

      ctx.fillStyle = "#d7f68f";
      for (const b of g.bullets) ctx.fillRect(b.x - 1.5, b.y - 9, 3, 11);
      ctx.fillStyle = "#fb7185";
      for (const b of g.alienBullets) ctx.fillRect(b.x - 1.5, b.y, 3, 9);

      for (const p of g.particles) {
        ctx.globalAlpha = p.life / 22;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
      }
      ctx.globalAlpha = 1;
    };

    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - prev) / 16.667, 3);
      prev = now;
      const g = gameRef.current;

      if (!document.hidden && g.phase === "play") {
        g.t += dt;
        const inp = inputRef.current;
        if (inp.left) g.playerX -= 5.8 * dt;
        if (inp.right) g.playerX += 5.8 * dt;
        g.playerX = Math.max(8, Math.min(W - g.playerW - 8, g.playerX));

        if (g.cooldown > 0) g.cooldown -= dt;
        if (g.invincible > 0) g.invincible -= dt;
        if (inp.fire && g.cooldown <= 0 && g.bullets.length < 3) {
          g.bullets.push({ x: g.playerX + g.playerW / 2, y: H - 42 });
          g.cooldown = 15;
          synthRef.current?.tone(720, 0.055, { type: "triangle", volume: 0.04, slideTo: 320 });
        }

        g.bullets.forEach((b) => { b.y -= 9.2 * dt; });
        g.bullets = g.bullets.filter((b) => b.y > -12);
        g.alienBullets.forEach((b) => { b.y += (3.1 + g.wave * 0.24) * dt; });
        g.alienBullets = g.alienBullets.filter((b) => b.y < H + 12);

        // UFO spawn
        if (!g.ufo) {
          g.ufoTimer -= dt;
          if (g.ufoTimer <= 0) {
            const fromLeft = Math.random() < 0.5;
            g.ufo = { x: fromLeft ? -26 : W + 26, dx: (fromLeft ? 1 : -1) * 2.1, pts: 100 + Math.floor(Math.random() * 4) * 50 };
            g.ufoTimer = 640;
          }
        } else {
          g.ufo.x += g.ufo.dx * dt;
          if (g.ufo.x < -36 || g.ufo.x > W + 36) g.ufo = null;
        }

        // march fleet
        let edge = false;
        const speedBoost = 1 + (1 - g.aliens.length / 32) * 0.9;
        for (const a of g.aliens) {
          a.x += g.speed * speedBoost * g.dir * dt;
          if (a.x < 10 || a.x + ALIEN_W > W - 10) edge = true;
        }
        if (edge) {
          g.dir *= -1;
          for (const a of g.aliens) a.y += 14;
        }

        if (g.aliens.length && Math.random() < (0.009 + g.wave * 0.002) * dt) {
          const shooter = g.aliens[Math.floor(Math.random() * g.aliens.length)];
          g.alienBullets.push({ x: shooter.x + ALIEN_W / 2, y: shooter.y + ALIEN_H });
        }

        // bullets vs UFO, shields & aliens
        for (let i = g.bullets.length - 1; i >= 0; i--) {
          const b = g.bullets[i];
          if (g.ufo && Math.abs(b.x - g.ufo.x) < 22 && Math.abs(b.y - 30) < 12) {
            explode(g.ufo.x, 30, "#fcd34d");
            addScore(g.ufo.pts);
            synthRef.current?.chord([660, 880, 1175], 0.05);
            g.ufo = null;
            g.bullets.splice(i, 1);
            continue;
          }
          let hit = false;
          for (let j = g.aliens.length - 1; j >= 0; j--) {
            const a = g.aliens[j];
            if (b.x > a.x && b.x < a.x + ALIEN_W && b.y > a.y && b.y < a.y + ALIEN_H) {
              g.bullets.splice(i, 1);
              explode(a.x + ALIEN_W / 2, a.y + ALIEN_H / 2, TIER_COLORS[a.tier]);
              g.aliens.splice(j, 1);
              addScore(a.pts);
              synthRef.current?.tone(360 + Math.random() * 140, 0.07, { type: "triangle", volume: 0.04, slideTo: 540 });
              hit = true;
              break;
            }
          }
          if (hit) continue;
          for (const sh of g.shields) {
            if (sh.hp > 0 && b.x > sh.x - 24 && b.x < sh.x + 24 && b.y > sh.y && b.y < sh.y + 12) {
              sh.hp -= 1;
              g.bullets.splice(i, 1);
              break;
            }
          }
        }

        // enemy bullets vs shields & player
        const py = H - 34;
        for (let i = g.alienBullets.length - 1; i >= 0; i--) {
          const b = g.alienBullets[i];
          let blocked = false;
          for (const sh of g.shields) {
            if (sh.hp > 0 && b.x > sh.x - 24 && b.x < sh.x + 24 && b.y > sh.y && b.y < sh.y + 12) {
              sh.hp -= 1;
              g.alienBullets.splice(i, 1);
              blocked = true;
              break;
            }
          }
          if (blocked) continue;
          if (g.invincible <= 0 && b.x > g.playerX && b.x < g.playerX + g.playerW && b.y > py && b.y < py + g.playerH) {
            g.alienBullets.splice(i, 1);
            g.lives -= 1;
            g.invincible = 90;
            explode(g.playerX + g.playerW / 2, py + 8, "#fb7185");
            synthRef.current?.tone(145, 0.3, { type: "sawtooth", volume: 0.065, slideTo: 65 });
            if (g.lives <= 0) {
              g.phase = "over";
              syncHud(g.score > 0 && g.score >= g.best);
            } else {
              syncHud();
            }
          }
        }

        if (g.aliens.some((a) => a.y + ALIEN_H >= H - 90)) {
          g.phase = "over";
          syncHud(g.score > 0 && g.score >= g.best);
        }

        if (!g.aliens.length && g.phase === "play") {
          g.wave += 1;
          addScore(50);
          g.alienBullets = [];
          spawnShields();
          spawnWave();
          synthRef.current?.chord([587, 784, 1047], 0.075);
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

  const hold = (key: keyof typeof inputRef.current) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); inputRef.current[key] = true; },
    onPointerUp: () => { inputRef.current[key] = false; },
    onPointerLeave: () => { inputRef.current[key] = false; },
    onPointerCancel: () => { inputRef.current[key] = false; },
  });

  return (
    <section className="station" aria-labelledby="invaders-title">
      <header className="station-heading">
        <div>
          <h1 id="invaders-title">Star Defense</h1>
          <p>Defend the four energy bunkers and snipe the red command saucer.</p>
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
            aria-label="Star Defense battleground"
          />

          {(hud.phase === "menu" || hud.phase === "pause" || hud.phase === "over") && (
            <div className="arcade-overlay">
              <h2>
                {hud.phase === "menu" && "Star Defense"}
                {hud.phase === "pause" && "Paused"}
                {hud.phase === "over" && "Sector Lost"}
              </h2>
              <p>
                {hud.phase === "menu" && "Saucers 30 · Drones 20 · Scouts 10 · Command UFO 100–250."}
                {hud.phase === "pause" && "Press Resume or P to return to the fleet."}
                {hud.phase === "over" && `Score ${hud.score} · Wave ${hud.wave} · Best ${hud.best}`}
              </p>
              {hud.phase === "over" && hud.isNewBest && <span className="arcade-best-tag">New Best</span>}
              <button type="button" className="arcade-button primary" onClick={begin}>
                {hud.phase === "menu" ? "Defend sector" : hud.phase === "pause" ? "Resume" : "Play again"}
              </button>
            </div>
          )}
        </div>

        <footer className="arcade-footer">
          <p className="arcade-help arcade-kb-hint">← → or A / D to move · Space to fire · P pause</p>
          <div className="arcade-touch-pad arcade-touch-only" aria-label="Defender controls">
            <button type="button" className="arcade-pad-btn" aria-label="Move left" {...hold("left")}><ArrowLeft size={18} /></button>
            <button type="button" className="arcade-pad-btn is-fire" aria-label="Fire laser" {...hold("fire")}><Crosshair size={18} /></button>
            <button type="button" className="arcade-pad-btn" aria-label="Move right" {...hold("right")}><ArrowRight size={18} /></button>
          </div>
        </footer>
      </div>
    </section>
  );
}
