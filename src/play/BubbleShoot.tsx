import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { RotateCcw, Volume2, VolumeX } from "lucide-react";
import { GameSoundBank } from "./shared/sound";
import { usePlayZoneMute } from "./shared/mute";
import {
  BOARD_ROWS,
  BUBBLE_PALETTE,
  BUBBLE_RADIUS,
  CEILING_Y,
  DANGER_Y,
  LAUNCHER_X,
  LAUNCHER_Y,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  cellToWorld,
  clampAimAngle,
  createBubbleState,
  launchBubble,
  loadBubbleBest,
  rowCols,
  saveBubbleBest,
  stepBubblePhysics,
  traceAimPath,
  type BubbleColor,
  type BubbleGameState,
} from "./bubbleGame";
import "./bubble.css";

function createBubbleSprite(color: BubbleColor, radius: number): HTMLCanvasElement {
  const pad = 4;
  const size = (radius + pad) * 2;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d")!;
  const cx = size / 2;
  const cy = size / 2;
  const swatch = BUBBLE_PALETTE[color];

  const body = ctx.createRadialGradient(cx - radius * 0.32, cy - radius * 0.35, radius * 0.1, cx, cy, radius);
  body.addColorStop(0, swatch.light);
  body.addColorStop(0.55, swatch.base);
  body.addColorStop(1, swatch.dark);

  ctx.beginPath();
  ctx.arc(cx, cy, radius - 0.8, 0, Math.PI * 2);
  ctx.fillStyle = body;
  ctx.fill();

  // Translucent iridescent rim
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = "rgba(255,255,255,0.48)";
  ctx.stroke();

  // Glossy specular highlight
  ctx.beginPath();
  ctx.ellipse(cx - radius * 0.3, cy - radius * 0.36, radius * 0.34, radius * 0.19, -0.55, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.72)";
  ctx.fill();

  // Subtle bottom bounce tint
  ctx.beginPath();
  ctx.arc(cx + radius * 0.2, cy + radius * 0.34, radius * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  ctx.fill();

  return c;
}

export function BubbleShoot() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const soundRef = useRef<GameSoundBank | null>(null);
  const spritesRef = useRef<HTMLCanvasElement[]>([]);
  const aimingPointerRef = useRef<number | null>(null);
  const saved = useRef(loadBubbleBest());
  const gameRef = useRef<BubbleGameState>(createBubbleState(1, saved.current.bestScore));
  const [hud, setHud] = useState(() => ({
    score: 0,
    best: saved.current.bestScore,
    level: 1,
    shotsUntilRow: gameRef.current.shotsUntilRow,
    status: gameRef.current.status,
    combo: 0,
  }));
  const { muted, toggleMute } = usePlayZoneMute();

  useEffect(() => {
    const bank = new GameSoundBank({
      shoot: { src: "/audio/bubble-shoot.mp3", volume: 0.4 },
      pop: { src: "/audio/bubble-pop.mp3", volume: 0.45 },
      bounce: { src: "/audio/bubble-bounce.mp3", volume: 0.28 },
    });
    soundRef.current = bank;
    spritesRef.current = BUBBLE_PALETTE.map((_, i) => createBubbleSprite(i as BubbleColor, BUBBLE_RADIUS));
    return () => {
      bank.dispose();
      soundRef.current = null;
      spritesRef.current = [];
    };
  }, []);

  useEffect(() => {
    soundRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(WORLD_WIDTH * dpr);
    canvas.height = Math.round(WORLD_HEIGHT * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let last = performance.now();
    let raf = 0;

    const draw = (state: BubbleGameState) => {
      // Twilight background
      const bg = ctx.createLinearGradient(0, 0, 0, WORLD_HEIGHT);
      bg.addColorStop(0, "#101730");
      bg.addColorStop(0.6, "#1b1d3d");
      bg.addColorStop(1, "#231a3a");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

      // Subtle starfield
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      for (let i = 0; i < 20; i++) {
        const sx = (i * 73) % WORLD_WIDTH;
        const sy = (i * 97) % (WORLD_HEIGHT - 100);
        ctx.fillRect(sx, sy, 2, 2);
      }

      // Ceiling bar
      ctx.fillStyle = "rgba(215, 246, 143, 0.2)";
      ctx.fillRect(0, 0, WORLD_WIDTH, CEILING_Y - BUBBLE_RADIUS + 2);

      // Danger line
      ctx.save();
      ctx.setLineDash([7, 7]);
      ctx.strokeStyle = "rgba(255, 110, 120, 0.5)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, DANGER_Y);
      ctx.lineTo(WORLD_WIDTH, DANGER_Y);
      ctx.stroke();
      ctx.restore();

      const sprites = spritesRef.current;
      const drawBubble = (x: number, y: number, color: BubbleColor, scale = 1, alpha = 1) => {
        const sp = sprites[color];
        if (!sp) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        const drawSize = sp.width * scale;
        ctx.drawImage(sp, x - drawSize / 2, y - drawSize / 2, drawSize, drawSize);
        ctx.restore();
      };

      // Dotted aim guide using the exact same wall reflection + collision math
      if (state.status === "playing" && !state.flying) {
        const pts = traceAimPath(state);
        ctx.save();
        ctx.fillStyle = "rgba(255, 255, 255, 0.62)";
        for (let i = 1; i < pts.length; i += 2) {
          ctx.beginPath();
          ctx.arc(pts[i].x, pts[i].y, 2.7, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Grid bubbles
      for (let r = 0; r < BOARD_ROWS; r++) {
        const cols = rowCols(r, state.rowOffset);
        for (let c = 0; c < cols; c++) {
          const val = state.grid[r][c];
          if (val === null) continue;
          const pos = cellToWorld(r, c, state.rowOffset);
          drawBubble(pos.x, pos.y, val);
        }
      }

      // Falling detached bubbles
      for (const b of state.falling) {
        drawBubble(b.x, b.y, b.color, 0.96, b.alpha);
      }

      // Flying bubble
      if (state.flying) {
        drawBubble(state.flying.x, state.flying.y, state.flying.color);
      }

      // Pop particles
      for (const p of state.particles) {
        const alpha = 1 - p.life / p.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Launcher base & barrel
      ctx.save();
      ctx.translate(LAUNCHER_X, LAUNCHER_Y);
      ctx.rotate(state.aimAngle + Math.PI / 2);
      ctx.fillStyle = "#3a4068";
      ctx.strokeStyle = "#8ca0e8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-8, -36, 16, 36, 6);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(LAUNCHER_X, LAUNCHER_Y, 24, 0, Math.PI * 2);
      ctx.fillStyle = "#222645";
      ctx.strokeStyle = "#6e7bc4";
      ctx.lineWidth = 2;
      ctx.fill();
      ctx.stroke();

      drawBubble(LAUNCHER_X, LAUNCHER_Y, state.currentColor, 0.95);
      // Next bubble preview
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.font = "600 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("NEXT", LAUNCHER_X - 64, LAUNCHER_Y + 26);
      drawBubble(LAUNCHER_X - 64, LAUNCHER_Y + 2, state.nextColor, 0.65);
    };

    const syncHud = (s: BubbleGameState) => {
      if (s.bestScore > saved.current.bestScore || s.level > saved.current.maxLevel) {
        saved.current = {
          bestScore: Math.max(saved.current.bestScore, s.bestScore),
          maxLevel: Math.max(saved.current.maxLevel, s.level),
        };
        saveBubbleBest(saved.current.bestScore, saved.current.maxLevel);
      }
      setHud((prev) => {
        if (
          prev.score === s.score &&
          prev.best === s.bestScore &&
          prev.level === s.level &&
          prev.shotsUntilRow === s.shotsUntilRow &&
          prev.status === s.status &&
          prev.combo === s.combo
        ) {
          return prev;
        }
        return {
          score: s.score,
          best: s.bestScore,
          level: s.level,
          shotsUntilRow: s.shotsUntilRow,
          status: s.status,
          combo: s.combo,
        };
      });
    };

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      if (!document.hidden) {
        const next = stepBubblePhysics(gameRef.current, dt, {
          onBounce: () => soundRef.current?.play("bounce", 60),
          onPop: () => soundRef.current?.play("pop", 60),
          onDrop: () => soundRef.current?.play("pop", 80),
        });
        if (reducedMotion && next.particles.length) next.particles = [];
        gameRef.current = next;
        syncHud(next);
        draw(next);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  function aimFromPointer(e: PointerEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const wx = ((e.clientX - rect.left) / rect.width) * WORLD_WIDTH;
    const wy = ((e.clientY - rect.top) / rect.height) * WORLD_HEIGHT;
    const angle = Math.atan2(wy - LAUNCHER_Y, wx - LAUNCHER_X);
    gameRef.current = { ...gameRef.current, aimAngle: clampAimAngle(angle) };
  }

  function shoot() {
    if (gameRef.current.status !== "playing" || gameRef.current.flying) return;
    soundRef.current?.play("shoot");
    gameRef.current = launchBubble(gameRef.current);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLCanvasElement>) {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      gameRef.current = { ...gameRef.current, aimAngle: clampAimAngle(gameRef.current.aimAngle - 0.08) };
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      gameRef.current = { ...gameRef.current, aimAngle: clampAimAngle(gameRef.current.aimAngle + 0.08) };
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      shoot();
    }
  }

  function restartLevel(level = gameRef.current.level) {
    gameRef.current = createBubbleState(level, Math.max(saved.current.bestScore, gameRef.current.bestScore));
    setHud({
      score: 0,
      best: gameRef.current.bestScore,
      level,
      shotsUntilRow: gameRef.current.shotsUntilRow,
      status: "playing",
      combo: 0,
    });
  }

  return (
    <section className="station" aria-labelledby="bubble-title">
      <header className="station-heading">
        <div>
          <h1 id="bubble-title">Bubble Shoot</h1>
          <p>Bank shots off the walls, match 3 or more, and drop detached clusters.</p>
        </div>
        <div className="station-actions bubble-actions">
          <button
            type="button"
            className="arcade-button"
            aria-label={muted ? "Unmute bubble sounds" : "Mute bubble sounds"}
            aria-pressed={muted}
            onClick={toggleMute}
          >
            {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
          </button>
          <button type="button" className="arcade-button" onClick={() => restartLevel(1)} aria-label="Restart Bubble Shoot">
            <RotateCcw size={16} aria-hidden="true" /> Restart
          </button>
        </div>
      </header>

      <div className="bubble-game">
        <dl className="bubble-hud">
          <div><dt>Level</dt><dd>{hud.level}</dd></div>
          <div><dt>Score</dt><dd>{hud.score}</dd></div>
          <div><dt>Best</dt><dd>{hud.best}</dd></div>
          <div><dt>Next row</dt><dd>{hud.shotsUntilRow}</dd></div>
        </dl>

        <div className="bubble-canvas-wrap">
          <canvas
            ref={canvasRef}
            className="bubble-canvas"
            tabIndex={0}
            aria-label="Bubble Shoot game board"
            aria-describedby="bubble-help"
            onPointerMove={(e) => {
              if (e.pointerType === "mouse" || aimingPointerRef.current === e.pointerId) {
                aimFromPointer(e);
              }
            }}
            onPointerDown={(e) => {
              if (e.button !== 0 && e.pointerType === "mouse") return;
              aimingPointerRef.current = e.pointerId;
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // Ignore if pointer capture is unavailable
              }
              aimFromPointer(e);
            }}
            onPointerUp={(e) => {
              if (aimingPointerRef.current !== e.pointerId) return;
              aimingPointerRef.current = null;
              aimFromPointer(e);
              shoot();
            }}
            onPointerCancel={() => {
              aimingPointerRef.current = null;
            }}
            onLostPointerCapture={() => {
              aimingPointerRef.current = null;
            }}
            onKeyDown={handleKeyDown}
          />
          {hud.status !== "playing" && (
            <div className="bubble-overlay" role="status">
              <h2>{hud.status === "won" ? `Level ${hud.level} Cleared!` : "Board Reached the Line"}</h2>
              <p>Score: {hud.score} · Best: {hud.best}</p>
              <button
                type="button"
                className="arcade-button primary"
                onClick={() => restartLevel(hud.status === "won" ? hud.level + 1 : 1)}
              >
                {hud.status === "won" ? "Next Level" : "Play Again"}
              </button>
            </div>
          )}
        </div>

        <p className="bubble-help" id="bubble-help">
          Drag or move to aim, then release to shoot. Keyboard: ← → to aim, Space to launch.
        </p>
      </div>
    </section>
  );
}

export default BubbleShoot;
