import type { CSSProperties } from "react";
import { shelter, type Weather } from "./rooftopGame";

const chimneys = [{ x: 25, y: 48 }, { x: 64, y: 41 }, { x: 93, y: 37 }];
const drips = Array.from({ length: 36 }, (_, i) => ({
  x: (i * 67) % 112 - 5,
  duration: 510 + (i * 139) % 490,
  delay: -(i * 211) % 1000,
}));
const stars = Array.from({ length: 14 }, (_, i) => ({
  x: 17 + (i * 23) % 76,
  y: 3 + (i * 7) % 20,
  delay: -(i % 5) * 490,
}));

export function RooftopAtmosphere({ weather }: { weather: Weather }) {
  return (
    <div className="rooftop-atmosphere" aria-hidden="true">
      <div className="rooftop-window-light" />
      {weather === "night" && stars.map(({ x, y, delay }, i) => (
        <span key={i} className="rooftop-star" style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${delay}ms` }} />
      ))}
      {chimneys.map(({ x, y }, index) => (
        <div key={x} className="rooftop-chimney" style={{ left: `${x}%`, top: `${y}%` }}>
          {[0, 1, 2, 3].map((wisp) => (
            <i key={wisp} style={{ animationDelay: `${-wisp * 1150 - index * 615}ms` }} />
          ))}
        </div>
      ))}
      <img
        className="rooftop-shelter"
        src="/images/rooftop/shelter.webp"
        alt=""
        style={{ left: `${shelter.x}%`, top: `${shelter.y}%` }}
      />
      <img className="rooftop-foliage rooftop-foliage-overhead" src="/images/rooftop/maple.webp" alt="" />
      <img className="rooftop-foliage rooftop-foliage-street" src="/images/rooftop/maple.webp" alt="" />
      {weather === "rain" && (
        <div className="rooftop-rain">
          {drips.map(({ x, delay, duration }, i) => (
            <i key={i} style={{ left: `${x}%`, "--rain-delay": `${delay}ms`, "--rain-speed": `${duration}ms` } as CSSProperties} />
          ))}
        </div>
      )}
    </div>
  );
}
