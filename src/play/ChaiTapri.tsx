import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { RotateCcw, Volume2, VolumeX } from "lucide-react";
import { GameSoundBank } from "./shared/sound";
import { usePlayZoneMute } from "./shared/mute";
import {
  BREW_OVERFLOW_SECONDS,
  BREW_READY_SECONDS,
  RECIPE_META,
  addIngredient,
  chaiLiquidColor,
  chaiLiquidLevel,
  cleanOverflow,
  createChaiState,
  getNextStepHint,
  nextCustomer,
  placePan,
  resetChaiGame,
  serveChai,
  stirChai,
  strainChai,
  tickChai,
  toggleBurner,
  type IngredientId,
  type ServingVessel,
} from "./chaiGame";
import "./chai.css";

type DragState = {
  kind: IngredientId | "saucepan" | "spoon" | "cup";
  pointerId: number;
  startX: number;
  startY: number;
  dx: number;
  dy: number;
  moved: boolean;
};

type IngredientMeta = {
  id: IngredientId;
  className: string;
  src: string;
  label: string;
  tiltDeg: number;
  // Static props (like chopping board) stay planted on counter while coins fly!
  staysOnCounter?: boolean;
  streamKind: "liquid-water" | "liquid-milk" | "flakes-tea" | "grains-sugar" | "slices-ginger" | "pods-cardamom";
};

const INGREDIENT_PROPS: IngredientMeta[] = [
  { id: "water", className: "chai-water-jug", src: "/images/chai/water-jug.webp", label: "Water jug — tap or drag to saucepan to pour water", tiltDeg: 46, streamKind: "liquid-water" },
  { id: "milk", className: "chai-milk-jug", src: "/images/chai/milk-jug.webp", label: "Milk jug — tap or drag to saucepan to pour milk", tiltDeg: 48, streamKind: "liquid-milk" },
  { id: "tea", className: "chai-tea-jar", src: "/images/chai/tea-jar.webp", label: "Tea leaves tin — tap or drag to saucepan to add Assam tea", tiltDeg: 38, streamKind: "flakes-tea" },
  { id: "sugar", className: "chai-sugar-jar", src: "/images/chai/sugar-jar.webp", label: "Sugar jar — tap or drag to saucepan to add sugar", tiltDeg: 44, streamKind: "grains-sugar" },
  { id: "ginger", className: "chai-ginger", src: "/images/chai/ginger.webp", label: "Fresh ginger — tap or drag to toss sliced ginger into saucepan", tiltDeg: 0, staysOnCounter: true, streamKind: "slices-ginger" },
  { id: "masala", className: "chai-cardamom", src: "/images/chai/cardamom.webp", label: "Green cardamom — tap or drag to saucepan for Masala chai", tiltDeg: 36, streamKind: "pods-cardamom" },
];

const DROP_COUNT: Record<IngredientMeta["streamKind"], number> = {
  "liquid-water": 4,
  "liquid-milk": 4,
  "flakes-tea": 14,
  "grains-sugar": 16,
  "slices-ginger": 5,
  "pods-cardamom": 7,
};

const CUSTOMER_LOOKS = [
  { skin: "#d2966d", shade: "#9c613d", hair: "#1f1715", shirt: "#4f6d7a", collar: "#374f5a", style: "short" },
  { skin: "#c98b63", shade: "#925736", hair: "#211618", shirt: "#c66b52", collar: "#964631", style: "bun" },
  { skin: "#b87a52", shade: "#824b2c", hair: "#1b1413", shirt: "#5b7d5c", collar: "#3f5940", style: "short" },
  { skin: "#dca57c", shade: "#a46a45", hair: "#261a17", shirt: "#7b6296", collar: "#57436e", style: "long" },
  { skin: "#c4845a", shade: "#8a522f", hair: "#1d1716", shirt: "#c49449", collar: "#926a2b", style: "short" },
  { skin: "#d89c72", shade: "#9f643f", hair: "#221618", shirt: "#3d7a80", collar: "#265359", style: "bun" },
] as const;

const GREETINGS = [
  "Arre bhaiya, kadak banana!",
  "Ooh, mast khushboo aa rahi!",
  "Thoda garam, shaam ki chai!",
  "Aapki chai best hai!",
];

function AnimeCustomer({
  orderId,
  name,
  speechText,
  mood,
  blinking,
  entering,
  eyeOffset,
  onInteract,
}: {
  orderId: number;
  name: string;
  speechText: string;
  mood: "idle" | "happy" | "watch" | "gasp" | "chat";
  blinking: boolean;
  entering: boolean;
  eyeOffset: { x: number; y: number };
  onInteract: () => void;
}) {
  const look = CUSTOMER_LOOKS[(orderId - 1) % CUSTOMER_LOOKS.length];

  return (
    <button
      type="button"
      className="chai-customer"
      data-mood={mood}
      data-entering={entering}
      aria-label={`Customer ${name} — tap to greet`}
      onClick={onInteract}
    >
      <span className="chai-speech" role="status" data-mood={mood}>
        {speechText}
      </span>

      {mood === "happy" && (
        <span className="chai-cust-hearts" aria-hidden="true">
          <i>♥</i><i>✦</i>
        </span>
      )}

      <svg className="chai-customer-svg" viewBox="0 0 180 210" aria-hidden="true">
        <defs>
          <radialGradient id={`rim-${orderId}`} cx="50%" cy="38%" r="54%">
            <stop offset="0%" stopColor="#ffdfa0" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#ffdfa0" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`skin-${orderId}`} x1="0" y1="0" x2="0.85" y2="1">
            <stop offset="0%" stopColor={look.skin} />
            <stop offset="100%" stopColor={look.shade} />
          </linearGradient>
          <linearGradient id={`shirt-${orderId}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={look.shirt} />
            <stop offset="100%" stopColor={look.collar} />
          </linearGradient>
        </defs>

        <circle cx="90" cy="80" r="56" fill={`url(#rim-${orderId})`} />

        {look.style === "bun" && <circle cx="90" cy="40" r="18" fill={look.hair} />}
        {look.style === "long" && (
          <path d="M47 84 C44 130 50 156 58 178 H122 C130 156 136 130 133 84 Z" fill={look.hair} />
        )}

        {/* Solid opaque shoulders & collar so background street never bleeds through */}
        <path d="M22 220 C27 160 54 140 90 140 C126 140 153 160 158 220 Z" fill={`url(#shirt-${orderId})`} />
        <path d="M68 142 Q90 166 112 142 L106 174 H74 Z" fill={look.collar} />
        <path d="M36 168 Q56 144 82 142" stroke="#ffd88d" strokeWidth="2.4" fill="none" opacity="0.42" />

        <rect x="75" y="120" width="30" height="32" rx="10" fill={`url(#skin-${orderId})`} />
        <ellipse cx="90" cy="126" rx="14" ry="8" fill={look.shade} />

        <ellipse cx="52" cy="96" rx="8" ry="12" fill={look.skin} />
        <ellipse cx="128" cy="96" rx="8" ry="12" fill={look.skin} />

        <path d="M54 88 C54 54 68 42 90 42 C112 42 126 54 126 88 C126 118 110 132 90 132 C70 132 54 118 54 88 Z" fill={`url(#skin-${orderId})`} />
        <ellipse cx="68" cy="102" rx="8" ry="4.5" fill="#f08b78" opacity="0.3" />
        <ellipse cx="112" cy="102" rx="8" ry="4.5" fill="#f08b78" opacity="0.3" />

        <path d="M49 90 C46 50 64 34 90 34 C118 34 134 52 131 90 C125 68 114 60 98 62 C82 64 68 62 56 76 Z" fill={look.hair} />
        <path d="M64 52 Q90 38 116 50" fill="none" stroke="#ffd27d" strokeWidth="3.2" strokeLinecap="round" opacity="0.52" />

        {(orderId % 6 === 2 || orderId % 6 === 0) && <circle cx="90" cy="78" r="2.2" fill="#a82626" />}

        <path d={mood === "gasp" ? "M65 74 Q74 68 83 75" : "M66 80 Q74 75 82 80"} stroke={look.hair} strokeWidth="2.6" fill="none" strokeLinecap="round" />
        <path d={mood === "gasp" ? "M97 75 Q106 68 115 74" : "M98 80 Q106 75 114 80"} stroke={look.hair} strokeWidth="2.6" fill="none" strokeLinecap="round" />

        {blinking || mood === "happy" ? (
          <>
            <path d={mood === "happy" ? "M67 92 Q74 84 81 92" : "M67 92 Q74 96 81 92"} stroke="#241612" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <path d={mood === "happy" ? "M99 92 Q106 84 113 92" : "M99 92 Q106 96 113 92"} stroke="#241612" strokeWidth="2.4" fill="none" strokeLinecap="round" />
          </>
        ) : (
          <g transform={`translate(${eyeOffset.x}, ${eyeOffset.y})`}>
            <ellipse cx="74" cy="91" rx="5.2" ry="6" fill="#231612" />
            <ellipse cx="106" cy="91" rx="5.2" ry="6" fill="#231612" />
            <circle cx="76" cy="88.5" r="2" fill="#fff" />
            <circle cx="108" cy="88.5" r="2" fill="#fff" />
          </g>
        )}

        <path d="M90 95 Q88 103 91 105" stroke={look.shade} strokeWidth="1.8" fill="none" strokeLinecap="round" />

        {mood === "happy" ? (
          <path d="M76 111 Q90 125 104 111 Z" fill="#8f3b32" />
        ) : mood === "gasp" ? (
          <ellipse cx="90" cy="116" rx="6" ry="7" fill="#7a2c24" />
        ) : (
          <path d={mood === "chat" ? "M79 112 Q90 123 101 112" : "M80 113 Q90 120 100 113"} stroke="#5b2820" strokeWidth="2.3" fill="none" strokeLinecap="round" />
        )}
      </svg>
    </button>
  );
}

const MOTES = Array.from({ length: 10 }, (_, i) => ({
  left: 12 + (i * 9) % 78,
  top: 16 + (i * 17) % 34,
  delay: -(i * 0.7),
}));

const CHAI_STORAGE_KEY = "pz-record-chai";

function loadChaiRecord(): { cupsSold: number; earnings: number } {
  try {
    const raw = window.localStorage.getItem(CHAI_STORAGE_KEY);
    if (!raw) return { cupsSold: 0, earnings: 0 };
    const parsed = JSON.parse(raw) as { cupsSold?: unknown; earnings?: unknown };
    return {
      cupsSold: typeof parsed.cupsSold === "number" && parsed.cupsSold >= 0 ? Math.floor(parsed.cupsSold) : 0,
      earnings: typeof parsed.earnings === "number" && parsed.earnings >= 0 ? Math.floor(parsed.earnings) : 0,
    };
  } catch {
    return { cupsSold: 0, earnings: 0 };
  }
}

export function ChaiTapri() {
  const [state, setState] = useState(() => {
    const base = placePan(createChaiState());
    const saved = loadChaiRecord();
    return { ...base, cupsSold: saved.cupsSold, earnings: saved.earnings };
  });
  const { muted, toggleMute } = usePlayZoneMute();
  const [drag, setDrag] = useState<DragState | null>(null);
  const [activePour, setActivePour] = useState<{
    meta: IngredientMeta;
    phase: "fly" | "pour" | "return";
    key: number;
  } | null>(null);
  const [rippleKey, setRippleKey] = useState(0);
  const [stirring, setStirring] = useState(false);
  const [strainingTo, setStrainingTo] = useState<ServingVessel | null>(null);
  const [selectedVessel, setSelectedVessel] = useState<ServingVessel | null>(null);
  const [paidToast, setPaidToast] = useState<{ amount: string; key: number } | null>(null);
  const [blinking, setBlinking] = useState(false);
  const [entering, setEntering] = useState(false);
  const [chatLine, setChatLine] = useState<string | null>(null);
  const [eyeOffset, setEyeOffset] = useState({ x: 0, y: 0 });
  const [recentAddReaction, setRecentAddReaction] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const soundRef = useRef<GameSoundBank | null>(null);
  const timersRef = useRef<number[]>([]);
  const blinkTimerRef = useRef<number | null>(null);
  // Real input queue so rapid clicks on multiple ingredients NEVER get silently dropped!
  const pourQueueRef = useRef<IngredientMeta[]>([]);
  const isPouringRef = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    const bank = new GameSoundBank({
      ignite: { src: "/audio/chai-ignite.mp3", volume: 0.55 },
      pour: { src: "/audio/chai-pour.mp3", volume: 0.54 },
      boil: { src: "/audio/chai-boil.mp3", loop: true, volume: 0.34 },
      clink: { src: "/audio/chai-clink.mp3", volume: 0.55 },
    });
    soundRef.current = bank;
    return () => {
      timersRef.current.forEach((id) => window.clearTimeout(id));
      timersRef.current = [];
      if (blinkTimerRef.current) window.clearTimeout(blinkTimerRef.current);
      pourQueueRef.current = [];
      isPouringRef.current = false;
      bank.dispose();
      soundRef.current = null;
    };
  }, []);

  useEffect(() => {
    soundRef.current?.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return;
      setBlinking(true);
      if (blinkTimerRef.current) window.clearTimeout(blinkTimerRef.current);
      blinkTimerRef.current = window.setTimeout(() => setBlinking(false), 160);
    }, 3900);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const onVis = () => {
      if (document.hidden) soundRef.current?.stop("boil");
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    const shouldBoil = !muted && state.burnerOn && (state.brewSeconds >= 1.2 || state.temperature >= 60) && state.phase !== "overflowed" && !document.hidden;
    if (shouldBoil) soundRef.current?.play("boil", 200);
    else soundRef.current?.stop("boil");
  }, [muted, state.burnerOn, state.brewSeconds, state.temperature, state.phase]);

  const isWarm = state.temperature > 24;
  useEffect(() => {
    if (!state.burnerOn && !isWarm) return;
    let last = performance.now();
    let timer = 0;
    const step = () => {
      if (document.hidden) {
        last = performance.now();
        timer = window.setTimeout(step, 120);
        return;
      }
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      setState((prev) => tickChai(prev, dt));
      timer = window.setTimeout(step, 100);
    };
    timer = window.setTimeout(step, 100);
    return () => window.clearTimeout(timer);
  }, [state.burnerOn, isWarm]);

  const hint = useMemo(() => getNextStepHint(state), [state]);
  const recipe = RECIPE_META[state.order.recipe];
  const isPanEmptied = state.phase === "strained" || state.phase === "served";
  const liquidLevel = isPanEmptied ? 0 : chaiLiquidLevel(state);
  const liquidColor = chaiLiquidColor(state);

  const brewRemain = Math.max(0, BREW_READY_SECONDS - state.brewSeconds);
  const brewReady = state.burnerOn && state.brewSeconds >= BREW_READY_SECONDS;
  const brewPct = Math.min(100, (state.brewSeconds / BREW_READY_SECONDS) * 100);
  const overflowWarn = state.burnerOn && state.brewSeconds >= BREW_OVERFLOW_SECONDS - 2.4;

  const customerMood: "idle" | "happy" | "watch" | "gasp" | "chat" =
    state.phase === "served"
      ? "happy"
      : state.phase === "overflowed"
        ? "gasp"
        : chatLine
          ? "chat"
          : state.burnerOn || activePour || recentAddReaction
            ? "watch"
            : "idle";

  const speechText = chatLine
    ? chatLine
    : state.phase === "served"
      ? "Wah! Ekdum mast chai! ♥"
      : state.phase === "overflowed"
        ? "Oye! Dhyan se, overflow!"
        : brewReady
          ? "Ready hai! Flame band karo!"
          : state.burnerOn
            ? "Mmm, smells amazing!"
            : activePour || recentAddReaction
              ? "Ooh, looking tasty!"
              : `Ek ${recipe.label.replace(" Chai", "")} chai, ${state.order.vessel} please!`;

  function handleCustomerClick() {
    const line = GREETINGS[Math.floor(Math.random() * GREETINGS.length)];
    soundRef.current?.play("clink", 250);
    setChatLine(line);
    schedule(() => setChatLine((curr) => (curr === line ? null : curr)), 2100);
  }

  function handleStagePointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const relX = ((e.clientX - rect.left) / rect.width - 0.71) * 4;
    const relY = ((e.clientY - rect.top) / rect.height - 0.48) * 3;
    setEyeOffset({
      x: Math.max(-2.2, Math.min(2.2, relX)),
      y: Math.max(-1.6, Math.min(1.6, relY)),
    });
  }

  // Drain the ingredient animation queue smoothly one-by-one so rapid clicks NEVER drop!
  const drainPourQueue = useCallback(() => {
    if (isPouringRef.current) return;
    const nextMeta = pourQueueRef.current.shift();
    if (!nextMeta) return;
    const cur = stateRef.current;
    if (cur.phase === "overflowed" || cur.phase === "strained" || cur.phase === "served" || cur.ingredients[nextMeta.id]) {
      drainPourQueue();
      return;
    }

    isPouringRef.current = true;
    const seqKey = Date.now() + Math.random();
    setRecentAddReaction(true);
    setActivePour({ meta: nextMeta, phase: "fly", key: seqKey });

    schedule(() => {
      setActivePour((curr) => (curr?.key === seqKey ? { ...curr, phase: "pour" } : curr));
      soundRef.current?.play("pour");
      setRippleKey((k) => k + 1);
      setState((prev) => addIngredient(prev, nextMeta.id));
    }, 280);

    schedule(() => {
      setActivePour((curr) => (curr?.key === seqKey ? { ...curr, phase: "return" } : curr));
    }, 900);

    schedule(() => {
      setActivePour((curr) => (curr?.key === seqKey ? null : curr));
      isPouringRef.current = false;
      if (pourQueueRef.current.length > 0) {
        drainPourQueue();
      } else {
        schedule(() => setRecentAddReaction(false), 1100);
      }
    }, 1220);
  }, [schedule]);

  function performAdd(meta: IngredientMeta) {
    const cur = stateRef.current;
    if (cur.phase === "overflowed" || cur.phase === "strained" || cur.phase === "served") return;
    if (cur.ingredients[meta.id] || pourQueueRef.current.some((m) => m.id === meta.id)) return;
    pourQueueRef.current.push(meta);
    drainPourQueue();
  }

  function handleKnob() {
    if (state.phase === "overflowed") {
      setState((s) => cleanOverflow(s));
      soundRef.current?.play("clink");
      return;
    }
    setState((prev) => {
      const next = toggleBurner(prev);
      if (next.burnerOn && !prev.burnerOn) soundRef.current?.play("ignite");
      else if (!next.burnerOn && prev.burnerOn) soundRef.current?.play("clink");
      return next;
    });
  }

  function handleStir() {
    if (stirring || isPouringRef.current) return;
    if (!state.panOnStove || state.phase === "overflowed" || state.phase === "strained" || state.phase === "served") return;
    setState((s) => stirChai(s));
    soundRef.current?.play("clink");
    setRippleKey((k) => k + 1);
    setStirring(true);
    schedule(() => setStirring(false), 900);
  }

  function performStrain(vessel: ServingVessel) {
    if (strainingTo) return;
    setSelectedVessel(vessel);
    if (state.phase !== "readyToStrain") {
      if (state.phase === "strained" && state.strainedInto === vessel) performServe();
      return;
    }
    setStrainingTo(vessel);
    soundRef.current?.play("pour");
    schedule(() => {
      setState((prev) => strainChai(prev, vessel));
      setStrainingTo(null); // Saucepan returns cleanly back onto the stove grate!
    }, 900);
  }

  function performServe() {
    setState((prev) => {
      const next = serveChai(prev);
      if (next.phase === "served" && prev.phase !== "served") {
        soundRef.current?.play("clink");
        try {
          window.localStorage.setItem(CHAI_STORAGE_KEY, JSON.stringify({ cupsSold: next.cupsSold, earnings: next.earnings }));
        } catch {
          // Ignore storage errors
        }
        const earnedDiff = next.earnings - prev.earnings;
        setPaidToast({ amount: `+₹${earnedDiff}`, key: Date.now() });
        schedule(() => {
          setPaidToast(null);
          setSelectedVessel(null);
          setChatLine(null);
          setRecentAddReaction(false);
          setEntering(true);
          setState((curr) => (curr.phase === "served" ? placePan(nextCustomer(curr)) : curr));
          schedule(() => setEntering(false), 520);
        }, 1750);
      }
      return next;
    });
  }

  function handleReset() {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
    pourQueueRef.current = [];
    isPouringRef.current = false;
    soundRef.current?.stopAll();
    setActivePour(null);
    setStirring(false);
    setStrainingTo(null);
    setSelectedVessel(null);
    setPaidToast(null);
    setChatLine(null);
    setRecentAddReaction(false);
    setEntering(false);
    setState(placePan(resetChaiGame()));
  }

  function startDrag(kind: DragState["kind"], e: ReactPointerEvent<HTMLElement>) {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ kind, pointerId: e.pointerId, startX: e.clientX, startY: e.clientY, dx: 0, dy: 0, moved: false });
  }

  function moveDrag(e: ReactPointerEvent<HTMLElement>) {
    if (!drag || drag.pointerId !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    setDrag({ ...drag, dx, dy, moved: drag.moved || Math.hypot(dx, dy) > 10 });
  }

  function endDrag(e: ReactPointerEvent<HTMLElement>, onAction: () => void) {
    if (!drag || drag.pointerId !== e.pointerId) return;
    const { moved, dx, dy, kind } = drag;
    setDrag(null);
    if (!moved) { onAction(); return; }
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const dropX = ((e.clientX - rect.left) / rect.width) * 100;
    const dropY = ((e.clientY - rect.top) / rect.height) * 100;
    if (kind === "saucepan") { if (state.phase === "readyToStrain") performStrain(dropX > 77 ? "kulhad" : "glass"); return; }
    if (kind === "spoon") { if (Math.hypot(dropX - 51, dropY - 62) < 28 || Math.hypot(dx, dy) > 22) handleStir(); return; }
    if (kind === "cup") { if (dropY < 66) performServe(); return; }
    if (dropX > 26 && dropX < 76 && dropY < 86) onAction();
  }

  const dragStyle = (kind: DragState["kind"]): CSSProperties | undefined => {
    if (!drag || drag.kind !== kind || !drag.moved) return undefined;
    return {
      transform: `translate(calc(-50% + ${drag.dx}px), calc(-100% + ${drag.dy}px)) rotate(${Math.max(-28, Math.min(28, drag.dx * 0.14))}deg)`,
      zIndex: 22,
      transition: "none",
    };
  };

  const vesselTarget = selectedVessel ?? state.order.vessel;

  return (
    <section className="station chai-station" aria-labelledby="chai-title">
      <header className="station-heading">
        <div>
          <h1 id="chai-title">Chai Tapri</h1>
        </div>
        <div className="station-actions chai-actions">
          <button
            type="button"
            className="arcade-button"
            aria-label={muted ? "Unmute chai sounds" : "Mute chai sounds"}
            aria-pressed={muted}
            onClick={toggleMute}
          >
            {muted ? <VolumeX size={16} aria-hidden="true" /> : <Volume2 size={16} aria-hidden="true" />}
          </button>
          <button type="button" className="arcade-button" onClick={handleReset} aria-label="Reset Chai Tapri">
            <RotateCcw size={16} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="chai-world">
        <div
          ref={stageRef}
          className="chai-stage"
          data-phase={state.phase}
          data-burner={state.burnerOn}
          role="group"
          aria-label="Interactive sunset Indian roadside chai stall"
          onPointerMove={handleStagePointerMove}
        >
          <img className="chai-plate" src="/images/chai/stall-plate.webp" alt="" draggable={false} />
          <div className="chai-warm-wash" aria-hidden="true" />

          {/* Ambient warm golden dust motes */}
          <div className="chai-motes" aria-hidden="true">
            {MOTES.map((m, i) => (
              <i key={i} style={{ left: `${m.left}%`, top: `${m.top}%`, animationDelay: `${m.delay}s` }} />
            ))}
          </div>

          <AnimeCustomer
            orderId={state.order.id}
            name={state.order.customerName}
            speechText={speechText}
            mood={customerMood}
            blinking={blinking}
            entering={entering}
            eyeOffset={eyeOffset}
            onInteract={handleCustomerClick}
          />

          <div className="chai-chalk-order" aria-live="polite">
            <span className="chalk-name">{state.order.customerName}</span>
            <strong>{recipe.label.replace(" Chai", "")}</strong>
            <span className="chalk-cup">in {state.order.vessel}</span>
            <span className="chalk-meta">{state.cupsSold} sold · ₹{state.earnings}</span>
          </div>

          <div className="chai-shadows" aria-hidden="true">
            <span style={{ left: "9.2%",  top: "86.0%", width: "8.2%", height: "3.0%" }} />
            <span style={{ left: "5.2%",  top: "90.0%", width: "8.6%", height: "3.2%" }} />
            <span style={{ left: "20.0%", top: "83.0%", width: "10.0%", height: "3.4%" }} />
            <span style={{ left: "28.8%", top: "80.6%", width: "7.8%", height: "3.0%" }} />
            <span style={{ left: "21.8%", top: "93.2%", width: "10.8%", height: "3.2%" }} />
            <span style={{ left: "31.8%", top: "91.8%", width: "7.4%", height: "3.0%" }} />
            <span style={{ left: "50.0%", top: "89.2%", width: "22.8%", height: "4.6%" }} />
            <span style={{ left: "37.8%", top: "92.2%", width: "8.8%", height: "2.2%" }} />
            <span style={{ left: "68.5%", top: "88.0%", width: "9.2%", height: "2.8%" }} />
            <span style={{ left: "74.2%", top: "81.0%", width: "5.4%", height: "2.4%" }} />
            <span style={{ left: "80.8%", top: "82.4%", width: "6.4%", height: "2.6%" }} />
            <span style={{ left: "86.8%", top: "83.4%", width: "8.2%", height: "3.2%" }} />
            <span style={{ left: "93.8%", top: "89.6%", width: "10.2%", height: "3.4%" }} />
          </div>

          <svg className="chai-gas-pipe" viewBox="0 0 1280 720" preserveAspectRatio="none" aria-hidden="true">
            <path d="M 702 591 C 742 598, 766 632, 756 680 C 750 704, 744 716, 740 726" fill="none" stroke="rgba(18, 9, 4, 0.55)" strokeWidth="16" strokeLinecap="round" />
            <path d="M 702 587 C 742 594, 766 628, 756 676 C 750 700, 744 712, 740 726" fill="none" stroke="#3b2012" strokeWidth="15" strokeLinecap="round" />
            <path d="M 702 587 C 742 594, 766 628, 756 676 C 750 700, 744 712, 740 726" fill="none" stroke="#d96734" strokeWidth="10" strokeLinecap="round" />
            <path d="M 702 585 C 740 592, 763 626, 753 674 C 747 698, 741 710, 738 724" fill="none" stroke="#f4a261" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
            <ellipse cx="702" cy="587" rx="5" ry="7.5" fill="#46403c" stroke="#1e1714" strokeWidth="1.5" />
          </svg>

          {/* ALL 6 interactive counter ingredients (ginger board stays planted while golden ginger slices arc into the pan!) */}
          {INGREDIENT_PROPS.map((item) => {
            const added = state.ingredients[item.id];
            const isHint = hint === item.id;
            const isThisPour = activePour?.meta.id === item.id ? activePour.phase : undefined;
            const flyStyle: CSSProperties | undefined =
              !item.staysOnCounter && (isThisPour === "fly" || isThisPour === "pour")
                ? {
                    left: "44.2%",
                    top: "54.2%",
                    transform: isThisPour === "pour"
                      ? `translate(-50%, -100%) rotate(${item.tiltDeg}deg) scale(1.06)`
                      : `translate(-50%, -100%) rotate(6deg) scale(1.04)`,
                    zIndex: 20,
                  }
                : dragStyle(item.id);
            return (
              <button
                key={item.id}
                type="button"
                className={`chai-prop-btn chai-prop ${item.className}`}
                data-added={added}
                data-hint={isHint}
                data-flight={isThisPour}
                style={flyStyle}
                aria-label={item.label}
                aria-pressed={added}
                onPointerDown={(e) => startDrag(item.id, e)}
                onPointerMove={moveDrag}
                onPointerUp={(e) => endDrag(e, () => performAdd(item))}
                onPointerCancel={() => setDrag(null)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") { e.preventDefault(); performAdd(item); }
                }}
              >
                <img src={item.src} alt="" draggable={false} />
              </button>
            );
          })}

          {/* Ginger coin toss arc (chopping board stays grounded on counter!) */}
          {activePour?.meta.id === "ginger" && (
            <div key={activePour.key} className="chai-ginger-arc" aria-hidden="true">
              <i /><i /><i /><i />
            </div>
          )}

          {/* Distinct pouring stream & falling particles directly into patila opening */}
          {activePour?.phase === "pour" && activePour.meta.id !== "ginger" && (
            <div
              key={activePour.key}
              className={`chai-drop-fx chai-drop-${activePour.meta.streamKind}`}
              aria-hidden="true"
            >
              {(activePour.meta.streamKind === "liquid-water" || activePour.meta.streamKind === "liquid-milk") ? (
                <>
                  <svg className="chai-stream-svg" viewBox="0 0 60 120" preserveAspectRatio="none">
                    <defs>
                      <linearGradient id={`stream-${activePour.meta.id}`} x1="0" y1="0" x2="0" y2="1">
                        {activePour.meta.streamKind === "liquid-milk" ? (
                          <>
                            <stop offset="0%" stopColor="#fffdf8" stopOpacity="0.98" />
                            <stop offset="72%" stopColor="#f8edd8" stopOpacity="0.94" />
                            <stop offset="100%" stopColor="#efe0c2" stopOpacity="0.72" />
                          </>
                        ) : (
                          <>
                            <stop offset="0%" stopColor="#d8f5ff" stopOpacity="0.92" />
                            <stop offset="72%" stopColor="#93d7f5" stopOpacity="0.78" />
                            <stop offset="100%" stopColor="#72c2e8" stopOpacity="0.45" />
                          </>
                        )}
                      </linearGradient>
                    </defs>
                    <path
                      className="chai-ribbon-path"
                      d="M 16 0 C 26 24, 34 62, 31 118 L 42 118 C 44 60, 34 22, 23 0 Z"
                      fill={`url(#stream-${activePour.meta.id})`}
                    />
                  </svg>
                  <i className="chai-droplet" />
                  <i className="chai-droplet" />
                  <i className="chai-droplet" />
                </>
              ) : (
                Array.from({ length: DROP_COUNT[activePour.meta.streamKind] }, (_, idx) => (
                  <i
                    key={idx}
                    style={{
                      left: `${10 + ((idx * 17) % 76)}%`,
                      animationDelay: `${idx * 42}ms`,
                    }}
                  />
                ))
              )}
            </div>
          )}

          <img className="chai-prop chai-stove" src="/images/chai/stove.webp" alt="Gas stove" draggable={false} />

          {/* Concentric blue-amber LPG burner flame seated inside brass burner ring */}
          {state.burnerOn && (
            <div className="chai-burner-glow" aria-hidden="true">
              <div className="chai-stove-heat-pool" />
              <svg className="chai-flame-svg" viewBox="0 0 120 46">
                <defs>
                  <radialGradient id="flamePool" cx="50%" cy="62%" r="50%">
                    <stop offset="0%" stopColor="#3ba4ff" stopOpacity="0.9" />
                    <stop offset="52%" stopColor="#1b6dff" stopOpacity="0.5" />
                    <stop offset="100%" stopColor="#ff8833" stopOpacity="0" />
                  </radialGradient>
                  <linearGradient id="jetBlue" x1="0" y1="1" x2="0" y2="0">
                    <stop offset="0%" stopColor="#1c54ff" />
                    <stop offset="55%" stopColor="#5ed3ff" />
                    <stop offset="100%" stopColor="#fff2b2" stopOpacity="0.92" />
                  </linearGradient>
                </defs>
                <ellipse cx="60" cy="28" rx="54" ry="15" fill="url(#flamePool)" />
                {[
                  [22, 27, -28], [32, 22, -18], [45, 19, -8], [60, 18, 0],
                  [75, 19, 8], [88, 22, 18], [98, 27, 28],
                  [28, 33, -24], [43, 35, -10], [60, 36, 0], [77, 35, 10], [92, 33, 24],
                ].map(([cx, cy, rot], idx) => (
                  <path
                    key={idx}
                    className="chai-flame-jet"
                    style={{ animationDelay: `${(idx % 4) * 55}ms` }}
                    d={`M ${cx - 4} ${cy + 2} Q ${cx} ${cy - 14} ${cx + 4} ${cy + 2} Z`}
                    fill="url(#jetBlue)"
                    transform={`rotate(${rot} ${cx} ${cy})`}
                  />
                ))}
              </svg>
            </div>
          )}

          {/* Tactile 3-second brass countdown dial anchored right at the stove's upper-left rim */}
          {state.burnerOn && (
            <div
              className="chai-timer-dial"
              data-ready={brewReady}
              data-danger={overflowWarn}
              aria-label={brewReady ? "Chai ready — turn knob off!" : `Ready in ${Math.ceil(brewRemain)} seconds`}
            >
              <svg viewBox="0 0 44 44" aria-hidden="true">
                <circle cx="22" cy="22" r="18" className="chai-timer-track" />
                <circle
                  cx="22"
                  cy="22"
                  r="18"
                  className="chai-timer-arc"
                  strokeDasharray="113.1"
                  strokeDashoffset={113.1 * (1 - brewPct / 100)}
                />
              </svg>
              <strong>{brewReady ? "OFF!" : `${Math.ceil(brewRemain)}s`}</strong>
            </div>
          )}

          {state.phase === "overflowed" && (
            <button
              type="button"
              className="chai-spill-clean"
              aria-label="Chai boiled over — click spill to wipe stove and retry"
              onClick={() => { soundRef.current?.play("clink"); setState((s) => cleanOverflow(s)); }}
            >
              <span>Wipe spill</span>
            </button>
          )}

          {/* Physical rotary stove knob with strong urgency pulse when timer hits OFF! */}
          <button
            type="button"
            className="chai-knob-hitbox"
            data-on={state.burnerOn}
            data-urgent={brewReady}
            data-hint={hint === "burner" && !activePour}
            aria-label={state.burnerOn ? "Turn stove knob off" : "Turn stove knob on"}
            aria-pressed={state.burnerOn}
            onClick={handleKnob}
          />

          {/* Saucepan — empties cleanly as soon as chai is strained! */}
          <button
            type="button"
            className="chai-prop-btn chai-prop chai-saucepan"
            data-ready={state.phase === "readyToStrain"}
            data-straining={strainingTo}
            data-hint={hint === "strain"}
            style={dragStyle("saucepan")}
            aria-label={state.phase === "readyToStrain" ? `Lift saucepan to strain chai into ${vesselTarget}` : "Steel saucepan on burner"}
            onPointerDown={(e) => startDrag("saucepan", e)}
            onPointerMove={moveDrag}
            onPointerUp={(e) =>
              endDrag(e, () => {
                if (state.phase === "readyToStrain") performStrain(vesselTarget);
                else if (state.phase === "overflowed") setState((s) => cleanOverflow(s));
              })
            }
            onPointerCancel={() => setDrag(null)}
          >
            <img src="/images/chai/saucepan.webp" alt="" draggable={false} />

            {liquidLevel > 0 && (
              <span
                className="chai-pan-liquid"
                data-boiling={state.phase === "boiling"}
                style={{
                  backgroundColor: liquidColor,
                  transform: `translate(-50%, ${Math.round((100 - Math.min(100, liquidLevel)) * 0.14)}%) scale(${0.78 + Math.min(100, liquidLevel) * 0.0022})`,
                }}
                aria-hidden="true"
              >
                {state.ingredients.tea && (
                  <span className="chai-float-tea">
                    <i /><i /><i /><i /><i />
                  </span>
                )}
                {state.ingredients.ginger && (
                  <span className="chai-float-ginger">
                    <i /><i />
                  </span>
                )}
                {state.ingredients.masala && (
                  <span className="chai-float-cardamom">
                    <i /><i /><i />
                  </span>
                )}
                {rippleKey > 0 && <span key={rippleKey} className="chai-liquid-ripple" />}
                {state.phase === "boiling" && <span className="chai-simmer-ring" />}
              </span>
            )}

            {/* Bold, unmistakable anime billowing steam clouds when heated / boiling */}
            {(state.burnerOn || state.phase === "simmering" || state.phase === "boiling" || state.phase === "readyToStrain") && (
              <span className="chai-steam-plume" data-heavy={state.phase === "boiling" || brewReady} aria-hidden="true">
                <i /><i /><i /><i />
              </span>
            )}
          </button>

          <button
            type="button"
            className="chai-prop-btn chai-prop chai-spoon"
            data-stirring={stirring}
            data-hint={hint === "stir"}
            style={dragStyle("spoon")}
            aria-label="Stirring spoon — click or drag over saucepan to stir chai"
            onPointerDown={(e) => startDrag("spoon", e)}
            onPointerMove={moveDrag}
            onPointerUp={(e) => endDrag(e, handleStir)}
            onPointerCancel={() => setDrag(null)}
          >
            <img src="/images/chai/spoon.webp" alt="" draggable={false} />
          </button>

          <img
            className="chai-prop chai-strainer"
            data-straining={strainingTo}
            src="/images/chai/strainer.webp"
            alt="Metal tea strainer"
            draggable={false}
          />

          {strainingTo && <span className="chai-pour-out" data-target={strainingTo} aria-hidden="true" />}

          <button
            type="button"
            className="chai-prop-btn chai-prop chai-glass"
            data-want={state.order.vessel === "glass"}
            data-filled={state.strainedInto === "glass"}
            data-hint={(hint === "strain" && state.order.vessel === "glass") || (hint === "serve" && state.strainedInto === "glass")}
            style={state.strainedInto === "glass" ? dragStyle("cup") : undefined}
            aria-label={state.strainedInto === "glass" ? "Serve filled glass to customer" : "Cutting-chai glass — select to strain into glass"}
            onPointerDown={(e) => { if (state.strainedInto === "glass") startDrag("cup", e); }}
            onPointerMove={moveDrag}
            onPointerUp={(e) => { if (state.strainedInto === "glass") endDrag(e, performServe); }}
            onClick={() => { if (state.strainedInto !== "glass") performStrain("glass"); }}
          >
            <img src="/images/chai/glass-cup.webp" alt="" draggable={false} />
            <span className="chai-cup-chai chai-cup-chai-glass" data-filling={strainingTo === "glass"} data-full={state.strainedInto === "glass"} aria-hidden="true" />
            {state.strainedInto === "glass" && (
              <span className="chai-cup-steam" aria-hidden="true"><i /><i /></span>
            )}
          </button>

          <button
            type="button"
            className="chai-prop-btn chai-prop chai-kulhad"
            data-want={state.order.vessel === "kulhad"}
            data-filled={state.strainedInto === "kulhad"}
            data-hint={(hint === "strain" && state.order.vessel === "kulhad") || (hint === "serve" && state.strainedInto === "kulhad")}
            style={state.strainedInto === "kulhad" ? dragStyle("cup") : undefined}
            aria-label={state.strainedInto === "kulhad" ? "Serve filled kulhad to customer" : "Terracotta kulhad — select to strain into kulhad"}
            onPointerDown={(e) => { if (state.strainedInto === "kulhad") startDrag("cup", e); }}
            onPointerMove={moveDrag}
            onPointerUp={(e) => { if (state.strainedInto === "kulhad") endDrag(e, performServe); }}
            onClick={() => { if (state.strainedInto !== "kulhad") performStrain("kulhad"); }}
          >
            <img src="/images/chai/kulhad.webp" alt="" draggable={false} />
            <span className="chai-cup-chai chai-cup-chai-kulhad" data-filling={strainingTo === "kulhad"} data-full={state.strainedInto === "kulhad"} aria-hidden="true" />
            {state.strainedInto === "kulhad" && (
              <span className="chai-cup-steam" aria-hidden="true"><i /><i /></span>
            )}
          </button>

          <img className="chai-prop chai-rusk-jar" src="/images/chai/rusk-jar.webp" alt="Rusk jar" draggable={false} />
          <img className="chai-prop chai-biscuit-jar" src="/images/chai/biscuit-jar.webp" alt="Biscuit jar" draggable={false} />

          {/* Floating reward toast placed cleanly over served cup, NEVER covering customer face! */}
          {paidToast && (
            <span key={paidToast.key} className="chai-paid-toast" role="status">
              {paidToast.amount}
            </span>
          )}

          <p className="chai-whisper" role="status">{state.message}</p>
        </div>
        <p className="chai-rotate-hint" aria-hidden="true">Rotate phone sideways for a larger counter view</p>
      </div>
    </section>
  );
}

export default ChaiTapri;
