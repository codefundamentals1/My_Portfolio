export type Point = { x: number; y: number };

export const capacity = 5;
const fishLifetime = 15_000;
const eatingTime = 2_000;
const napDelay = 4_000;
const wakeDelay = 500;
const digestTime = 8_000;

export const roofs = [
  { x: 12, y: 54 }, { x: 34, y: 49 }, { x: 54, y: 45 }, { x: 73, y: 42 }, { x: 90, y: 38 },
];

type Fish = Point & { id: number; expires: number };
type Activity =
  | { kind: "asleep"; digestAt: number }
  | { kind: "waking"; finish: number }
  | { kind: "awake"; napAt: number }
  | { kind: "jump"; to: Point; start: number; finish: number; target: number; remaining: Point[] }
  | { kind: "eat"; finish: number; target: number };

export type RooftopGame = {
  position: Point;
  activity: Activity;
  fullness: number;
  fish: Fish[];
  nextId: number;
  facing: 1 | -1;
};

export function createRooftopGame(): RooftopGame {
  return {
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

function hop(game: RooftopGame, target: number, path: Point[], now: number): RooftopGame {
  const [to, ...remaining] = path;
  const from = game.position;
  const duration = Math.round(260 + Math.min(380, Math.hypot(to.x - from.x, to.y - from.y) * 14));
  return {
    ...game,
    facing: to.x === from.x ? game.facing : to.x > from.x ? 1 : -1,
    activity: { kind: "jump", to, start: now, finish: now + duration, target, remaining },
  };
}

function lookForFish(game: RooftopGame, now: number): RooftopGame {
  const target = game.fish[0];
  if (!target) return game;
  const start = game.position;
  if (Math.hypot(target.x - start.x, target.y - start.y) < 2.5) {
    return { ...game, activity: { kind: "eat", finish: now + eatingTime, target: target.id } };
  }

  const left = Math.min(start.x, target.x);
  const right = Math.max(start.x, target.x);
  const path: Point[] = roofs.filter((roof) => roof.x > left + 8 && roof.x < right - 8);
  if (target.x < start.x) path.reverse();
  return hop(game, target.id, [...path, target], now);
}

export function wakeCat(game: RooftopGame, now: number): RooftopGame {
  const current = tickRooftop(game, now);
  if (current.activity.kind !== "asleep" || current.fullness >= capacity) return current;
  return { ...current, activity: { kind: "waking", finish: now + wakeDelay } };
}

export function placeFish(game: RooftopGame, point: Point, now: number): RooftopGame {
  const current = tickRooftop(game, now);
  const fish = { ...point, id: current.nextId, expires: now + fishLifetime };
  const next = { ...current, nextId: current.nextId + 1, fish: [...current.fish, fish] };
  return next.activity.kind === "awake" ? lookForFish(next, now) : next;
}

export function tickRooftop(game: RooftopGame, now: number): RooftopGame {
  const { activity } = game;
  const fish = game.fish.filter((item) => item.expires > now || (activity.kind === "eat" && activity.target === item.id));
  const current = fish.length === game.fish.length ? game : { ...game, fish };

  switch (activity.kind) {
    case "asleep": {
      if (now < activity.digestAt) return current;
      const fullness = Math.max(0, current.fullness - Math.floor((now - activity.digestAt) / digestTime) - 1);
      return sleep({ ...current, fullness }, now);
    }
    case "awake":
      return now >= activity.napAt ? sleep(current, now) : current;
    case "waking":
      return now < activity.finish ? current
        : lookForFish({ ...current, activity: { kind: "awake", napAt: now + napDelay } }, now);
    case "jump": {
      if (now < activity.finish) return current;
      const landed = { ...current, position: activity.to };
      if (!fish.some((item) => item.id === activity.target)) {
        return lookForFish({ ...landed, activity: { kind: "awake", napAt: now + napDelay } }, now);
      }
      return activity.remaining.length ? hop(landed, activity.target, activity.remaining, now)
        : { ...landed, activity: { kind: "eat", finish: now + eatingTime, target: activity.target } };
    }
    case "eat": {
      if (now < activity.finish) return current;
      const fed = {
        ...current,
        fullness: current.fullness + 1,
        fish: fish.filter((item) => item.id !== activity.target),
      };
      return fed.fullness >= capacity ? sleep(fed, now)
        : lookForFish({ ...fed, activity: { kind: "awake", napAt: now + napDelay } }, now);
    }
  }
}

export function rooftopDeadline({ activity, fish }: RooftopGame) {
  const nextActivity = activity.kind === "asleep" ? activity.digestAt
    : activity.kind === "awake" ? activity.napAt
    : activity.finish;
  return fish.reduce((earliest, item) => {
    return activity.kind === "eat" && activity.target === item.id
      ? earliest : Math.min(earliest, item.expires);
  }, nextActivity);
}
