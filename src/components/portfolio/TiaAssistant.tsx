import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type FormEvent, type PointerEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowUpRight, Check, Copy, Pause, Play, RotateCcw, Send, X } from "lucide-react";
import { ease } from "@/components/motion/presets";
import { useMediaQuery } from "@/hooks/use-media-query";
import { links } from "./links";
import { TiaFalcon, type FalconAction, type FalconRigHandles } from "./TiaFalcon";
import {
  answerAsTia,
  buildNameGreeting,
  extractVisitorName,
  isValidVisitorName,
  welcomeReply,
  type FalconCommand,
  type QuizState,
  type TiaAction,
  type TiaReply,
} from "./tiaKnowledge";
import {
  FALCON_ASSETS,
  getArrivalGreeting,
  getAvailablePerches,
  getRightTwigPerch,
  pickBestVisiblePerch,
  pickNextFalconBehavior,
  type AmbientThought,
  type PerchPoint,
} from "./tiaRoaming";
import "./tia.css";

interface ChatMessage {
  id: number;
  role: "user" | "kaira";
  text: string;
  actions?: TiaAction[];
  suggestions?: string[];
}

interface SparkBurst {
  id: number;
  x: number;
  y: number;
}

interface FloatingFeather {
  id: number;
  x: number;
  y: number;
  drift: number;
}

interface FlightPlan {
  p0x: number;
  p0y: number;
  p1x: number;
  p1y: number;
  p2x: number;
  p2y: number;
  p3x: number;
  p3y: number;
  startAt: number;
  duration: number;
  mode: "soar" | "dive";
  landPerch: PerchPoint | "drawer" | null;
  fireflyTarget?: { x: number; y: number };
}

const NAME_STORAGE_KEY = "kaira_visitor_name";
const TALON_OFFSET_RATIO = 0.445;
const SCROLL_STOP_MS = 1350; // Wait 1-2s on the branch before flying to the active section's perch!

const initialMessage: ChatMessage = {
  id: 1,
  role: "kaira",
  ...welcomeReply,
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function getSizes() {
  const compact = window.innerWidth < 640;
  return {
    perch: compact ? 62 : 72,
    fly: compact ? 82 : 94,
  };
}

function surfaceToBodyY(surfaceY: number) {
  return surfaceY - getSizes().perch * TALON_OFFSET_RATIO;
}

function isMobileOrTouch() {
  return window.innerWidth < 640 || window.matchMedia("(pointer: coarse)").matches;
}

function getDrawerLayout() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const compact = w < 640;
  const margin = compact ? 10 : 20;
  const width = compact ? Math.min(312, w - margin * 2) : Math.min(384, w - margin * 2);
  const height = compact
    ? Math.min(320, Math.max(230, h - 148))
    : Math.min(480, Math.max(290, h - margin - 116));
  const left = compact ? Math.round(w - margin - width) : w - margin - width;
  const top = h - margin - height;
  return {
    left,
    top,
    width,
    height,
    perchX: left + width - (compact ? 54 : 74),
    perchY: top + 2,
  };
}

function cubicBezier(p0: number, p1: number, p2: number, p3: number, t: number) {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

function cubicTangent(p0: number, p1: number, p2: number, p3: number, t: number) {
  const u = 1 - t;
  return 3 * u * u * (p1 - p0) + 6 * u * t * (p2 - p1) + 3 * t * t * (p3 - p2);
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// Extra-silky acceleration + long soft landing deceleration curve.
function easeFlight(t: number) {
  if (t < 0.36) {
    const k = t / 0.36;
    return 0.34 * (k * k * (3 - 2 * k));
  }
  const k = (t - 0.36) / 0.64;
  return 0.34 + 0.66 * (1 - Math.pow(1 - k, 3.6));
}

function loadStoredName() {
  try {
    const raw = window.sessionStorage.getItem(NAME_STORAGE_KEY);
    if (!raw) return null;
    if (!isValidVisitorName(raw)) {
      window.sessionStorage.removeItem(NAME_STORAGE_KEY);
      return null;
    }
    return raw;
  } catch {
    return null;
  }
}

export const TiaAssistant = ({ introActive = false }: { introActive?: boolean } = {}) => {
  const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

  const [open, setOpen] = useState(false);
  const [flightEnabled, setFlightEnabled] = useState(true);
  const [visitorName, setVisitorName] = useState<string | null>(loadStoredName);
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    const saved = loadStoredName();
    return saved
      ? [{
        id: 1,
        role: "kaira",
        text: `Welcome back, ${saved}! Ask me anything about Anish — his experience, projects, skills, contact links, or the 15 games in his Play Zone!`,
        suggestions: welcomeReply.suggestions,
      }]
      : [initialMessage];
  });
  const [draft, setDraft] = useState("");
  const [typing, setTyping] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [petCount, setPetCount] = useState(0);

  const [perchKey, setPerchKey] = useState<string>("branch-right");
  const [action, setAction] = useState<FalconAction>("perch");
  const [smiling, setSmiling] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [firefly, setFirefly] = useState<{ x: number; y: number } | null>(null);
  const [bursts, setBursts] = useState<SparkBurst[]>([]);
  const [feathers, setFeathers] = useState<FloatingFeather[]>([]);
  const [bubble, setBubble] = useState<AmbientThought | null>(null);
  const [bounceTwig, setBounceTwig] = useState(false);
  const [anchorSnapshot, setAnchorSnapshot] = useState(() => {
    const start = getRightTwigPerch();
    return { x: start.x, y: surfaceToBodyY(start.y) };
  });
  const [viewport, setViewport] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));

  const nextId = useRef(2);
  const fxId = useRef(1);
  const replyTimer = useRef<number>();
  const copyTimer = useRef<number>();
  const bubbleTimer = useRef<number>();
  const stateTimer = useRef<number>();
  const scrollStopTimer = useRef<number>();
  const featherTimer = useRef<number>();
  const twigBounceTimer = useRef<number>();
  const lastBubbleAt = useRef(0);
  const lastLiveTargetCheck = useRef(0);
  const awaitingBranchRestRef = useRef(false);
  const lastTopicRef = useRef<string | null>(null);
  const quizRef = useRef<QuizState | null>(null);
  const trickTimer = useRef<number>();

  const initialPerch = getRightTwigPerch();
  const motionRef = useRef({
    x: initialPerch.x,
    y: surfaceToBodyY(initialPerch.y),
    bank: 0,
    targetBank: 0,
    facing: initialPerch.facing as 1 | -1,
    facingScale: initialPerch.facing as number,
    size: getSizes().perch,
    targetSize: getSizes().perch,
    wingPhase: 0,
    flapBlend: 0,
    airBlend: 0,
    settleDip: 0,
    bobPhase: 0,
    lastWakeAt: 0,
  });

  const rigRef = useRef<FalconRigHandles>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const wakeLayerRef = useRef<HTMLDivElement>(null);
  const botRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);

  const perchKeyRef = useRef<string | null>(perchKey);
  const actionRef = useRef<FalconAction>(action);
  const openRef = useRef(open);
  const hoveredRef = useRef(hovered);
  const visitorNameRef = useRef<string | null>(visitorName);
  const flightRef = useRef<FlightPlan | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);

  perchKeyRef.current = perchKey;
  actionRef.current = action;
  openRef.current = open;
  hoveredRef.current = hovered;
  visitorNameRef.current = visitorName;

  const canFly = flightEnabled && !reducedMotion;

  // Initial placement (all falcon sprites are already preloaded & decoded by usePortfolioStartup).
  const applyTransform = useCallback((
    x: number,
    y: number,
    bank: number,
    facingScale: number,
    size: number,
    settleDip: number,
  ) => {
    if (wrapRef.current) {
      wrapRef.current.style.transform =
        `translate3d(${(x - size / 2).toFixed(2)}px, ${(y - size / 2 + settleDip).toFixed(2)}px, 0)`;
      wrapRef.current.style.width = `${size.toFixed(1)}px`;
      wrapRef.current.style.height = `${size.toFixed(1)}px`;
    }
    if (tiltRef.current) {
      const clampedScale = Math.abs(facingScale) < 0.2 ? (facingScale >= 0 ? 0.2 : -0.2) : facingScale;
      tiltRef.current.style.transform = `rotate(${bank.toFixed(2)}deg) scaleX(${clampedScale.toFixed(3)})`;
    }
  }, []);

  const spawnWakeDot = useCallback((x: number, y: number, dive: boolean) => {
    const layer = wakeLayerRef.current;
    if (!layer || reducedMotion) return;
    const dot = document.createElement("span");
    dot.className = dive ? "tia-wake-dot is-dive" : "tia-wake-dot";
    dot.style.left = `${x.toFixed(1)}px`;
    dot.style.top = `${y.toFixed(1)}px`;
    layer.appendChild(dot);
    window.setTimeout(() => dot.remove(), dive ? 460 : 620);
  }, [reducedMotion]);

  const spawnBurst = useCallback((x: number, y: number) => {
    if (reducedMotion) return;
    const id = fxId.current++;
    setBursts((prev) => [...prev.slice(-4), { id, x, y }]);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((item) => item.id !== id));
    }, 750);
  }, [reducedMotion]);

  const dropFeather = useCallback((x: number, y: number) => {
    if (reducedMotion) return;
    const id = fxId.current++;
    const drift = (Math.random() - 0.5) * 58;
    setFeathers((prev) => [...prev.slice(-3), { id, x, y, drift }]);
    window.setTimeout(() => {
      setFeathers((prev) => prev.filter((item) => item.id !== id));
    }, 2400);
  }, [reducedMotion]);

  const triggerTwigBounce = useCallback(() => {
    setBounceTwig(true);
    window.clearTimeout(twigBounceTimer.current);
    twigBounceTimer.current = window.setTimeout(() => setBounceTwig(false), 500);
  }, []);

  const showThought = useCallback((thought: AmbientThought, duration = 5200, force = false) => {
    if (openRef.current) return;
    const now = performance.now();
    if (!force && now - lastBubbleAt.current < 10_000) return;
    lastBubbleAt.current = now;
    setAnchorSnapshot({ x: motionRef.current.x, y: motionRef.current.y });
    setBubble(thought);
    window.clearTimeout(bubbleTimer.current);
    bubbleTimer.current = window.setTimeout(() => setBubble(null), duration);
  }, []);

  const syncAnchorSnapshot = useCallback(() => {
    setAnchorSnapshot({ x: motionRef.current.x, y: motionRef.current.y });
  }, []);

  const startFlight = useCallback((
    toBodyX: number,
    toBodyY: number,
    options: {
      duration: number;
      mode?: "soar" | "dive";
      landPerch?: PerchPoint | "drawer" | null;
      fireflyTarget?: { x: number; y: number };
    },
  ) => {
    const m = motionRef.current;
    const mode = options.mode ?? "soar";
    const dx = toBodyX - m.x;
    const dy = toBodyY - m.y;
    const dist = Math.hypot(dx, dy);
    const arcLift = mode === "dive"
      ? 24
      : clamp(dist * 0.16 + 38, 44, 118);
    const highY = clamp(Math.min(m.y, toBodyY) - arcLift, 54, window.innerHeight - 110);

    flightRef.current = {
      p0x: m.x,
      p0y: m.y,
      p1x: m.x + dx * 0.30,
      p1y: highY,
      p2x: toBodyX - dx * 0.18,
      p2y: mode === "dive" ? toBodyY - 22 : Math.min(highY + 22, toBodyY - 28),
      p3x: toBodyX,
      p3y: toBodyY,
      startAt: performance.now(),
      duration: options.duration,
      mode,
      landPerch: options.landPerch ?? null,
      fireflyTarget: options.fireflyTarget,
    };

    m.targetSize = getSizes().fly;
    perchKeyRef.current = null;
    setPerchKey(null);
    setBubble(null);
    setAction(mode === "dive" ? "dive" : "soar");
  }, []);

  const flyToPoint = useCallback((perch: PerchPoint, duration?: number) => {
    setFirefly(null);
    const dist = Math.hypot(perch.x - motionRef.current.x, surfaceToBodyY(perch.y) - motionRef.current.y);
    const autoDuration = duration ?? clamp(950 + dist * 2.2, 1150, 2350);
    startFlight(perch.x, surfaceToBodyY(perch.y), { duration: autoDuration, mode: "soar", landPerch: perch });
  }, [startFlight]);

  const flyToDrawer = useCallback(() => {
    const d = getDrawerLayout();
    const targetY = surfaceToBodyY(d.perchY);
    setFirefly(null);
    if (!canFly) {
      const m = motionRef.current;
      m.x = d.perchX;
      m.y = targetY;
      m.facing = -1;
      m.facingScale = -1;
      m.airBlend = 0;
      m.size = getSizes().perch;
      m.targetSize = getSizes().perch;
      applyTransform(m.x, m.y, 0, m.facingScale, m.size, 0);
      rigRef.current?.setPose(0, 0);
      setPerchKey("drawer");
      setAction("perch");
      setSmiling(true);
      syncAnchorSnapshot();
      return;
    }
    startFlight(d.perchX, targetY, { duration: 1250, mode: "soar", landPerch: "drawer" });
  }, [canFly, applyTransform, startFlight, syncAnchorSnapshot]);

  // Wait until the intro finishes fading before popping Kaira's welcome greeting!
  useEffect(() => {
    const m = motionRef.current;
    applyTransform(m.x, m.y, 0, m.facingScale, m.size, 0);
    rigRef.current?.setPose(0, 0);
  }, [applyTransform]);

  useEffect(() => {
    if (introActive) return;
    const timer = window.setTimeout(() => {
      setSmiling(true);
      showThought(getArrivalGreeting(getRightTwigPerch(), visitorNameRef.current, true), 6200, true);
    }, 380);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [introActive]);

  useEffect(() => () => {
    window.clearTimeout(replyTimer.current);
    window.clearTimeout(copyTimer.current);
    window.clearTimeout(bubbleTimer.current);
    window.clearTimeout(stateTimer.current);
    window.clearTimeout(scrollStopTimer.current);
    window.clearTimeout(featherTimer.current);
    window.clearTimeout(twigBounceTimer.current);
    window.clearTimeout(trickTimer.current);
  }, []);

  const scheduleSectionPerch = useCallback((delay = SCROLL_STOP_MS) => {
    window.clearTimeout(scrollStopTimer.current);
    scrollStopTimer.current = window.setTimeout(() => {
      if (openRef.current || hoveredRef.current || actionRef.current === "dragged" || !canFly) return;
      if (flightRef.current) return;
      const best = pickBestVisiblePerch();
      if (best.isRightTwig) return;
      if (perchKeyRef.current === best.key) return;
      flyToPoint(best);
    }, delay);
  }, [canFly, flyToPoint]);

  // Track scroll: smoothly fly back to twig while scrolling; wait 1-2s AFTER landing before moving to active section!
  useEffect(() => {
    const syncWhileScrolling = () => {
      if (actionRef.current === "dragged" || openRef.current) return;

      window.clearTimeout(bubbleTimer.current);
      setBubble(null);
      window.clearTimeout(scrollStopTimer.current);

      if (!canFly) return;

      const onLandmark = perchKeyRef.current && perchKeyRef.current !== "branch-right" && perchKeyRef.current !== "drawer";
      const flyingToLandmark =
        flightRef.current?.landPerch &&
        flightRef.current.landPerch !== "drawer" &&
        !flightRef.current.landPerch.isRightTwig;
      const flyingToTwig =
        flightRef.current?.landPerch &&
        flightRef.current.landPerch !== "drawer" &&
        flightRef.current.landPerch.isRightTwig;

      if (onLandmark || flyingToLandmark) {
        awaitingBranchRestRef.current = true;
        flyToPoint(getRightTwigPerch());
        return;
      }

      if (flyingToTwig) {
        // Still gliding back home — countdown starts once she lands on the branch.
        awaitingBranchRestRef.current = true;
        return;
      }

      // Already sitting calmly on the branch: start the 1-2s countdown for the active section.
      awaitingBranchRestRef.current = false;
      scheduleSectionPerch(SCROLL_STOP_MS);
    };

    const onResize = () => {
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      const m = motionRef.current;
      if (perchKeyRef.current === "drawer") {
        const d = getDrawerLayout();
        m.x = d.perchX;
        m.y = surfaceToBodyY(d.perchY);
      } else if (perchKeyRef.current === "branch-right") {
        const twig = getRightTwigPerch();
        m.x = twig.x;
        m.y = surfaceToBodyY(twig.y);
      } else if (perchKeyRef.current && !flightRef.current) {
        const found = getAvailablePerches().find((p) => p.key === perchKeyRef.current);
        if (found) {
          m.x = found.x;
          m.y = surfaceToBodyY(found.y);
        }
      }
      applyTransform(m.x, m.y, 0, m.facingScale, m.size, 0);
      syncAnchorSnapshot();
    };

    window.addEventListener("scroll", syncWhileScrolling, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("scroll", syncWhileScrolling);
      window.removeEventListener("resize", onResize);
    };
  }, [applyTransform, syncAnchorSnapshot, canFly, flyToPoint, scheduleSectionPerch]);

  // Unified 60–120fps flight engine with live target tracking & zero-pop flare landing!
  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.035, Math.max(0.001, (now - last) / 1000));
      last = now;
      const m = motionRef.current;
      const plan = flightRef.current;
      const sizes = getSizes();

      if (plan && actionRef.current !== "dragged") {
        // Throttle live DOM rect checks (~every 100ms) instead of querying every frame — huge win on older phones!
        if (now - lastLiveTargetCheck.current > 100) {
          lastLiveTargetCheck.current = now;
          if (plan.landPerch === "drawer") {
            const d = getDrawerLayout();
            plan.p3x = d.perchX;
            plan.p3y = surfaceToBodyY(d.perchY);
          } else if (plan.landPerch && !plan.landPerch.isRightTwig) {
            const live = getAvailablePerches().find((p) => p.key === (plan.landPerch as PerchPoint).key);
            if (live) {
              plan.p3x = live.x;
              plan.p3y = surfaceToBodyY(live.y);
            }
          } else if (plan.landPerch?.isRightTwig) {
            const twig = getRightTwigPerch();
            plan.p3x = twig.x;
            plan.p3y = surfaceToBodyY(twig.y);
          }
        }

        const rawT = clamp((now - plan.startAt) / plan.duration, 0, 1);
        const t = plan.mode === "dive" ? Math.pow(rawT, 1.7) : easeFlight(rawT);

        const bx = cubicBezier(plan.p0x, plan.p1x, plan.p2x, plan.p3x, t);
        const by = cubicBezier(plan.p0y, plan.p1y, plan.p2y, plan.p3y, t);

        const vx = cubicTangent(plan.p0x, plan.p1x, plan.p2x, plan.p3x, t);
        const vy = cubicTangent(plan.p0y, plan.p1y, plan.p2y, plan.p3y, t);

        if (Math.abs(vx) > 6 && rawT < 0.78) {
          m.facing = vx >= 0 ? 1 : -1;
        } else if (plan.landPerch && rawT >= 0.78) {
          m.facing = plan.landPerch === "drawer" ? -1 : plan.landPerch.facing;
        }

        // Seamless crossfade: 0->1 takeoff (0..0.14), 1 cruising, 1->0 flare landing (0.66..0.99)!
        const takeoffFade = smoothstep(0, 0.14, rawT);
        const landingFade = plan.landPerch ? 1 - smoothstep(0.66, 0.99, rawT) : 1;
        m.airBlend = takeoffFade * landingFade;
        m.targetSize = sizes.perch + m.airBlend * (sizes.fly - sizes.perch);

        const pitch = clamp(Math.atan2(vy, Math.abs(vx) + 60) * (180 / Math.PI) * 0.25, -13, 15);
        m.targetBank = (m.facing === 1 ? pitch : -pitch) * landingFade;

        const descending = vy > 18;
        let wingLift = 0;
        if (plan.mode === "dive" || descending || rawT > 0.68) {
          m.flapBlend += (1 - m.flapBlend) * (1 - Math.exp(-9 * dt));
        } else {
          const isMidCrest = rawT > 0.36 && rawT < 0.64;
          if (isMidCrest) {
            m.flapBlend += (1 - m.flapBlend) * (1 - Math.exp(-8 * dt));
          } else {
            m.wingPhase += dt * 10.2;
            const s = Math.sin(m.wingPhase);
            m.flapBlend = (s + 1) * 0.5;
            wingLift = -s * 2.6 * m.airBlend;
          }
        }

        m.x = bx;
        m.y = by + wingLift;

        if (m.airBlend > 0.55 && now - m.lastWakeAt > (plan.mode === "dive" ? 36 : 96)) {
          m.lastWakeAt = now;
          spawnWakeDot(m.x - m.facing * 16, m.y + 4, plan.mode === "dive");
        }

        if (rawT >= 1) {
          const landedOn = plan.landPerch;
          const caughtSpark = Boolean(plan.fireflyTarget);
          flightRef.current = null;
          m.targetBank = 0;

          if (caughtSpark) {
            setFirefly(null);
            spawnBurst(m.x, m.y);
            syncAnchorSnapshot();
            if (openRef.current) {
              flyToDrawer();
            } else {
              flyToPoint(pickBestVisiblePerch(), 1550);
            }
          } else if (landedOn === "drawer") {
            m.airBlend = 0;
            m.targetSize = sizes.perch;
            m.settleDip = 1.4;
            setPerchKey("drawer");
            setAction("perch");
            setSmiling(true);
            syncAnchorSnapshot();
          } else if (landedOn) {
            m.airBlend = 0;
            m.targetSize = sizes.perch;
            m.settleDip = 1.4;
            setPerchKey(landedOn.key);
            setAction("perch");
            setSmiling(true);
            if (landedOn.isRightTwig) {
              triggerTwigBounce();
              // Now that she's settled on her branch, wait 1-2s before flying to the active section's landmark!
              if (awaitingBranchRestRef.current) {
                awaitingBranchRestRef.current = false;
                scheduleSectionPerch(SCROLL_STOP_MS);
              }
            }
            syncAnchorSnapshot();
            if (!openRef.current && !landedOn.isRightTwig) {
              showThought(getArrivalGreeting(landedOn, visitorNameRef.current, false), 5200, true);
            }
          } else {
            // Never stall mid-air — always land gracefully on a visible perch!
            flyToPoint(pickBestVisiblePerch(), 1450);
          }
        }
      } else if (actionRef.current === "dragged") {
        m.airBlend += (1 - m.airBlend) * (1 - Math.exp(-12 * dt));
        m.targetSize = sizes.fly;
        m.wingPhase += dt * 13.5;
        m.flapBlend = (Math.sin(m.wingPhase) + 1) * 0.5;
      } else {
        m.airBlend += (0 - m.airBlend) * (1 - Math.exp(-12 * dt));
        m.targetSize = sizes.perch;
        m.targetBank = 0;
        // Throttle perched DOM rect checks (~10Hz) to avoid layout thrashing on older phones.
        if (
          now - lastLiveTargetCheck.current > 100 &&
          perchKeyRef.current &&
          perchKeyRef.current !== "branch-right" &&
          perchKeyRef.current !== "drawer"
        ) {
          lastLiveTargetCheck.current = now;
          const live = getAvailablePerches().find((p) => p.key === perchKeyRef.current);
          if (live) {
            const targetY = surfaceToBodyY(live.y);
            const track = 1 - Math.exp(-14 * dt);
            m.x += (live.x - m.x) * track;
            m.y += (targetY - m.y) * track;
          }
        }
      }

      const dampBank = 1 - Math.exp(-10 * dt);
      const dampTurn = 1 - Math.exp(-9.5 * dt);
      const dampSize = 1 - Math.exp(-12 * dt);
      const dampDip = 1 - Math.exp(-10 * dt);

      m.bank += (m.targetBank - m.bank) * dampBank;
      m.facingScale += (m.facing - m.facingScale) * dampTurn;
      m.size += (m.targetSize - m.size) * dampSize;
      m.settleDip += (0 - m.settleDip) * dampDip;

      applyTransform(m.x, m.y, m.bank, m.facingScale, m.size, m.settleDip);
      rigRef.current?.setPose(m.flapBlend, m.airBlend);

      raf = window.requestAnimationFrame(tick);
    };

    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [applyTransform, spawnWakeDot, spawnBurst, syncAnchorSnapshot, showThought, flyToPoint, flyToDrawer, triggerTwigBounce, scheduleSectionPerch]);

  // Calm idle behaviors when staying on the same section (never steals focus from scroll-stop landings).
  useEffect(() => {
    if (!canFly || open || hovered || action === "dragged") {
      window.clearTimeout(stateTimer.current);
      if (!canFly && action !== "dragged" && !open) {
        flightRef.current = null;
        setFirefly(null);
        const home = getRightTwigPerch();
        const m = motionRef.current;
        m.x = home.x;
        m.y = surfaceToBodyY(home.y);
        m.facing = home.facing;
        m.facingScale = home.facing;
        m.airBlend = 0;
        m.size = getSizes().perch;
        m.targetSize = getSizes().perch;
        m.bank = 0;
        m.targetBank = 0;
        applyTransform(m.x, m.y, 0, m.facingScale, m.size, 0);
        rigRef.current?.setPose(0, 0);
        setPerchKey(home.key);
        setAction("perch");
        syncAnchorSnapshot();
      }
      return;
    }

    const schedule = (delay: number) => {
      window.clearTimeout(stateTimer.current);
      stateTimer.current = window.setTimeout(() => {
        if (flightRef.current) {
          schedule(1500);
          return;
        }

        const next = pickNextFalconBehavior(actionRef.current);
        const w = window.innerWidth;
        const h = window.innerHeight;

        if (next.kind === "fly-to-perch") {
          const perches = getAvailablePerches().filter((p) => p.key !== perchKeyRef.current);
          const pick = perches[Math.floor(Math.random() * perches.length)] ?? getRightTwigPerch();
          flyToPoint(pick);
          schedule(14_000 + Math.random() * 4500);
          return;
        }

        if (next.kind === "dive") {
          const targetX = clamp(140 + Math.random() * (w - 280), 96, w - 96);
          const targetY = clamp(160 + Math.random() * (h - 260), 130, h - 110);
          setFirefly({ x: targetX, y: targetY });
          window.setTimeout(() => {
            if (openRef.current || actionRef.current === "dragged" || !canFly) return;
            startFlight(targetX, targetY, {
              duration: 940,
              mode: "dive",
              fireflyTarget: { x: targetX, y: targetY },
            });
          }, 420);
          schedule(14_000 + Math.random() * 4000);
          return;
        }

        if (next.kind === "preen") {
          setAction("preen");
          setSmiling(true);
          window.clearTimeout(featherTimer.current);
          featherTimer.current = window.setTimeout(() => {
            dropFeather(motionRef.current.x, motionRef.current.y - 6);
          }, 680);
        } else if (next.kind === "scan") {
          setAction("scan");
          setSmiling(true);
        } else if (next.kind === "nap") {
          setAction("nap");
        } else {
          setAction("perch");
          setSmiling(true);
        }

        schedule(next.duration);
      }, delay);
    };

    schedule(9500 + Math.random() * 3000);
    return () => window.clearTimeout(stateTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canFly, open, hovered, action === "dragged"]);

  useEffect(() => {
    if (!open) return;
    setBubble(null);
    setFirefly(null);
    window.clearTimeout(scrollStopTimer.current);
    flyToDrawer();
    const focusTimer = isMobileOrTouch()
      ? undefined
      : window.setTimeout(() => inputRef.current?.focus(), 100);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      closePanel();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      if (focusTimer !== undefined) window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", onKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const rows = container.querySelectorAll<HTMLElement>(".tia-msg-row");
    const lastRow = rows[rows.length - 1];
    const targetTop = lastRow && lastRow.offsetHeight > container.clientHeight * 0.65
      ? Math.max(0, lastRow.offsetTop - 12)
      : container.scrollHeight;
    container.scrollTo({
      top: targetTop,
      behavior: reducedMotion ? "instant" : "smooth",
    });
  }, [messages, typing, open, reducedMotion]);

  const openChatWithPrompt = (prompt?: string) => {
    setBubble(null);
    setSmiling(true);
    setOpen(true);
    if (prompt) window.setTimeout(() => ask(prompt, true), 140);
  };

  const closePanel = () => {
    setOpen(false);
    if (canFly && perchKeyRef.current === "drawer") {
      flyToPoint(pickBestVisiblePerch(), 1550);
    }
    botRef.current?.focus();
  };

  const resetChat = () => {
    window.clearTimeout(replyTimer.current);
    lastTopicRef.current = null;
    quizRef.current = null;
    setTyping(false);
    setMessages([
      visitorName
        ? {
          id: nextId.current++,
          role: "kaira",
          text: `Fresh start, ${visitorName}! What would you like to know about Anish or his Play Zone?`,
          suggestions: welcomeReply.suggestions,
        }
        : { ...initialMessage, id: nextId.current++ },
    ]);
    if (!isMobileOrTouch()) inputRef.current?.focus();
  };

  const runFalconCommand = (command: FalconCommand) => {
    window.clearTimeout(trickTimer.current);
    const m = motionRef.current;

    if (command === "sleep") {
      flightRef.current = null;
      setFirefly(null);
      setSmiling(false);
      setAction("nap");
      return;
    }

    if (command === "wake") {
      setAction("perch");
      setSmiling(true);
      spawnBurst(m.x, m.y - 6);
      return;
    }

    if (command === "preen") {
      setAction("preen");
      setSmiling(true);
      dropFeather(m.x, m.y - 6);
      trickTimer.current = window.setTimeout(() => {
        if (!flightRef.current && actionRef.current === "preen") setAction("perch");
      }, 2200);
      return;
    }

    if (!canFly) return;

    if (command === "dive") {
      const targetX = clamp(openRef.current ? getDrawerLayout().left - 78 : m.x - 160, 76, window.innerWidth - 76);
      const targetY = clamp(openRef.current ? getDrawerLayout().top + 110 : m.y + 80, 110, window.innerHeight - 100);
      setFirefly({ x: targetX, y: targetY });
      trickTimer.current = window.setTimeout(() => {
        if (!canFly || actionRef.current === "dragged") return;
        startFlight(targetX, targetY, {
          duration: 920,
          mode: "dive",
          fireflyTarget: { x: targetX, y: targetY },
        });
      }, 280);
      return;
    }

    if (command === "fly") {
      const lapX = clamp(m.x > window.innerWidth * 0.5 ? m.x - 240 : m.x + 240, 86, window.innerWidth - 86);
      const lapY = clamp(m.y - 110, 88, window.innerHeight - 120);
      startFlight(lapX, lapY, { duration: 1050, mode: "soar", landPerch: null });
      trickTimer.current = window.setTimeout(() => {
        if (!canFly || actionRef.current === "dragged") return;
        if (openRef.current) flyToDrawer();
        else flyToPoint(pickBestVisiblePerch(), 1350);
      }, 980);
    }
  };

  const pushKairaReply = (reply: TiaReply) => {
    if (reply.topic) lastTopicRef.current = reply.topic;
    if (reply.quiz !== undefined) quizRef.current = reply.quiz;
    setMessages((prev) => [...prev, { id: nextId.current++, role: "kaira", ...reply }]);
    if (reply.command) {
      runFalconCommand(reply.command);
    } else if (!reducedMotion && (reply.mood === "happy" || reply.mood === "proud")) {
      setSmiling(true);
      spawnBurst(motionRef.current.x, motionRef.current.y - 6);
    }
  };

  const ask = (rawText: string, fromChip = false) => {
    const question = rawText.trim();
    if (!question) return;

    window.clearTimeout(replyTimer.current);
    setMessages((prev) => [...prev, { id: nextId.current++, role: "user", text: question }]);
    setDraft("");

    const lastKaira = [...messages].reverse().find((m) => m.role === "kaira");
    const awaitingName = !fromChip && !quizRef.current && !visitorName && Boolean(lastKaira?.text.toLowerCase().includes("what's your name"));
    const detectedName = fromChip || quizRef.current ? null : extractVisitorName(question, awaitingName);

    let reply: TiaReply;
    if (detectedName) {
      setVisitorName(detectedName);
      visitorNameRef.current = detectedName;
      try {
        window.sessionStorage.setItem(NAME_STORAGE_KEY, detectedName);
      } catch {
        // ignore storage errors
      }
      reply = buildNameGreeting(detectedName);
    } else {
      reply = answerAsTia(question, {
        visitorName: visitorNameRef.current,
        lastTopic: lastTopicRef.current,
        quiz: quizRef.current,
      });
    }

    if (reducedMotion) {
      pushKairaReply(reply);
      return;
    }

    setTyping(true);
    replyTimer.current = window.setTimeout(() => {
      setTyping(false);
      pushKairaReply(reply);
    }, 300);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    ask(draft);
  };

  const petKaira = () => {
    if (typing) return;
    const prefix = visitorName ? `${visitorName}, ` : "";
    const lines = [
      `*ruffles feathers happily* Kree! Thanks for the pets${visitorName ? `, ${visitorName}` : ""}!`,
      `*soft cheerful chirp* ${prefix}ask me about QueueCTL, ENTNT, or the 15 Play Zone games!`,
      `*smooths wing feathers* That feels lovely! What else about Anish?`,
    ];
    setPetCount((count) => count + 1);
    setSmiling(true);
    dropFeather(motionRef.current.x, motionRef.current.y - 6);
    pushKairaReply({
      text: lines[petCount % lines.length],
      mood: "happy",
      suggestions: ["What's in the Play Zone?", "Tell me about his projects"],
    });
  };

  const copyEmail = async () => {
    window.clearTimeout(copyTimer.current);
    try {
      await navigator.clipboard.writeText(links.email);
      setCopiedEmail(true);
      copyTimer.current = window.setTimeout(() => setCopiedEmail(false), 1800);
    } catch {
      pushKairaReply({
        text: `You can copy Anish's email here: ${links.email}`,
        mood: "curious",
        actions: [{ label: "Open mail app", href: `mailto:${links.email}` }],
      });
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setBubble(null);
    setFirefly(null);
    window.clearTimeout(scrollStopTimer.current);
    dragRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: motionRef.current.x,
      startY: motionRef.current.y,
      moved: false,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startClientX;
    const dy = event.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dx, dy) > 7) {
      drag.moved = true;
      flightRef.current = null;
      setPerchKey(null);
      setAction("dragged");
    }
    if (!drag.moved) return;
    const m = motionRef.current;
    m.x = clamp(drag.startX + dx, 42, window.innerWidth - 42);
    m.y = clamp(drag.startY + dy, 64, window.innerHeight - 44);
    m.targetBank = clamp(dx * 0.08, -14, 14);
    if (Math.abs(dx) > 4) m.facing = dx >= 0 ? 1 : -1;
  };

  const onPointerUp = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    dragRef.current = null;

    if (!drag.moved) {
      if (open) closePanel();
      else {
        openChatWithPrompt();
        spawnBurst(motionRef.current.x, motionRef.current.y - 6);
      }
      return;
    }

    syncAnchorSnapshot();
    if (open) {
      flyToDrawer();
    } else if (canFly) {
      const perches = getAvailablePerches();
      const nearest = perches.reduce((best, p) =>
        Math.hypot(p.x - motionRef.current.x, surfaceToBodyY(p.y) - motionRef.current.y) <
        Math.hypot(best.x - motionRef.current.x, surfaceToBodyY(best.y) - motionRef.current.y)
          ? p
          : best,
      );
      flyToPoint(nearest);
    }
  };

  const latestKairaId = [...messages].reverse().find((msg) => msg.role === "kaira")?.id;
  const compact = viewport.w < 640;
  const rightTwig = getRightTwigPerch();
  const drawer = getDrawerLayout();

  const bubbleBeside = !compact && anchorSnapshot.y < 145 && anchorSnapshot.x < viewport.w * 0.65;
  const bubbleBelow = !bubbleBeside && anchorSnapshot.y < 145;
  const bubbleAlign = bubbleBeside ? "is-beside" : "";

  useLayoutEffect(() => {
    const el = bubbleRef.current;
    if (!el || !bubble || bubbleBeside) return;
    const width = el.offsetWidth;
    const half = width / 2;
    const pad = 12;
    const kairaX = motionRef.current.x;
    let shift = 0;
    if (kairaX + half > window.innerWidth - pad) {
      shift = window.innerWidth - pad - (kairaX + half);
    } else if (kairaX - half < pad) {
      shift = pad - (kairaX - half);
    }
    el.style.setProperty("--bubble-shift-x", `${shift.toFixed(1)}px`);
  }, [bubble, anchorSnapshot.x, anchorSnapshot.y, viewport.w, bubbleBeside]);

  return (
    <div className="tia-stage" aria-live="off">
      <div ref={wakeLayerRef} className="tia-wake-layer" aria-hidden="true" />

      <svg
        className={`tia-branch tia-branch-right ${compact ? "is-compact" : ""} ${bounceTwig ? "is-bounce" : ""}`}
        style={{ top: `${rightTwig.y - 11}px` }}
        viewBox="0 0 92 32"
        aria-hidden="true"
      >
        <path d="M96 15 C70 14, 44 10.5, 6 12.5" fill="none" stroke="#463529" strokeWidth="5.2" strokeLinecap="round" />
        <path d="M96 13.8 C70 12.8, 44 9.4, 7 11.4" fill="none" stroke="#85654c" strokeWidth="1.9" strokeLinecap="round" />
        <path d="M64 12 C57 17, 49 21, 43 22.5" fill="none" stroke="#463529" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M46 21.5 C39 18, 35 22, 41 26 C45 26, 47 24, 46 21.5 Z" fill="#6b9668" stroke="#23252c" strokeWidth="1.2" />
        <path d="M74 12 C76 5.5, 70 3.5, 67 8.5 C68 11.5, 72 12, 74 12 Z" fill="#8ab37f" stroke="#23252c" strokeWidth="1.1" />
        <path d="M24 11.5 C21 5.5, 15 4.5, 14 9 C17 11.5, 21 12, 24 11.5 Z" fill="#77a372" stroke="#23252c" strokeWidth="1.1" />
      </svg>

      {firefly && (
        <div
          className="tia-firefly"
          style={{ left: `${firefly.x}px`, top: `${firefly.y}px` }}
          aria-hidden="true"
        />
      )}

      {feathers.map((feather) => (
        <span
          key={feather.id}
          className="tia-feather"
          style={{
            left: `${feather.x}px`,
            top: `${feather.y}px`,
            "--feather-drift": `${feather.drift}px`,
          } as CSSProperties}
          aria-hidden="true"
        />
      ))}

      {bursts.map((burst) => (
        <div
          key={burst.id}
          className="tia-burst"
          style={{ left: `${burst.x}px`, top: `${burst.y}px` }}
          aria-hidden="true"
        >
          <span /><span /><span /><span /><span /><span />
        </div>
      ))}

      <AnimatePresence>
        {open && (
          <motion.section
            className="tia-panel"
            style={{
              left: `${drawer.left}px`,
              top: `${drawer.top}px`,
              width: `${drawer.width}px`,
              height: `${drawer.height}px`,
            }}
            role="dialog"
            aria-modal="false"
            aria-label="Chat with Kaira"
            initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.96 }}
            animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.96 }}
            transition={{ duration: reducedMotion ? 0.14 : 0.24, ease }}
          >
            <header className="tia-header">
              <div className="tia-identity">
                <button
                  type="button"
                  className="tia-avatar-button"
                  onClick={petKaira}
                  aria-label="Pet Kaira"
                  title="Pet Kaira"
                >
                  <img src={FALCON_ASSETS.avatar} alt="" draggable={false} />
                  <span className="tia-online-dot" aria-hidden="true" />
                </button>
                <div className="tia-title-wrap">
                  <h2>Kaira</h2>
                  <p>{visitorName ? `Chatting with ${visitorName}` : "Anish's falcon guide"}</p>
                </div>
              </div>
              <div className="tia-header-actions">
                <button
                  type="button"
                  className="tia-icon-btn"
                  onClick={() => setFlightEnabled((prev) => !prev)}
                  aria-label={flightEnabled ? "Pause Kaira flying" : "Let Kaira fly"}
                  title={flightEnabled ? "Pause flight" : "Let Kaira fly"}
                >
                  {flightEnabled ? <Pause size={14} /> : <Play size={14} />}
                </button>
                <button
                  type="button"
                  className="tia-icon-btn"
                  onClick={resetChat}
                  aria-label="Reset conversation"
                  title="Reset conversation"
                >
                  <RotateCcw size={14} />
                </button>
                <button
                  type="button"
                  className="tia-icon-btn"
                  onClick={closePanel}
                  aria-label="Close chat with Kaira"
                  title="Close"
                >
                  <X size={17} />
                </button>
              </div>
            </header>

            <div
              ref={scrollRef}
              className="tia-messages"
              aria-live="polite"
              aria-relevant="additions"
            >
              {messages.map((message) => (
                <div key={message.id} className="tia-msg-row" data-role={message.role}>
                  <div className="tia-bubble">{message.text}</div>

                  {message.actions && message.actions.length > 0 && (
                    <div className="tia-actions">
                      {message.actions.map((actionItem) => {
                        if (actionItem.copyEmail) {
                          return (
                            <button
                              key={actionItem.label}
                              type="button"
                              className="tia-action-btn"
                              onClick={copyEmail}
                            >
                              {copiedEmail ? <Check size={12} aria-hidden="true" /> : <Copy size={12} aria-hidden="true" />}
                              {copiedEmail ? "Copied!" : actionItem.label}
                            </button>
                          );
                        }
                        if (!actionItem.href) return null;
                        return (
                          <a
                            key={actionItem.label}
                            className="tia-action-btn"
                            href={actionItem.href}
                            target={actionItem.external ? "_blank" : undefined}
                            rel={actionItem.external ? "noopener noreferrer" : undefined}
                            onClick={() => {
                              if (!actionItem.external && actionItem.href?.startsWith("#") && window.innerWidth < 640) {
                                setOpen(false);
                              }
                            }}
                          >
                            {actionItem.label}
                            {actionItem.external && <ArrowUpRight size={12} aria-hidden="true" />}
                          </a>
                        );
                      })}
                    </div>
                  )}

                  {!typing && message.id === latestKairaId && message.suggestions && message.suggestions.length > 0 && (
                    <div className="tia-suggestions">
                      {message.suggestions.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          className="tia-chip"
                          onClick={() => ask(prompt, true)}
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {typing && (
                <div className="tia-msg-row" data-role="kaira" aria-label="Kaira is thinking">
                  <div className="tia-typing">
                    <span /><span /><span />
                  </div>
                </div>
              )}
            </div>

            <form className="tia-form" onSubmit={handleSubmit}>
              <input
                ref={inputRef}
                type="text"
                className="tia-input"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                placeholder={visitorName ? "Ask Kaira about Anish..." : "Type your name or ask Kaira..."}
                aria-label="Ask Kaira a question"
                autoComplete="off"
                maxLength={240}
              />
              <button
                type="submit"
                className="tia-send"
                disabled={!draft.trim() || typing}
                aria-label="Send message"
              >
                <Send size={15} />
              </button>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      <div ref={wrapRef} className="tia-falcon-wrap">
        <AnimatePresence>
          {bubble && !open && action !== "dragged" && (
            <div
              ref={bubbleRef}
              className={`tia-thought-wrap ${bubbleAlign} ${bubbleBelow ? "is-below" : ""}`}
            >
              <motion.button
                type="button"
                className={`tia-thought ${bubbleBelow ? "is-below" : ""}`}
                onClick={() => openChatWithPrompt(bubble.prompt)}
                initial={reducedMotion ? { opacity: 0 } : { opacity: 0, y: bubbleBelow ? -6 : 6, scale: 0.92 }}
                animate={reducedMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                exit={reducedMotion ? { opacity: 0 } : { opacity: 0, y: bubbleBelow ? -4 : 4, scale: 0.92 }}
                transition={{ duration: 0.2 }}
              >
                {bubble.text}
              </motion.button>
            </div>
          )}
        </AnimatePresence>

        {action === "nap" && (
          <div className="tia-zzz" aria-hidden="true">
            <span>z</span><span>Z</span><span>z</span>
          </div>
        )}

        <div
          ref={botRef}
          className="tia-actor"
          role="button"
          tabIndex={0}
          aria-expanded={open}
          aria-label="Talk to Kaira, Anish's smiling falcon guide (click to chat, drag to move)"
          title="Click to chat · Drag to move"
          onPointerEnter={() => {
            setHovered(true);
            setSmiling(true);
          }}
          onPointerLeave={() => setHovered(false)}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            if (open) closePanel();
            else openChatWithPrompt();
          }}
        >
          <div ref={tiltRef} className="tia-falcon-tilt">
            <TiaFalcon ref={rigRef} action={action} smiling={smiling || open || hovered} />
          </div>
        </div>
      </div>
    </div>
  );
};
