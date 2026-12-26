import { useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { ArcadeSynth, loadBestScore, prefersReducedMotion, saveBestScore, setupHiDpiCanvas } from "./shared/arcade";
import { usePlayZoneMute } from "./shared/mute";
import "./shared/arcade.css";

const W = 380;
const H = 560;
const GROUND_H = 56;
const GRAVITY = 0.44;
const FLAP = -7.5;
const PIPE_W = 60;
const PIPE_SPACING = 212;
const BEST_KEY = "pz-best-flappy";

type Phase = "menu" | "play" | "dying" | "over";
type Pipe = { x: number; top: number; bottom: number; passed: boolean };
type Ring = { x: number; y: number; r: number; life: number };

const SKYLINE = [
  [0, 120, 42], [38, 165, 36], [70, 96, 48], [116, 148, 38], [150, 190, 44],
  [192, 118, 42], [230, 162, 50], [278, 110, 40], [314, 154, 42], [352, 130, 44],
];

export function SkyGlide() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const synthRef = useRef<ArcadeSynth | null>(null);
  const { muted } = usePlayZoneMute();

  const gameRef = useRef({
    phase: "menu" as Phase,
    bird: { x: 94, y: H / 2 - 40, vy: 0, r: 12 },
    pipes: [] as Pipe[],
    rings: [] as Ring[],
    score: 0,
    best: loadBestScore(BEST_KEY),
    groundX: 0,
    t: 0,
  });

  const [hud, setHud] = useState(() => ({
    phase: "menu" as Phase,
    score: 0,
    best: gameRef.current.best,
    isNewBest: false,
  }));

  const syncHud = (isNewBest = false) => {
    const g = gameRef.current;
    setHud({ phase: g.phase, score: g.score, best: g.best, isNewBest });
  };

  const spawnPipe = (x: number) => {
    const g = gameRef.current;
    const gap = Math.max(126, 158 - g.score * 1.4);
    const margin = 64;
    const center = margin + gap / 2 + Math.random() * (H - GROUND_H - margin * 2 - gap);
    g.pipes.push({ x, top: center - gap / 2, bottom: center + gap / 2, passed: false });
  };

  const reset = () => {
    const g = gameRef.current;
    g.bird = { x: 94, y: H / 2 - 40, vy: 0, r: 12 };
    g.pipes = [];
    g.rings = [];
    g.score = 0;
    g.t = 0;
    spawnPipe(W + 70);
    spawnPipe(W + 70 + PIPE_SPACING);
  };

  const start = () => {
    reset();
    gameRef.current.phase = "play";
    syncHud(false);
    canvasRef.current?.focus();
  };

  const flap = () => {
    const g = gameRef.current;
    if (g.phase === "menu" || g.phase === "over") { start(); return; }
    if (g.phase !== "play") return;
    g.bird.vy = FLAP;
    synthRef.current?.tone(520, 0.065, { type: "triangle", volume: 0.045, slideTo: 790 });
  };

  useEffect(() => {
    reset();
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
      if (e.key === " " || e.key === "ArrowUp" || e.key.toLowerCase() === "w") {
        e.preventDefault();
        flap();
      }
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

    const finish = () => {
      const g = gameRef.current;
      g.phase = "over";
      const isNew = g.score > g.best;
      if (isNew) {
        g.best = g.score;
        saveBestScore(BEST_KEY, g.best);
      }
      syncHud(isNew);
    };

    const die = () => {
      const g = gameRef.current;
      if (g.phase !== "play") return;
      g.phase = "dying";
      g.bird.vy = Math.max(g.bird.vy, 2);
      synthRef.current?.tone(210, 0.24, { type: "sawtooth", volume: 0.055, slideTo: 85 });
    };

    const draw = () => {
      const g = gameRef.current;
      // twilight rooftop gradient sky
      const sky = ctx.createLinearGradient(0, 0, 0, H - GROUND_H);
      sky.addColorStop(0, "#10142a");
      sky.addColorStop(0.55, "#232248");
      sky.addColorStop(1, "#4a3254");
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, W, H);

      // crescent moon & subtle glow
      ctx.fillStyle = "rgba(252, 211, 77, 0.14)";
      ctx.beginPath(); ctx.arc(308, 92, 46, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath(); ctx.arc(308, 92, 20, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#161a33";
      ctx.beginPath(); ctx.arc(316, 86, 17, 0, Math.PI * 2); ctx.fill();

      // parallax skyline silhouette
      const shift = reduced ? 0 : (g.t * 0.45) % W;
      for (const offset of [0, W]) {
        ctx.fillStyle = "#17182b";
        for (const [bx, bh, bw] of SKYLINE) {
          ctx.fillRect(bx - shift + offset, H - GROUND_H - bh, bw, bh);
        }
        ctx.fillStyle = "rgba(252, 211, 77, 0.28)";
        for (const [bx, bh, bw] of SKYLINE) {
          for (let wy = H - GROUND_H - bh + 14; wy < H - GROUND_H - 18; wy += 18) {
            ctx.fillRect(bx - shift + offset + 8, wy, 5, 7);
            if (bw > 38) ctx.fillRect(bx - shift + offset + 22, wy, 5, 7);
          }
        }
      }

      // rooftop vent pipes (teal + lime rim)
      for (const p of g.pipes) {
        const grad = ctx.createLinearGradient(p.x, 0, p.x + PIPE_W, 0);
        grad.addColorStop(0, "#1c4a55");
        grad.addColorStop(0.45, "#328391");
        grad.addColorStop(1, "#183943");
        ctx.fillStyle = grad;
        ctx.fillRect(p.x, 0, PIPE_W, p.top);
        ctx.fillRect(p.x, p.bottom, PIPE_W, H - GROUND_H - p.bottom);
        // caps
        ctx.fillStyle = "#2b6e7c";
        ctx.beginPath(); ctx.roundRect(p.x - 5, p.top - 18, PIPE_W + 10, 18, 4); ctx.fill();
        ctx.beginPath(); ctx.roundRect(p.x - 5, p.bottom, PIPE_W + 10, 18, 4); ctx.fill();
        ctx.fillStyle = "#d7f68f";
        ctx.fillRect(p.x - 4, p.top - 4, PIPE_W + 8, 2.5);
        ctx.fillRect(p.x - 4, p.bottom + 1.5, PIPE_W + 8, 2.5);
      }

      // ground strip
      ctx.fillStyle = "#202330";
      ctx.fillRect(0, H - GROUND_H, W, GROUND_H);
      ctx.fillStyle = "#d7f68f";
      ctx.fillRect(0, H - GROUND_H, W, 5);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      for (let x = g.groundX; x < W; x += 26) ctx.fillRect(x, H - GROUND_H + 14, 14, 5);

      // score pass rings
      for (const r of g.rings) {
        ctx.strokeStyle = "#d7f68f";
        ctx.globalAlpha = r.life;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // custom sparrow with flowing lime scarf
      ctx.save();
      ctx.translate(g.bird.x, g.bird.y);
      const tilt = Math.max(-0.48, Math.min(1.15, g.bird.vy * 0.08));
      ctx.rotate(g.phase === "menu" ? Math.sin(g.t * 0.08) * 0.08 : tilt);
      // scarf tail
      ctx.strokeStyle = "#fb7185";
      ctx.lineWidth = 3.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-6, 1);
      ctx.quadraticCurveTo(-18, Math.sin(g.t * 0.35) * 5, -26, 2 + Math.cos(g.t * 0.35) * 4);
      ctx.stroke();
      // body
      ctx.fillStyle = "#d7f68f";
      ctx.beginPath(); ctx.ellipse(0, 0, 15, 11.5, 0, 0, Math.PI * 2); ctx.fill();
      // wing
      ctx.fillStyle = "#a3d96c";
      ctx.beginPath(); ctx.ellipse(-4, 2 + Math.sin(g.t * 0.38) * 2.8, 7.5, 4.8, -0.35, 0, Math.PI * 2); ctx.fill();
      // eye
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(6.5, -3.5, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#162010"; ctx.beginPath(); ctx.arc(8, -3.5, 2, 0, Math.PI * 2); ctx.fill();
      // beak
      ctx.fillStyle = "#fb923c";
      ctx.beginPath(); ctx.moveTo(12, -1); ctx.lineTo(21, 2); ctx.lineTo(12, 5.5); ctx.closePath(); ctx.fill();
      ctx.restore();
    };

    let raf = 0;
    let prev = performance.now();
    const tick = (now: number) => {
      const dt = Math.min((now - prev) / 16.667, 3);
      prev = now;
      const g = gameRef.current;

      if (!document.hidden) {
        g.rings.forEach((r) => { r.r += dt * 1.8; r.life -= dt * 0.04; });
        g.rings = g.rings.filter((r) => r.life > 0);

        if (g.phase === "menu") {
          g.t += dt;
          g.bird.y = H / 2 - 40 + (reduced ? 0 : Math.sin(g.t * 0.06) * 8);
        } else if (g.phase === "play" || g.phase === "dying") {
          g.t += dt;
          g.bird.vy += GRAVITY * dt;
          g.bird.y += g.bird.vy * dt;

          if (g.phase === "dying") {
            if (g.bird.y + g.bird.r >= H - GROUND_H) {
              g.bird.y = H - GROUND_H - g.bird.r;
              finish();
            }
          } else {
            g.groundX = (g.groundX - 2.4 * dt) % 26;
            g.pipes.forEach((p) => { p.x -= 2.4 * dt; });
            if (g.pipes[g.pipes.length - 1].x < W - PIPE_SPACING) spawnPipe(W + PIPE_W);
            if (g.pipes[0].x < -PIPE_W - 14) g.pipes.shift();

            for (const p of g.pipes) {
              if (!p.passed && p.x + PIPE_W < g.bird.x - g.bird.r) {
                p.passed = true;
                g.score += 1;
                g.rings.push({ x: g.bird.x, y: g.bird.y, r: 10, life: 1 });
                synthRef.current?.tone(780, 0.08, { type: "triangle", volume: 0.045, slideTo: 1040 });
                syncHud();
              }
              if (
                g.bird.x + g.bird.r > p.x + 2 &&
                g.bird.x - g.bird.r < p.x + PIPE_W - 2 &&
                (g.bird.y - g.bird.r < p.top || g.bird.y + g.bird.r > p.bottom)
              ) {
                die();
                break;
              }
            }
            if (g.bird.y - g.bird.r < 0) { g.bird.y = g.bird.r; g.bird.vy = 0; }
            if (g.bird.y + g.bird.r >= H - GROUND_H) {
              g.bird.y = H - GROUND_H - g.bird.r;
              die();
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
  }, []);

  const badge = hud.score >= 30 ? { label: "Rooftop Ace", color: "#d7f68f" }
    : hud.score >= 20 ? { label: "Gold Wing", color: "#fcd34d" }
    : hud.score >= 10 ? { label: "Silver Feather", color: "#cbd5e1" }
    : hud.score >= 5 ? { label: "Bronze Glide", color: "#fb923c" }
    : null;

  return (
    <section className="station" aria-labelledby="flappy-title">
      <header className="station-heading">
        <div>
          <h1 id="flappy-title">Sky Glide</h1>
          <p>Thread the twilight rooftop vents and chase a Rooftop Ace badge.</p>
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
          <div><dt>Best</dt><dd className="is-gold">{hud.best}</dd></div>
        </dl>

        <div className="arcade-stage">
          <canvas
            ref={canvasRef}
            className="arcade-canvas"
            style={{ width: `min(100cqw, calc(100cqh * ${W / H}))`, height: `min(100cqh, calc(100cqw * ${H / W}))`, cursor: "pointer" }}
            tabIndex={0}
            aria-label="Sky Glide game area"
            onPointerDown={(e) => { e.preventDefault(); flap(); }}
          />

          {(hud.phase === "menu" || hud.phase === "over") && (
            <div className="arcade-overlay">
              <h2>{hud.phase === "menu" ? "Sky Glide" : "Grounded"}</h2>
              <p>
                {hud.phase === "menu"
                  ? "Tap, click, or press Space to soar between the rooftop vents."
                  : `Score ${hud.score} · Best ${hud.best}`}
              </p>
              {hud.phase === "over" && badge && (
                <span className="arcade-medal" style={{ color: badge.color }}>{badge.label}</span>
              )}
              {hud.phase === "over" && hud.isNewBest && <span className="arcade-best-tag">New Best</span>}
              <button type="button" className="arcade-button primary" onClick={start}>
                {hud.phase === "menu" ? "Take flight" : "Fly again"}
              </button>
            </div>
          )}
        </div>

        <footer className="arcade-footer">
          <p className="arcade-help">Tap, click, or press Space / ↑ to flap.</p>
        </footer>
      </div>
    </section>
  );
}
