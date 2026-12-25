import { forwardRef, useImperativeHandle, useRef } from "react";
import { FALCON_ASSETS } from "./tiaRoaming";

export type FalconAction =
  | "perch"
  | "preen"
  | "scan"
  | "nap"
  | "soar"
  | "glide"
  | "hover"
  | "dive"
  | "hop"
  | "dragged";

export interface FalconRigHandles {
  // Continuous silky blend: wingBlend (0=upstroke, 1=downstroke/glide), airBlend (0=perched, 1=airborne)
  setPose: (wingBlend: number, airBlend: number) => void;
}

interface TiaFalconProps {
  action: FalconAction;
  smiling?: boolean;
  className?: string;
}

export const TiaFalcon = forwardRef<FalconRigHandles, TiaFalconProps>(function TiaFalcon(
  { action, smiling = true, className = "" },
  ref,
) {
  const upRef = useRef<HTMLImageElement>(null);
  const downRef = useRef<HTMLImageElement>(null);
  const perchRef = useRef<HTMLImageElement>(null);
  const smileRef = useRef<HTMLImageElement>(null);
  const sleepRef = useRef<HTMLImageElement>(null);

  const isSleeping = action === "nap";
  const showSmile = !isSleeping && smiling;
  const showAlert = !isSleeping && !smiling;

  useImperativeHandle(ref, () => ({
    setPose(wingBlend: number, airBlend: number) {
      const air = Math.max(0, Math.min(1, airBlend));
      const perched = 1 - air;
      const clampedWing = Math.max(0, Math.min(1, wingBlend));
      const downShare = clampedWing < 0.35 ? 0 : clampedWing > 0.65 ? 1 : (clampedWing - 0.35) / 0.3;

      if (upRef.current) {
        upRef.current.style.opacity = ((1 - downShare) * air).toFixed(3);
      }
      if (downRef.current) {
        downRef.current.style.opacity = (downShare * air).toFixed(3);
      }
      // Smoothly crossfade the perched sprites in/out with zero sudden pop!
      if (perchRef.current) {
        perchRef.current.style.opacity = (showAlert ? perched : 0).toFixed(3);
      }
      if (smileRef.current) {
        smileRef.current.style.opacity = (showSmile ? perched : 0).toFixed(3);
      }
      if (sleepRef.current) {
        sleepRef.current.style.opacity = (isSleeping ? perched : 0).toFixed(3);
      }
    },
  }), [showAlert, showSmile, isSleeping]);

  return (
    <div className={`tia-sprite-box ${className}`} data-action={action}>
      <img
        ref={perchRef}
        src={FALCON_ASSETS.perch}
        alt=""
        draggable={false}
        className="tia-sprite-img tia-sprite-perch"
      />
      <img
        ref={smileRef}
        src={FALCON_ASSETS.smile}
        alt=""
        draggable={false}
        className="tia-sprite-img tia-sprite-smile"
      />
      <img
        ref={sleepRef}
        src={FALCON_ASSETS.sleep}
        alt=""
        draggable={false}
        className="tia-sprite-img tia-sprite-sleep"
      />
      <img
        ref={upRef}
        src={FALCON_ASSETS.flyUp}
        alt=""
        draggable={false}
        className="tia-sprite-img tia-sprite-fly"
        style={{ opacity: 0 }}
      />
      <img
        ref={downRef}
        src={FALCON_ASSETS.flyDown}
        alt=""
        draggable={false}
        className="tia-sprite-img tia-sprite-fly"
        style={{ opacity: 0 }}
      />
    </div>
  );
});
