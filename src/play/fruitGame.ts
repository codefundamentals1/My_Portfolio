export type Point = { x: number; y: number };

type Fruit = {
  symbol: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  spin: number;
  cutAge?: number;
};

export const roundSeconds = 30;
const symbols = ["🍊", "🍎", "🍉", "🍋", "🥝", "🍑"];

export function createRound() {
  return {
    fruit: [] as Fruit[],
    trail: [] as Point[],
    elapsed: 0,
    nextLaunch: 0,
    score: 0,
    aim: 0.5,
    showAim: false,
  };
}

export type FruitRound = ReturnType<typeof createRound>;

export function advance(round: FruitRound, seconds: number) {
  round.elapsed = Math.min(roundSeconds, round.elapsed + seconds);

  if (round.elapsed >= round.nextLaunch) {
    const first = round.nextLaunch === 0;
    const lanes = first ? [0.5] : Math.random() < 0.55 ? [0.28, 0.72] : [0.2 + Math.random() * 0.6];
    for (const lane of lanes) {
      round.fruit.push({
        symbol: first ? symbols[0] : symbols[Math.floor(Math.random() * symbols.length)],
        x: lane,
        y: 1.13,
        vx: first ? 0 : (0.5 - lane) * (0.12 + Math.random() * 0.45),
        vy: -1.95 - Math.random() * 0.24,
        angle: 0,
        spin: (Math.random() - 0.5) * 2,
      });
    }
    round.nextLaunch = round.elapsed + 0.83;
  }

  for (const fruit of round.fruit) {
    fruit.x += fruit.vx * seconds;
    fruit.vy += 2.65 * seconds;
    fruit.y += fruit.vy * seconds;
    fruit.angle += fruit.spin * seconds;
    if (fruit.cutAge !== undefined) fruit.cutAge += seconds;
  }
  round.fruit = round.fruit.filter((fruit) => fruit.y < 1.32 && (fruit.cutAge ?? 0) < 0.55);
}

export function crossesFruit(start: Point, end: Point, center: Point, radius: number) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared < 4) return false;
  const t = Math.max(0, Math.min(1, ((center.x - start.x) * dx + (center.y - start.y) * dy) / lengthSquared));
  return Math.hypot(center.x - start.x - t * dx, center.y - start.y - t * dy) <= radius;
}

const fruitRadius = (width: number) => Math.max(24, Math.min(38, width * 0.078));

export function cut(round: FruitRound, start: Point, end: Point, width: number, height: number) {
  if (round.elapsed >= roundSeconds) return;
  for (const fruit of round.fruit) {
    if (fruit.cutAge !== undefined) continue;
    const center = { x: fruit.x * width, y: fruit.y * height };
    if (center.y > height || !crossesFruit(start, end, center, fruitRadius(width))) continue;
    fruit.cutAge = 0;
    fruit.vy = Math.max(-0.18, fruit.vy * 0.35);
    round.score += 1;
  }
  round.trail = [...round.trail.slice(-6), start, end];
}

export function paintFruit(
  context: CanvasRenderingContext2D,
  round: FruitRound,
  width: number,
  height: number,
  trailOpacity: number,
) {
  context.clearRect(0, 0, width, height);
  const radius = fruitRadius(width);
  context.font = `${radius * 1.9}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
  context.textAlign = "center";
  context.textBaseline = "middle";

  for (const fruit of round.fruit) {
    context.save();
    context.translate(fruit.x * width, fruit.y * height);
    context.rotate(fruit.angle);
    if (fruit.cutAge === undefined) {
      context.fillText(fruit.symbol, 0, 0);
    } else {
      const separation = 4 + fruit.cutAge * radius * 2;
      context.globalAlpha = 1 - fruit.cutAge / 0.55;
      for (const side of [-1, 1]) {
        context.save();
        context.translate(side * separation, 0);
        context.rotate(side * fruit.cutAge);
        context.beginPath();
        context.rect(side < 0 ? -radius * 2 : 0, -radius * 2, radius * 2, radius * 4);
        context.clip();
        context.fillText(fruit.symbol, 0, 0);
        context.restore();
      }
    }
    context.restore();
  }

  if (round.showAim) {
    context.fillStyle = "#d7f68f";
    context.fillRect(round.aim * width - 1, height - 19, 2, 10);
  }

  if (trailOpacity > 0 && round.trail.length > 1) {
    context.beginPath();
    context.moveTo(round.trail[0].x, round.trail[0].y);
    for (const point of round.trail.slice(1)) context.lineTo(point.x, point.y);
    context.globalAlpha = trailOpacity;
    context.strokeStyle = "#d7f68f";
    context.lineWidth = 4;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.stroke();
    context.globalAlpha = 1;
  }
}
