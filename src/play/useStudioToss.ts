import { useEffect, useRef, useState } from "react";
import { usePlayZoneMute } from "./shared/mute";

export const ingredients = {
  egg: { label: "Egg", icon: "🥚" },
  tomato: { label: "Tomato", icon: "🍅" },
  onion: { label: "Onion", icon: "🧅" },
} as const;

export type Ingredient = keyof typeof ingredients;
type Toss = { x: number; y: number; id: number; ingredient: Ingredient; tilt: number };
const targets = [[40, 50], [58, 51], [49, 36], [46, 62], [62, 57], [36, 55]];
const clean = { splashes: [] as Toss[], level: 0 };
type SplashSound = { context: AudioContext; clip: Promise<AudioBuffer | null> };

export function useStudioToss() {
  const [flights, setFlights] = useState<Toss[]>([]);
  const [{ splashes, level }, setMess] = useState(clean);
  const count = useRef(0);
  const timers = useRef(new Set<number>());
  const sound = useRef<SplashSound | null>(null);
  const { muted } = usePlayZoneMute();
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach(window.clearTimeout);
      pending.clear();
      void sound.current?.context.close().catch(() => {});
      sound.current = null;
    };
  }, []);

  function prepareSound() {
    if (!sound.current && typeof AudioContext !== "undefined") {
      try {
        const context = new AudioContext();
        const clip = fetch("/audio/studio-splat.mp3")
          .then((response) => response.arrayBuffer())
          .then((bytes) => context.decodeAudioData(bytes))
          .catch(() => null);
        sound.current = { context, clip };
      } catch {
        return null;
      }
    }
    const audio = sound.current;
    if (audio?.context.state === "suspended") void audio.context.resume().catch(() => {});
    return audio;
  }

  async function playSplash(audio: SplashSound) {
    const clip = await audio.clip;
    if (mutedRef.current || !clip || audio.context.state !== "running") return;
    const source = audio.context.createBufferSource();
    const volume = audio.context.createGain();
    source.buffer = clip;
    volume.gain.value = 0.45;
    source.connect(volume).connect(audio.context.destination);
    source.onended = () => volume.disconnect();
    source.start();
  }

  function after(delay: number, run: () => void) {
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      run();
    }, delay);
    timers.current.add(timer);
  }

  function toss(ingredient: Ingredient) {
    const audio = prepareSound();
    const id = ++count.current;
    const [x, y] = targets[(id - 1) % targets.length];
    const flight = { x, y, id, ingredient, tilt: (id % 5 - 2) * 17 };
    const travelTime = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 100 : 360;
    setFlights((current) => [...current, flight]);
    after(travelTime, () => {
      if (audio) void playSplash(audio);
      setFlights((current) => current.filter((item) => item.id !== id));
      setMess((current) => {
        const next = [...current.splashes.slice(-8), flight];
        const nextLevel = next.length >= 5 ? 3 : next.length >= 3 ? 2 : 1;
        return { splashes: next, level: Math.max(current.level, nextLevel) };
      });
      after(6600, () => setMess((current) => {
        const next = current.splashes.filter((item) => item.id !== id);
        return next.length ? { ...current, splashes: next } : clean;
      }));
    });
  }

  function clear() {
    timers.current.forEach(window.clearTimeout);
    timers.current.clear();
    count.current = 0;
    setFlights([]);
    setMess(clean);
  }

  return { flights, splashes, level, toss, clear };
}
