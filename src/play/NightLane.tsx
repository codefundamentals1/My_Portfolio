import { useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, RotateCcw } from "lucide-react";
import { ArcadeSynth, loadBestScore, prefersReducedMotion, saveBestScore, setupHiDpiCanvas } from "./shared/arcade";
import { usePlayZoneMute } from "./shared/mute";
import "./shared/arcade.css";

const W = 380;
const H = 560;
const ROAD_X = 32;
const ROAD_W = 316;
const LANES = 4;
const LANE_W = ROAD_W / LANES;
const CAR_W = 44;
const CAR_H = 74;
const PLAYER_Y = H - 116;
const BEST_KEY = "pz-best-racer";
const TRAFFIC_COLORS = ["#fb7185", "#fbbf24", "#38bdf8", "#c084fc", "#fb923c", "#34d399"];
const laneX = (i: number) => ROAD_X + LANE_W / 2 + i * LANE_W;

type Phase = "menu" | "play" | "over";
type Car = { lane: number; x: number; y: number; vy: number; color: string; nearMissed: boolean };
type Spark = { x: number; y: number; text: string; life: number };

export function NightLane() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const synthRef = useRef<ArcadeSynth | null>(null);
  const { muted } = usePlayZoneMute();

  const gameRef = useRef({
    phase: "menu" as Phase,
    lane: 1,
    px: laneX(1),
    cars: [] as Car[],
    sparks: [] as Spark[],
    dist: 0,
    score: 0,
    bonus: 0,
    best: loadBestScore(BEST_KEY),
    speed: 6,
    nextSpawn: 180,
    dashY: 0,
    shake: 0,
  });

  const [hud, setHud] = useState(() => ({
    phase: "menu" as Phase,
    score: 0,
    best: gameRef.current.best,
    kmh: 120,
    isNewBest: false,
  }));

  const syncHud = (isNewBest = false) => {
    const g = gameRef.current;
    setHud({
      phase: g.phase,
      score: g.score,
      best: g.best,
      kmh: Math.round(g.speed * 20),
      isNewBest,
    });
  };

  const start = () => {
    const g = gameRef.current;
    g.lane = 1;
    g.px = laneX(1);
    g.cars = [];
    g.sparks = [];
    g.dist = 0;
    g.score = 0;
    g.bonus = 0;
    g.speed = 6;
    g.nextSpawn = 180;
    g.dashY = 0;
    g.shake = 0;
    g.phase = "play";
    syncHud(false);
    canvasRef.current?.focus();
  };

  const steer = (dir: -1 | 1) => {
    const g = gameRef.current;
    if (g.phase !== "play") return;
    const next = Math.max(0, Math.min(LANES - 1, g.lane + dir));
    if (next !== g.lane) {
      g.lane = next;
      synthRef.current?.tone(320, 0.045, { type: "triangle", volume: 0.035, slideTo: 420 });
    }
  };

  useEffect(() => {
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
      if (e.key === "ArrowLeft" || k === "a") {
        e.preventDefault();
        if (gameRef.current.phase !== "play") start();
        else steer(-1);
      } else if (e.key === "ArrowRight" || k === "d") {
        e.preventDefault();
        if (gameRef.current.phase !== "play") start();
        else steer(1);
      } else if ((e.key === " " || e.key === "Enter") && gameRef.current.phase !== "play") {
        e.preventDefault();
        start();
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

    const spawnWave = () => {
      const g = gameRef.current;
      const maxBlock = g.score > 800 ? 3 : g.score > 250 ? 2 : 1;
      const count = 1 + Math.floor(Math.random() * maxBlock);
      const chosen = [0, 1, 2, 3].sort(() => Math.random() - 0.5).slice(0, count);
      chosen.forEach((ln, idx) => {
        g.cars.push({
          lane: ln,
          x: laneX(ln),
          y: -CAR_H - Math.random() * 64 - (count === 3 && idx === 2 ? 155 : 0),
          vy: 1.9 + Math.random() * 1.5,
          color: TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)],
          nearMissed: false,
        });
      });
      g.nextSpawn = (165 + Math.random() * 120) * (g.speed / 6);
    };

    const drawCar = (x: number, y: number, color: string, isPlayer: boolean) => {
      ctx.save();
      ctx.translate(x, y);

      if (isPlayer) {
        // headlight cones
        const beam = ctx.createLinearGradient(0, -CAR_H / 2, 0, -CAR_H / 2 - 86);
        beam.addColorStop(0, "rgba(215, 246, 143, 0.28)");
        beam.addColorStop(1, "rgba(215, 246, 143, 0)");
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(-18, -CAR_H / 2);
        ctx.lineTo(-34, -CAR_H / 2 - 86);
        ctx.lineTo(34, -CAR_H / 2 - 86);
        ctx.lineTo(18, -CAR_H / 2);
        ctx.closePath();
        ctx.fill();
      } else {
        // rear brake light trail
        const trail = ctx.createLinearGradient(0, CAR_H / 2, 0, CAR_H / 2 + 28);
        trail.addColorStop(0, "rgba(251, 113, 133, 0.34)");
        trail.addColorStop(1, "rgba(251, 113, 133, 0)");
        ctx.fillStyle = trail;
        ctx.fillRect(-CAR_W / 2 + 4, CAR_H / 2, 8, 28);
        ctx.fillRect(CAR_W / 2 - 12, CAR_H / 2, 8, 28);
      }

      // shadow
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.beginPath();
      ctx.roundRect(-CAR_W / 2 + 2, -CAR_H / 2 + 4, CAR_W, CAR_H, 10);
      ctx.fill();

      // chassis
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(-CAR_W / 2, -CAR_H / 2, CAR_W, CAR_H, 10);
      ctx.fill();

      // racing stripe for player coupe
      if (isPlayer) {
        ctx.fillStyle = "rgba(18, 22, 16, 0.32)";
        ctx.fillRect(-4, -CAR_H / 2 + 2, 8, CAR_H - 4);
      }

      // windows
      ctx.fillStyle = "#101420";
      ctx.beginPath();
      ctx.roundRect(-CAR_W / 2 + 6, -CAR_H / 2 + (isPlayer ? 13 : 15), CAR_W - 12, 16, 5);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(-CAR_W / 2 + 6, CAR_H / 2 - 26, CAR_W - 12, 12, 5);
      ctx.fill();

      // lights
      ctx.fillStyle = isPlayer ? "#f3ffcf" : "#fecaca";
      ctx.fillRect(-CAR_W / 2 + 4, isPlayer ? -CAR_H / 2 + 2 : CAR_H / 2 - 6, 9, 4);
      ctx.fillRect(CAR_W / 2 - 13, isPlayer ? -CAR_H / 2 + 2 : CAR_H / 2 - 6, 9, 4);
      ctx.restore();
    };

    const draw = () => {
      const g = gameRef.current;
      ctx.save();
      if (g.shake > 0.2 && !reduced) {
        ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
      }

      // shoulders
      ctx.fillStyle = "#131722";
      ctx.fillRect(-10, -10, W + 20, H + 20);

      // streetlights along shoulders
      for (let i = 0; i < 6; i++) {
        const ly = ((i * 110 + g.dist * 0.9) % (H + 90)) - 45;
        ctx.fillStyle = "rgba(215, 246, 143, 0.14)";
        ctx.beginPath(); ctx.arc(16, ly, 16, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(W - 16, ly + 50, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#d7f68f";
        ctx.beginPath(); ctx.arc(16, ly, 3.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(W - 16, ly + 50, 3.2, 0, Math.PI * 2); ctx.fill();
      }

      // wet asphalt
      const roadGrad = ctx.createLinearGradient(ROAD_X, 0, ROAD_X + ROAD_W, 0);
      roadGrad.addColorStop(0, "#1c202d");
      roadGrad.addColorStop(0.5, "#252a3a");
      roadGrad.addColorStop(1, "#1c202d");
      ctx.fillStyle = roadGrad;
      ctx.fillRect(ROAD_X, -10, ROAD_W, H + 20);

      // glowing curbs
      ctx.fillStyle = "#d7f68f";
      ctx.fillRect(ROAD_X, -10, 4, H + 20);
      ctx.fillRect(ROAD_X + ROAD_W - 4, -10, 4, H + 20);

      // dashed lane dividers
      ctx.fillStyle = "rgba(226, 232, 240, 0.42)";
      for (let l = 1; l < LANES; l++) {
        const lx = ROAD_X + l * LANE_W - 2;
        for (let y = g.dashY - 48; y < H; y += 48) {
          ctx.fillRect(lx, y, 4, 26);
        }
      }

      // speed streaks at high velocity
      if (g.speed > 8.5 && !reduced) {
        ctx.fillStyle = "rgba(215, 246, 143, 0.12)";
        for (let i = 0; i < 6; i++) {
          const sx = ROAD_X + 20 + ((i * 59) % (ROAD_W - 40));
          const sy = ((g.dist * 2.2 + i * 113) % (H + 80)) - 40;
          ctx.fillRect(sx, sy, 1.5, 28);
        }
      }

      for (const c of g.cars) drawCar(c.x, c.y, c.color, false);
      drawCar(g.px, PLAYER_Y, "#d7f68f", true);

      // near-miss popups
      ctx.font = "800 13px ui-monospace, monospace";
      ctx.textAlign = "center";
      for (const sp of g.sparks) {
        ctx.globalAlpha = sp.life;
        ctx.fillStyle = "#fcd34d";
        ctx.fillText(sp.text, sp.x, sp.y);
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    };

    let raf = 0;
    let prev = performance.now();
    let hudTick = 0;
    const tick = (now: number) => {
      const dt = Math.min((now - prev) / 16.667, 3);
      prev = now;
      const g = gameRef.current;

      if (!document.hidden && g.phase === "play") {
        g.speed = 6 + Math.min(7.8, g.dist / 2200);
        g.dist += g.speed * dt;
        g.score = Math.floor(g.dist / 12) + g.bonus;
        g.px += (laneX(g.lane) - g.px) * Math.min(1, 0.24 * dt);
        g.dashY = (g.dashY + g.speed * dt) % 48;
        g.shake *= 0.86;

        g.nextSpawn -= g.speed * dt;
        if (g.nextSpawn <= 0) spawnWave();

        for (const c of g.cars) {
          c.y += (g.speed - c.vy) * dt;
          if (!c.nearMissed && c.y > PLAYER_Y + 6 && c.y < PLAYER_Y + 55 && Math.abs(c.x - g.px) < LANE_W * 1.15 && Math.abs(c.x - g.px) >= CAR_W - 6) {
            c.nearMissed = true;
            g.bonus += 25;
            g.sparks.push({ x: g.px, y: PLAYER_Y - 52, text: "+25 CLOSE!", life: 1 });
            synthRef.current?.tone(740, 0.08, { type: "triangle", volume: 0.045, slideTo: 980 });
          }
          if (Math.abs(c.x - g.px) < CAR_W - 6 && Math.abs(c.y - PLAYER_Y) < CAR_H - 8) {
            g.phase = "over";
            g.shake = 12;
            const isNew = g.score > g.best;
            if (isNew) {
              g.best = g.score;
              saveBestScore(BEST_KEY, g.best);
            }
            synthRef.current?.tone(125, 0.4, { type: "sawtooth", volume: 0.075, slideTo: 55 });
            syncHud(isNew);
            break;
          }
        }
        g.cars = g.cars.filter((c) => c.y < H + 110);
        g.sparks.forEach((s) => { s.y -= dt * 0.9; s.life -= dt * 0.028; });
        g.sparks = g.sparks.filter((s) => s.life > 0);

        hudTick += dt;
        if (hudTick > 3) {
          hudTick = 0;
          syncHud();
        }
      }
      draw();
      raf = requestAnimationFrame(tick);
    };

    draw();
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <section className="station" aria-labelledby="racer-title">
      <header className="station-heading">
        <div>
          <h1 id="racer-title">Night Lane</h1>
          <p>Weave the midnight expressway and stack +25 near-miss bonuses.</p>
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
          <div><dt>Speed</dt><dd className="is-cyan">{hud.kmh} km/h</dd></div>
          <div><dt>Best</dt><dd className="is-gold">{hud.best}</dd></div>
        </dl>

        <div className="arcade-stage">
          <canvas
            ref={canvasRef}
            className="arcade-canvas"
            style={{ width: `min(100cqw, calc(100cqh * ${W / H}))`, height: `min(100cqh, calc(100cqw * ${H / W}))`, cursor: "pointer" }}
            tabIndex={0}
            aria-label="Night Lane highway"
            onPointerDown={(e) => {
              if (gameRef.current.phase !== "play") { start(); return; }
              const rect = e.currentTarget.getBoundingClientRect();
              steer((e.clientX - rect.left) / rect.width < 0.5 ? -1 : 1);
            }}
          />

          {(hud.phase === "menu" || hud.phase === "over") && (
            <div className="arcade-overlay">
              <h2>{hud.phase === "menu" ? "Night Lane" : "Crashed"}</h2>
              <p>
                {hud.phase === "menu"
                  ? "Slip past traffic on the midnight highway. Close passes earn +25 bonus."
                  : `Score ${hud.score} · Best ${hud.best}`}
              </p>
              {hud.phase === "over" && hud.isNewBest && <span className="arcade-best-tag">New Best</span>}
              <button type="button" className="arcade-button primary" onClick={start}>
                {hud.phase === "menu" ? "Hit the road" : "Drive again"}
              </button>
            </div>
          )}
        </div>

        <footer className="arcade-footer">
          <p className="arcade-help arcade-kb-hint">← → or A / D to change lanes · Tap left / right on road</p>
          <div className="arcade-touch-pad arcade-touch-only" aria-label="Steering controls">
            <button type="button" className="arcade-pad-btn" aria-label="Steer left" onPointerDown={(e) => { e.preventDefault(); steer(-1); }}><ArrowLeft size={18} /> Left</button>
            <button type="button" className="arcade-pad-btn" aria-label="Steer right" onPointerDown={(e) => { e.preventDefault(); steer(1); }}>Right <ArrowRight size={18} /></button>
          </div>
        </footer>
      </div>
    </section>
  );
}
