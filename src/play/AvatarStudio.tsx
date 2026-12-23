import { useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { Aperture, RotateCcw, Sparkles } from "lucide-react";
import { LivingPortrait, type PortraitExpression, type PortraitMood } from "@/components/portfolio/LivingPortrait";
import { ingredients, useStudioToss, type Ingredient } from "./useStudioToss";
import "./studio-toss.css";

type StudioPose = { label: string; pose?: PortraitExpression; mood?: PortraitMood };

const expressions: StudioPose[] = [
  { label: "Live" }, { label: "Neutral", pose: "rest" }, { label: "Smile", pose: "smile" },
  { label: "Surprised", pose: "surprised" }, { label: "Wink", pose: "wink" }, { label: "Sleepy", pose: "sleepy" },
];
const lights = [
  { label: "Warm", tint: "#ffb66a" },
  { label: "Cool", tint: "#8ec9ff" },
  { label: "Violet", tint: "#c093ff" },
];
const center = { x: 50, y: 40 };
const clamp = (n: number) => Math.max(0, Math.min(100, n));
const reactions: StudioPose[] = [
  { label: "Startled", pose: "surprised" },
  { label: "Angry", pose: "rest", mood: "angry" },
  { label: "Weeping", pose: "sleepy", mood: "weeping" },
];

export function AvatarStudio() {
  const [expression, setExpression] = useState(0);
  const [light, setLight] = useState(0);
  const [position, setPosition] = useState(center);
  const [discovered, setDiscovered] = useState(false);
  const { flights, splashes, level, toss, clear } = useStudioToss();
  const reaction = level ? reactions[level - 1] : undefined;
  const active = reaction ?? expressions[expression];
  const mood = active.mood;
  const secret = !reaction && active.pose === "wink" && light === 2;

  const selectExpression = (index: number) => {
    setExpression(index);
    if (expressions[index].pose === "wink" && light === 2) setDiscovered(true);
  };
  const selectLight = (value: number) => {
    setLight(value);
    if (value === 2 && expressions[expression].pose === "wink") setDiscovered(true);
  };
  const moveLight = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setPosition({
      x: clamp(((event.clientX - rect.left) / rect.width) * 100),
      y: clamp(((event.clientY - rect.top) / rect.height) * 100),
    });
  };
  const moveWithKeys = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) return;
    event.preventDefault();
    const dx = event.key === "ArrowLeft" ? -8 : event.key === "ArrowRight" ? 8 : 0;
    const dy = event.key === "ArrowUp" ? -8 : event.key === "ArrowDown" ? 8 : 0;
    setPosition(({ x, y }) => ({ x: clamp(x + dx), y: clamp(y + dy) }));
  };
  const reset = () => {
    clear();
    setExpression(0);
    setLight(0);
    setPosition(center);
  };

  return (
    <section className="station" aria-labelledby="studio-title">
      <header className="station-heading">
        <div>
          <h1 id="studio-title">Avatar Studio</h1>
          <p>Pick an expression, move the spotlight, or toss something at the portrait.</p>
        </div>
        <div className="station-actions"><button className="arcade-button" onClick={reset}><RotateCcw size={16} /> Reset</button></div>
      </header>

      <div className="studio-layout">
        <div
          className="studio-stage"
          data-secret={secret}
          data-splash-level={level}
          data-face-mood={mood}
          style={{ "--light-x": `${position.x}%`, "--light-y": `${position.y}%`, "--light-tint": lights[light].tint } as CSSProperties}
          tabIndex={0}
          role="group"
          aria-label="Spotlight stage"
          aria-describedby="spotlight-help"
          onPointerMove={moveLight}
          onPointerDown={moveLight}
          onKeyDown={moveWithKeys}
        >
          <span className={reaction ? "sr-only" : "stage-badge"} role="status">
            {!reaction && <span className="status-led" />} {reaction?.label ?? (expression ? "Directed pose" : "Live portrait")}
          </span>
          <LivingPortrait expression={active.pose} mood={mood}>
            <div className="studio-splash-area" aria-hidden="true">
              {mood === "weeping" && <div className="studio-tears"><span /><span /></div>}
              {splashes.map(({ id, ingredient: item, x, y, tilt }) => (
                <span key={id} data-ingredient={item} className="studio-splash" style={{
                  left: `${x}%`, top: `${y}%`, "--splash-tilt": `${tilt}deg`,
                } as CSSProperties}>
                  <span className="studio-splash-pool" />
                  <span className="studio-splash-drop studio-splash-drop-one" />
                  <span className="studio-splash-drop studio-splash-drop-two" />
                </span>
              ))}
              {flights.map(({ id, ingredient: item, x, y }) => (
                <span key={id} className="studio-toss-flight" style={{ left: `${x}%`, top: `${y}%` }}>
                  {ingredients[item].icon}
                </span>
              ))}
            </div>
          </LivingPortrait>
          <div className="studio-light" aria-hidden="true" />
          {secret && <span className="studio-secret"><Sparkles size={16} /> After Hours unlocked</span>}
        </div>

        <aside className="studio-controls studio-control-panel" aria-label="Studio controls">
          <div className="control-heading"><Aperture size={20} /><h2>Studio controls</h2></div>
          <fieldset className="studio-expression">
            <legend>Expression</legend>
            <div className="pose-controls">
              {expressions.map(({ label }, index) => (
                <button key={label} className="arcade-button" aria-pressed={expression === index} onClick={() => selectExpression(index)}>{label}</button>
              ))}
            </div>
          </fieldset>
          <fieldset className="studio-spotlight">
            <legend>Spotlight</legend>
            <div className="light-controls">
              {lights.map(({ label, tint }, index) => (
                <button key={label} className="arcade-button" aria-pressed={light === index} onClick={() => selectLight(index)}>
                  <span style={{ backgroundColor: tint }} aria-hidden="true" /> {label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="studio-food">
            <legend>Food toss</legend>
            <div className="pose-controls">
              {(Object.keys(ingredients) as Ingredient[]).map((item) => (
                <button key={item} type="button" className="arcade-button" data-ingredient={item} onClick={() => toss(item)}>
                  <span aria-hidden="true">{ingredients[item].icon}</span> {ingredients[item].label}
                </button>
              ))}
            </div>
          </fieldset>
          <p id="spotlight-help">
            Move the pointer or use the arrow keys on the stage to aim the light. Press a food button to throw it.
          </p>
          <p className="secret-hint" role="status">{discovered ? "After Hours discovered · Violet + Wink" : "Hidden scene · Try a pose with a different light."}</p>
        </aside>
      </div>
    </section>
  );
}
