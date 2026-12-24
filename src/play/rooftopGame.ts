export type Point = { x: number; y: number };
export type Weather = "sunny" | "night" | "rain";

export const capacity = 5;
const fishLifetime = 15_000;
const eatingTime = 2_000;
const idleTime = 2_700;
const wakeDelay = 500;
const digestTime = 8_000;

export const roofs = [
  { x: 12, y: 54 }, { x: 34, y: 49 }, { x: 54, y: 45 }, { x: 73, y: 42 }, { x: 90, y: 38 },
];
export const shelter = { x: 18, y: 54 };

type Fish = Point & { id: number; expires: number };
type Destination = number | "shelter" | "rest";
type Activity =
  | { kind: "asleep"; digestAt: number }
  | { kind: "waking"; finish: number }
  | { kind: "awake"; finish: number }
  | { kind: "grooming"; finish: number }
  | { kind: "gazing"; finish: number }
  | { kind: "settling"; finish: number }
  | { kind: "petting" }
  | { kind: "travel"; to: Point; start: number; finish: number; target: Destination; remaining: Point[] }
  | { kind: "eat"; finish: number; target: number };

export type RooftopGame = {
  weather: Weather;
  position: Point;
  activity: Activity;
  fullness: number;
  fish: Fish[];
  nextId: number;
  facing: 1 | -1;
};

export function createRooftopGame(): RooftopGame {
  return {
    weather: "sunny",
    position: roofs[2],
    activity: { kind: "asleep", digestAt: Infinity },
    fullness: 0,
    fish: [],
    nextId: 1,
    facing: 1,
  };
}

function sleep(game: RooftopGame, now: number): RooftopGame {
  return {
    ...game,
    activity: { kind: "asleep", digestAt: game.fullness > 0 ? now + digestTime : Infinity },
  };
}

function hop(game: RooftopGame, target: Destination, path: Point[], now: number): RooftopGame {
  const [to, ...remaining] = path;
  const from = game.position;
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const duration = target === "rest" ? Math.round(550 + distance * 95)
    : Math.round(210 + Math.min(530, distance * 19));
  return {
    ...game,
    facing: to.x === from.x ? game.facing : to.x > from.x ? 1 : -1,
    activity: { kind: "travel", to, start: now, finish: now + duration, target, remaining },
  };
}

function route(start: Point, target: Point) {
  const left = Math.min(start.x, target.x);
  const right = Math.max(start.x, target.x);
  const path: Point[] = roofs.filter((roof) => roof.x > left + 8 && roof.x < right - 8);
  if (target.x < start.x) path.reverse();
  return [...path, target];
}

function seekShelter(game: RooftopGame, now: number): RooftopGame {
  return game.position === shelter
    ? sleep(game, now)
    : hop(game, "shelter", route(game.position, shelter), now);
}

function gaze(game: RooftopGame, now: number): RooftopGame {
  return { ...game, activity: { kind: "gazing", finish: now + (game.weather === "night" ? 3_400 : 2_500) } };
}

function findRestingSpot(game: RooftopGame, now: number): RooftopGame {
  const { position } = game;
  const roof = roofs.reduce((nearest, item) => Math.abs(item.x - position.x) < Math.abs(nearest.x - position.x) ? item : nearest);
  const onGround = position.y > 70;
  const center = onGround ? 50 : roof.x;
  const range = onGround ? 34 : 4;
  const direction = position.x >= center + range ? -1 : position.x <= center - range ? 1 : game.facing;
  const x = onGround ? position.x + direction * 9
    : Math.max(roof.x - 6, Math.min(roof.x + 6, position.x + direction * 7));
  const y = position.y > 70 ? 97 - x * 0.1 : roof.y;
  return Math.hypot(x - position.x, y - position.y) < 2
    ? gaze(game, now)
    : hop(game, "rest", [{ x, y }], now);
}

function lookForFish(game: RooftopGame, now: number): RooftopGame {
  if (game.weather === "rain") return seekShelter(game, now);
  if (game.fullness >= capacity) return game;
  const target = game.fish[0];
  if (!target) return game;
  const start = game.position;
  if (Math.hypot(target.x - start.x, target.y - start.y) < 2.5) {
    return { ...game, activity: { kind: "eat", finish: now + eatingTime, target: target.id } };
  }

  return hop(game, target.id, route(start, target), now);
}

export function changeWeather(game: RooftopGame, weather: Weather, now: number): RooftopGame {
  if (game.weather === weather) return game;
  const next = { ...tickRooftop(game, now), weather };
  // Let an airborne cat finish her current landing before turning for cover.
  if (weather !== "rain" || next.activity.kind === "travel") return next;
  if (next.position === shelter && next.activity.kind === "asleep") return next;
  return seekShelter(next, now);
}

export function wakeCat(game: RooftopGame, now: number): RooftopGame {
  const current = tickRooftop(game, now);
  if (current.weather === "rain" || current.activity.kind !== "asleep" || current.fullness >= capacity) return current;
  return { ...current, activity: { kind: "waking", finish: now + wakeDelay } };
}

export function canPetCat({ weather, activity }: RooftopGame) {
  return weather !== "rain" && (activity.kind === "awake" || activity.kind === "grooming" ||
    activity.kind === "gazing" || activity.kind === "settling");
}

export function startPetting(game: RooftopGame): RooftopGame {
  return canPetCat(game) ? { ...game, activity: { kind: "petting" } } : game;
}

export function stopPetting(game: RooftopGame, now: number): RooftopGame {
  if (game.activity.kind !== "petting") return game;
  const current = tickRooftop(game, now);
  return lookForFish({ ...current, activity: { kind: "awake", finish: now + idleTime } }, now);
}

export function placeFish(game: RooftopGame, point: Point, now: number): RooftopGame {
  const current = tickRooftop(game, now);
  const fish = { ...point, id: current.nextId, expires: now + fishLifetime };
  const next = { ...current, nextId: current.nextId + 1, fish: [...current.fish, fish] };
  return next.activity.kind === "awake" || next.activity.kind === "gazing" ? lookForFish(next, now) : next;
}

export function tickRooftop(game: RooftopGame, now: number): RooftopGame {
  const { activity } = game;
  const fish = game.fish.filter((item) => item.expires > now || (activity.kind === "eat" && activity.target === item.id));
  const current = fish.length === game.fish.length ? game : { ...game, fish };

  switch (activity.kind) {
    case "petting": return current;
    case "asleep": {
      if (now < activity.digestAt) return current;
      const fullness = Math.max(0, current.fullness - Math.floor((now - activity.digestAt) / digestTime) - 1);
      return sleep({ ...current, fullness }, now);
    }
    case "awake":
      return now >= activity.finish ? findRestingSpot(current, now) : current;
    case "waking":
      return now < activity.finish ? current
        : lookForFish({ ...current, activity: { kind: "awake", finish: now + idleTime } }, now);
    case "grooming":
      if (now < activity.finish) return current;
      return current.fullness < capacity && fish.length ? lookForFish(current, now) : findRestingSpot(current, now);
    case "gazing":
      return now < activity.finish ? current : { ...current, activity: { kind: "settling", finish: now + 950 } };
    case "settling":
      return now < activity.finish ? current : sleep(current, now);
    case "travel": {
      if (now < activity.finish) return current;
      const landed = { ...current, position: activity.to };
      if (activity.target === "shelter") {
        return activity.remaining.length ? hop(landed, "shelter", activity.remaining, now) : sleep(landed, now);
      }
      if (current.weather === "rain") return seekShelter(landed, now);
      if (activity.target === "rest") {
        return landed.fullness < capacity && fish.length ? lookForFish(landed, now) : gaze(landed, now);
      }
      if (!fish.some((item) => item.id === activity.target)) {
        return lookForFish({ ...landed, activity: { kind: "awake", finish: now + idleTime } }, now);
      }
      return activity.remaining.length ? hop(landed, activity.target, activity.remaining, now)
        : { ...landed, activity: { kind: "eat", finish: now + eatingTime, target: activity.target } };
    }
    case "eat": {
      if (now < activity.finish) return current;
      return {
        ...current,
        fullness: current.fullness + 1,
        fish: fish.filter((item) => item.id !== activity.target),
        activity: { kind: "grooming", finish: now + (current.fullness + 1 === capacity ? 1_500 : 750) },
      };
    }
  }
}

export function rooftopDeadline({ activity, fish }: RooftopGame) {
  const nextActivity = activity.kind === "asleep" ? activity.digestAt
    : activity.kind === "petting" ? Infinity
    : activity.finish;
  return fish.reduce((earliest, item) => {
    return activity.kind === "eat" && activity.target === item.id
      ? earliest : Math.min(earliest, item.expires);
  }, nextActivity);
}
