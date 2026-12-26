import { playZoneUrl } from "@/lib/playZoneLinks";
import { links } from "./links";
import { projects, type Project } from "./projects";

export const LINKEDIN_URL = "https://www.linkedin.com/in/anish-raja-a1b694224";

export type FalconCommand = "fly" | "dive" | "sleep" | "wake" | "preen";

export interface QuizState {
  index: number;
  score: number;
}

export interface ChatContext {
  visitorName?: string | null;
  lastTopic?: string | null;
  quiz?: QuizState | null;
}

export interface TiaAction {
  label: string;
  href?: string;
  external?: boolean;
  copyEmail?: boolean;
}

export interface TiaReply {
  text: string;
  mood: "happy" | "curious" | "sleepy" | "proud";
  actions?: TiaAction[];
  suggestions?: string[];
  /** Optional live animation trigger for Kaira's sprite in TiaAssistant. */
  command?: FalconCommand;
  /** Conversation memory tag for smart follow-ups ("tell me more", "link?", "next"). */
  topic?: string;
  /** Undefined = unchanged, null = end quiz, object = active quiz state. */
  quiz?: QuizState | null;
}

interface KnowledgeEntry {
  id: string;
  keywords: string[];
  phrases?: string[];
  weight?: number;
  reply: (ctx: ResolvedContext) => TiaReply;
}

interface ResolvedContext {
  visitorName: string | null;
  lastTopic: string | null;
  quiz: QuizState | null;
  normalized: string;
  tokens: string[];
}

interface GameGuide {
  id: string;
  title: string;
  summary: string;
  details: string;
  controls: string;
  keywords: string[];
  phrases: string[];
}

interface QuizQuestion {
  prompt: string;
  options: [string, string, string];
  correctIndex: number;
  explanation: string;
}

export const starterPrompts = [
  "Who is Anish?",
  "Tell me about his projects",
  "What's in the Play Zone?",
  "Where does he work?",
  "Tell me a joke",
  "Do a dive!",
];

export const welcomeReply: TiaReply = {
  text: "Hi! I'm Kaira, Anish's falcon guide. What's your name? Ask me about Anish's work, projects, tech stack, or the 15 Play Zone games — or try \"Quiz me!\", \"Tell me a joke\", or \"Do a dive!\"",
  mood: "happy",
  suggestions: starterPrompts,
};

const NAME_PATTERNS = [
  /^(?:hi|hey|hello|hola|namaste)?[\s,!.]*(?:my name is|i am|i'm|im|call me|this is)\s+([a-z][a-z'-]{1,20})\b/i,
  /^it'?s\s+([a-z][a-z'-]{1,20})\b/i,
];

const NOT_A_NAME = new Set([
  "looking", "interested", "exploring", "visiting", "hiring", "here", "curious",
  "asking", "good", "great", "fine", "happy", "new", "from", "anish", "tia", "kaira",
  "sorry", "just", "trying", "wonder", "wondering", "bored", "back", "done",
  "who", "what", "where", "when", "why", "how", "yes", "no", "hey", "hello", "hi",
  "projects", "project", "skills", "skill", "experience", "work", "play", "playzone",
  "zone", "games", "game", "contact", "email", "github", "linkedin", "resume", "cv",
  "education", "college", "entnt", "mlsa", "velocity", "queuectl", "radmac", "help",
  "exploremate", "about", "menu", "info", "thanks", "thank", "bye", "ok", "okay",
  "quiz", "joke", "jokes", "coin", "dice", "die", "rps", "rock", "paper", "scissors",
  "fly", "soar", "dive", "hunt", "sleep", "nap", "wake", "preen", "pet", "flip",
  "roll", "fact", "facts", "secret", "summary", "pitch", "tldr", "recruiter", "time",
  "more", "next", "another", "link", "links", "source", "repo", "tech", "stack",
  "stop", "quit", "skip", "hint", "commands", "trick", "tricks",
]);

export function isValidVisitorName(value: string | null | undefined): value is string {
  if (!value) return false;
  const trimmed = value.trim();
  if (!/^[A-Za-z][A-Za-z'-]{1,16}$/.test(trimmed)) return false;
  if (trimmed.includes("'s") || trimmed.includes("s'")) return false;
  if (NOT_A_NAME.has(trimmed.toLowerCase())) return false;
  return true;
}

export function extractVisitorName(rawInput: string, awaitingName: boolean): string | null {
  const trimmed = rawInput.trim();
  for (const pattern of NAME_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match?.[1] && isValidVisitorName(match[1])) {
      return match[1].charAt(0).toUpperCase() + match[1].slice(1).toLowerCase();
    }
  }
  if (awaitingName && isValidVisitorName(trimmed)) {
    return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
  }
  return null;
}

export function buildNameGreeting(name: string): TiaReply {
  return {
    text: `Lovely to meet you, ${name}! I'll remember your name while you explore. Ask me anything about Anish, challenge me to a quiz, or tell me to do a falcon trick like "dive" or "preen"!`,
    mood: "happy",
    command: "preen",
    topic: "greeting",
    suggestions: ["Tell me about his projects", "Quiz me!", "Recruiter summary", "Do a dive!"],
  };
}

const skillGroups = [
  { category: "Languages", items: ["JavaScript", "Java", "C++", "Python"] },
  { category: "Frontend", items: ["React", "Redux", "Tailwind CSS", "HTML", "CSS"] },
  { category: "Backend", items: ["Node.js", "Express", "REST APIs", "Microservices"] },
  { category: "Databases", items: ["MySQL", "MongoDB", "MSSQL", "SQLite"] },
  { category: "Tools", items: ["Git", "Postman", "VS Code"] },
  { category: "Concepts", items: ["OOP", "Design patterns", "System design", "DSA"] },
];

const playZoneGameGuides: GameGuide[] = [
  {
    id: "avatar-studio",
    title: "Avatar Studio",
    summary: "Control Anish's 3D WebGL portrait, spotlight & food toss",
    details:
      "Switch between 6 expressions (Live, Neutral, Smile, Surprised, Wink, Sleepy), aim a Warm, Cool, or Violet spotlight, and toss ingredients (with escalating Startled → Angry → Weeping reactions!). Secret: try the Wink pose with the Violet spotlight.",
    controls: "Pointer/drag or arrow keys to move the spotlight; click buttons for expressions, lighting, and tosses.",
    keywords: ["avatar", "studio", "spotlight", "violet", "wink", "toss", "egg", "tomato", "onion"],
    phrases: ["avatar studio", "after hours", "food toss", "violet spotlight"],
  },
  {
    id: "slide-puzzle",
    title: "Slide Puzzle",
    summary: "3×3 and 4×4 sliding portrait puzzle with saved best moves",
    details:
      "Reassemble Anish's portrait tile by tile with a reference photo, move counter, and browser-saved fewest-moves record per board size. Every shuffle is generated from legal moves, so every board is guaranteed solvable.",
    controls: "Click adjacent tiles or use arrow keys to slide tiles into the empty slot.",
    keywords: ["slide", "puzzle", "tile", "tiles", "3x3", "4x4", "shuffle"],
    phrases: ["slide puzzle", "portrait puzzle"],
  },
  {
    id: "fruit-slice",
    title: "Fruit Slice",
    summary: "30-second canvas slicing game with saved best score",
    details:
      "Fast-paced 30-second arcade slicing built on HTML5 Canvas with glowing drag trails, Web Audio slice sound effects, and a saved high score.",
    controls: "Swipe/drag with your pointer or mouse to slice flying fruit before the 30-second clock hits zero.",
    keywords: ["fruit", "slice", "slicing", "canvas"],
    phrases: ["fruit slice", "slice game"],
  },
  {
    id: "pizza-machine",
    title: "Pizza Machine",
    summary: "Interactive oven, conveyor & customer queue simulator",
    details:
      "Run a playful mini pizzeria: load dough into the oven, pull the lever for sauce, cheese & pepperoni, bake, and press the green button to serve waiting customers (who get impatient and drop remarks like \"I'm starving.\"). Persists pizzas sold and earnings in your browser!",
    controls: "Click the dough → pull the lever → wait for baking → press the green button to sell.",
    keywords: ["pizza", "machine", "oven", "conveyor", "bakery", "dough", "pepperoni", "customer"],
    phrases: ["pizza machine", "pizza game", "bakery game"],
  },
  {
    id: "rooftop-cat",
    title: "Rooftop Cat",
    summary: "Cozy rooftop weather, feeding & petting scene",
    details:
      "Switch between Sunny, Night, and Rain weather (in the rain, she walks under shelter to stay dry!). Leave fish on the roofs, watch her fullness and nap cycle, wake her with a meow, and hold to pet her with purring audio. Syncs with Play Zone's global mute.",
    controls: "Tap a roof to drop a fish, tap the cat to wake her, hold to pet, and toggle Sunny/Night/Rain.",
    keywords: ["rooftop", "cat", "meow", "purr", "fish", "rain", "weather", "shelter"],
    phrases: ["rooftop cat", "cat game"],
  },
  {
    id: "chai-tapri",
    title: "Chai Tapri",
    summary: "Sunset roadside Indian chai stall brewing game",
    details:
      "Brew Regular, Adrak (ginger), or Masala chai for arriving customers: add water, milk, tea, sugar, and spices, light the burner, simmer to a rich boil without overflowing, strain into glass or kulhad, and serve! Saves cups sold and earnings in your browser.",
    controls: "Click or drag ingredients into the saucepan, toggle the burner, strain into the requested cup, and serve.",
    keywords: ["chai", "tapri", "tea", "masala", "adrak", "ginger", "kulhad", "stall"],
    phrases: ["chai tapri", "chai game", "tea stall"],
  },
  {
    id: "bubble-shoot",
    title: "Bubble Shoot",
    summary: "Bank-shot bubble matcher with levels & high score",
    details:
      "Aim off the side walls to match 3 or more colored bubbles and drop detached clusters for big combo points. Drag or move to aim accurately, then release to fire! Saves best score and highest level locally.",
    controls: "Drag or move pointer to aim, release to shoot (or ← → to aim and Space to fire).",
    keywords: ["bubble", "shoot", "shooter", "match", "bank"],
    phrases: ["bubble shoot", "bubble shooter", "bubble game"],
  },
  {
    id: "lily-leap",
    title: "Lily Leap",
    summary: "Nocturnal pond & road crossing (Frogger-inspired)",
    details:
      "Hop across neon avenue headlights and drifting cedar river rafts to fill all 5 lotus pads. Catch bonus fireflies (+30) when they land on open pads! Saves your best score.",
    controls: "Arrows / WASD to hop, swipe on the board, or use the mobile D-pad.",
    keywords: ["lily", "leap", "frog", "frogger", "pond", "lotus", "raft"],
    phrases: ["lily leap", "frogger"],
  },
  {
    id: "maze-munch",
    title: "Maze Munch",
    summary: "Circuit maze orb chaser (Pac-Man-inspired)",
    details:
      "Clear glowing orbs across a neon blueprint circuit maze while dodging 3 smart chasing bots. Grab power orbs to turn the tables and scoop center starfruits (+150). Saves your best score!",
    controls: "Arrows / WASD to steer, P to pause, swipe on the maze, or use the mobile D-pad.",
    keywords: ["maze", "munch", "pacman", "pac-man", "ghost", "ghosts", "orb", "orbs"],
    phrases: ["maze munch", "pac man", "pacman"],
  },
  {
    id: "drift-rock",
    title: "Drift Rock",
    summary: "Vector radar-HUD space shooter (Asteroids-inspired)",
    details:
      "Navigate zero-brake inertia physics, split cratered asteroids (Large 20 / Medium 50 / Small 100), and snatch bonus gold salvage crystals (+150). Saves your high score!",
    controls: "← → rotate, ↑ thrust, Space fire, P pause — plus touch buttons on mobile.",
    keywords: ["drift", "rock", "asteroid", "asteroids", "ship", "radar", "crystal"],
    phrases: ["drift rock", "asteroids"],
  },
  {
    id: "night-lane",
    title: "Night Lane",
    summary: "Midnight 4-lane expressway racer with near-miss bonuses",
    details:
      "Weave through glowing traffic on a wet midnight highway! Close passes earn +25 near-miss bonuses as speed climbs, with saved high scores.",
    controls: "← → or A/D to switch lanes; tap the left or right side on touch.",
    keywords: ["night", "lane", "racer", "racing", "car", "traffic", "highway"],
    phrases: ["night lane", "lane racer", "racing game", "car game"],
  },
  {
    id: "metro-hop",
    title: "Metro Hop",
    summary: "Endless city street & metro rail hopper (Road Hopper-inspired)",
    details:
      "Guide a courier duck across rush-hour lanes and flashing metro train crossings while picking up bonus coins (+3). Keep moving before the camera catches up! Saves your best score.",
    controls: "Arrows / WASD, tap forward / swipe on the board, or use the mobile D-pad.",
    keywords: ["metro", "hop", "hopper", "road", "train", "duck", "crossing"],
    phrases: ["metro hop", "road hopper", "realhopper", "crossy"],
  },
  {
    id: "sky-glide",
    title: "Sky Glide",
    summary: "Twilight rooftop flyer with wing badges (Flappy Bird-inspired)",
    details:
      "Soar between rooftop vent pipes with a lime-scarf sparrow against a moonlit skyline. Earn Bronze Glide, Silver Feather, Gold Wing, or Rooftop Ace badges! Saves your high score.",
    controls: "Tap, click, or press Space / ↑ to flap.",
    keywords: ["sky", "glide", "flappy", "bird", "pipes", "sparrow", "flyer"],
    phrases: ["sky glide", "flappy bird", "flappy"],
  },
  {
    id: "star-defense",
    title: "Star Defense",
    summary: "Vector alien wave shooter with shields (Space Invaders-inspired)",
    details:
      "Protect four destructible energy bunkers from marching alien saucers, crab drones, and squid scouts. Snipe the red command UFO for +100–250 bonus points! Saves your best score.",
    controls: "← → or A/D to move, Space to fire, P pause — plus touch controls on mobile.",
    keywords: ["star", "defense", "space", "invader", "invaders", "alien", "ufo", "shield"],
    phrases: ["star defense", "space invader", "space invaders"],
  },
  {
    id: "garden-pop",
    title: "Garden Pop",
    summary: "30-second illustrated gopher bonker (Whack-a-Mole-inspired)",
    details:
      "Bonk popping SVG gophers (+1) and golden crown gophers (+3) while dodging spark bombs (−3). Chain hits for up to a ×4 combo multiplier with saved best scores!",
    controls: "Tap/click burrows fast, or use number keys 1–9 on desktop.",
    keywords: ["garden", "pop", "whack", "mole", "gopher", "bomb", "combo"],
    phrases: ["garden pop", "whack a mole", "whack-a-mole", "mole game"],
  },
];

const projectAliases: Record<string, string[]> = {
  QueueCTL: ["queuectl", "queue", "job queue", "worker", "workers", "dead-letter", "dead letter", "dlq", "backoff", "commander", "cli", "crash", "audit"],
  RadMac: ["radmac", "music", "audio", "streaming", "stream", "playlist", "playlists", "ffmpeg", "songs", "favourites", "favorites"],
  ExploreMate: ["exploremate", "explore mate", "itinerary", "travel", "trip", "planner", "cohere", "live site", "live demo", "deployed"],
  "E-commerce app": ["e-commerce", "ecommerce", "e com", "store", "shop", "shopping", "cart", "checkout", "order", "mern", "jwt", "auth", "authentication"],
  "Flight booking system": ["flight", "flights", "booking", "airline", "seat", "seats", "fare", "passenger", "passengers", "relational", "schema"],
  "Crop market analysis": ["crop", "crops", "market", "forecast", "forecasting", "price", "prices", "agriculture", "pandas", "scikit", "sklearn", "machine learning"],
};

const TECH_PROJECT_INDEX: Array<{ label: string; aliases: string[]; match: (p: Project) => boolean }> = [
  { label: "Node.js", aliases: ["node", "nodejs", "node.js"], match: (p) => p.tech.some((t) => t.toLowerCase().includes("node")) },
  { label: "React", aliases: ["react", "reactjs", "react.js"], match: (p) => p.tech.some((t) => t.toLowerCase() === "react") },
  { label: "Express", aliases: ["express", "expressjs", "express.js"], match: (p) => p.tech.some((t) => t.toLowerCase() === "express") },
  { label: "MongoDB", aliases: ["mongodb", "mongo", "mongoose"], match: (p) => p.tech.some((t) => t.toLowerCase() === "mongodb") },
  { label: "SQL / SQLite", aliases: ["sql", "sqlite", "database"], match: (p) => p.tech.some((t) => /sql/i.test(t)) },
  { label: "Python", aliases: ["python", "pandas", "scikit", "scikit-learn", "sklearn"], match: (p) => p.tech.some((t) => /python|pandas|scikit/i.test(t)) },
  { label: "FFmpeg", aliases: ["ffmpeg"], match: (p) => p.tech.some((t) => /ffmpeg/i.test(t)) },
  { label: "Cohere API", aliases: ["cohere"], match: (p) => p.tech.some((t) => /cohere/i.test(t)) },
  { label: "JWT", aliases: ["jwt"], match: (p) => p.tech.some((t) => /jwt/i.test(t)) },
  { label: "Commander.js", aliases: ["commander", "commander.js"], match: (p) => p.tech.some((t) => /commander/i.test(t)) },
];

const JOKES = [
  "Why do peregrine falcons make great backend engineers? Zero latency on every dive — and they always catch the bug!",
  "Anish's motto is \"I don't fear complex projects. I fear unclear requirements.\" Mine is \"I don't fear tall heights. I fear empty twigs.\"",
  "Why did the SQL query break up with the NoSQL database? Too many unresolved relationships!",
  "A job queue walks into a bar, fails once, backs off exponentially, tries again... and honestly handles rejection better than most of us.",
  "Why did the developer wear glasses while debugging CSS? Because they couldn't C#... wait, wrong stack. Try flexbox!",
  "What's a falcon's favorite HTTP status code? 200 OK — smooth landing!",
];

const FUN_FACTS = [
  "In real life, a peregrine falcon's dive (called a stoop) can reach over 320 km/h (200 mph) — making it the fastest animal on Earth!",
  "Anish's Living Portrait in the hero is a 48×48 physics WebGL mesh with 16-direction gaze tracking. Try dragging it!",
  "Secret in the Play Zone: open Avatar Studio, pick the Wink expression, and switch the spotlight to Violet.",
  "QueueCTL was built specifically to survive worker crashes — failed jobs retry with exponential backoff before landing in a dead-letter queue.",
  "The Slide Puzzle in the Play Zone never gives you an unsolvable board because it shuffles using only legal tile moves.",
  "I run 100% locally inside your browser — no tracking, no API keys, and zero server wait times!",
];

const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    prompt: "Where does Anish currently work as a Software Engineer (Full-time)?",
    options: ["ENTNT", "Google", "Atlassian"],
    correctIndex: 0,
    explanation: "He started as an intern at ENTNT in Dec 2025 and moved to full-time Software Engineer in Jun 2026!",
  },
  {
    prompt: "Which project is highlighted as Anish's featured backend project?",
    options: ["RadMac", "QueueCTL", "ExploreMate"],
    correctIndex: 1,
    explanation: "QueueCTL is a Node.js + SQLite CLI job queue with retries, exponential backoff, crash recovery, and a dead-letter queue!",
  },
  {
    prompt: "Where did Anish earn his B.Tech in Computer Science (graduating May 2026)?",
    options: ["IIT Bombay", "NIT Surathkal", "IIIT Dharwad"],
    correctIndex: 2,
    explanation: "He graduated from IIIT Dharwad (Aug 2022 – May 2026), where he also contributed to Velocity and MLSA!",
  },
  {
    prompt: "How many interactive games are tucked inside Anish's Play Zone?",
    options: ["5 games", "10 games", "15 games"],
    correctIndex: 2,
    explanation: "Fifteen! The 5 originals (Avatar Studio, Slide Puzzle, Fruit Slice, Pizza Machine, Rooftop Cat), plus Chai Tapri, Bubble Shoot, and 8 arcade remakes (Lily Leap, Maze Munch, Drift Rock, Night Lane, Metro Hop, Sky Glide, Star Defense, and Garden Pop)!",
  },
  {
    prompt: "Which of Anish's projects currently has a live deployed URL you can try right now?",
    options: ["ExploreMate", "Flight booking system", "QueueCTL"],
    correctIndex: 0,
    explanation: "ExploreMate (the AI travel itinerary planner powered by Cohere API) has a live deployed app on Vercel!",
  },
];

let jokeCursor = 0;
let factCursor = 0;

function namePrefix(name: string | null) {
  return name ? `${name}, ` : "";
}

function nextJoke(name: string | null): TiaReply {
  const joke = JOKES[jokeCursor % JOKES.length];
  jokeCursor += 1;
  return {
    text: `${joke}${name ? `\n\n*smiling chirp* Hope that made you grin, ${name}!` : ""}`,
    mood: "happy",
    topic: "joke",
    suggestions: ["Another joke!", "Quiz me!", "Fun fact", "Do a dive!"],
  };
}

function nextFunFact(): TiaReply {
  const fact = FUN_FACTS[factCursor % FUN_FACTS.length];
  factCursor += 1;
  return {
    text: `Fun fact: ${fact}`,
    mood: "proud",
    topic: "fact",
    suggestions: ["Another fact!", "Tell me a joke", "What's in the Play Zone?"],
  };
}

function startQuiz(name: string | null): TiaReply {
  const q = QUIZ_QUESTIONS[0];
  return {
    text: `Kree! Let's play the Anish Trivia Quiz, ${name ?? "friend"}! (5 quick questions)\n\nQ1/5: ${q.prompt}`,
    mood: "happy",
    topic: "quiz",
    quiz: { index: 0, score: 0 },
    suggestions: [...q.options],
  };
}

function handleQuizAnswer(ctx: ResolvedContext): TiaReply {
  const quiz = ctx.quiz!;
  const q = QUIZ_QUESTIONS[quiz.index];

  if (/\b(stop|quit|exit|cancel|end|skip quiz|nevermind)\b/.test(ctx.normalized)) {
    return {
      text: `Quiz paused! You scored ${quiz.score}/${quiz.index} so far. Ask me anything about Anish or say "Quiz me!" anytime to restart.`,
      mood: "happy",
      topic: "greeting",
      quiz: null,
      suggestions: starterPrompts.slice(0, 4),
    };
  }

  let pickedIndex = -1;
  const trimmed = ctx.normalized;
  if (/^(?:a|1|option a|first)\b/.test(trimmed)) pickedIndex = 0;
  else if (/^(?:b|2|option b|second)\b/.test(trimmed)) pickedIndex = 1;
  else if (/^(?:c|3|option c|third)\b/.test(trimmed)) pickedIndex = 2;
  else {
    q.options.forEach((opt, idx) => {
      const lower = opt.toLowerCase();
      if (trimmed === lower || trimmed.includes(lower) || lower.includes(trimmed)) {
        if (pickedIndex === -1) pickedIndex = idx;
      }
    });
  }

  if (pickedIndex === -1) {
    return {
      text: `We're on Q${quiz.index + 1}/5! Pick one of the choices below (or say "stop quiz" to exit):\n\n${q.prompt}`,
      mood: "curious",
      topic: "quiz",
      quiz,
      suggestions: [...q.options],
    };
  }

  const correct = pickedIndex === q.correctIndex;
  const newScore = quiz.score + (correct ? 1 : 0);
  const nextIndex = quiz.index + 1;
  const feedback = correct
    ? `Spot on! ${q.explanation}`
    : `Close! The answer is ${q.options[q.correctIndex]}. ${q.explanation}`;

  if (nextIndex >= QUIZ_QUESTIONS.length) {
    const badge =
      newScore === QUIZ_QUESTIONS.length
        ? "Golden Feather! Perfect score!"
        : newScore >= 4
          ? "Sharp falcon eyes!"
          : newScore >= 2
            ? "Nice gliding!"
            : "Great warm-up flight!";
    return {
      text: `${feedback}\n\nFinal score: ${newScore}/${QUIZ_QUESTIONS.length} — ${badge}${ctx.visitorName ? ` Thanks for playing, ${ctx.visitorName}!` : ""}`,
      mood: newScore >= 3 ? "proud" : "happy",
      command: newScore >= 4 ? "fly" : "preen",
      topic: "quiz-done",
      quiz: null,
      actions: [
        { label: "Enter Play Zone", href: playZoneUrl, external: true },
        { label: "Explore Projects", href: "#work" },
      ],
      suggestions: ["Play quiz again", "Tell me a joke", "How can I contact him?"],
    };
  }

  const nextQ = QUIZ_QUESTIONS[nextIndex];
  return {
    text: `${feedback}\n\nScore: ${newScore}/${nextIndex}\n\nQ${nextIndex + 1}/5: ${nextQ.prompt}`,
    mood: correct ? "proud" : "curious",
    topic: "quiz",
    quiz: { index: nextIndex, score: newScore },
    suggestions: [...nextQ.options],
  };
}

function playRps(choice: "rock" | "paper" | "scissors", name: string | null): TiaReply {
  const moves = ["rock", "paper", "scissors"] as const;
  const kairaMove = moves[Math.floor(Math.random() * moves.length)];
  const emoji = { rock: "Rock", paper: "Paper", scissors: "Scissors" };
  let outcome: string;
  let mood: TiaReply["mood"] = "happy";
  let command: FalconCommand | undefined;

  if (choice === kairaMove) {
    outcome = "It's a tie! Great minds glide alike.";
  } else if (
    (choice === "rock" && kairaMove === "scissors") ||
    (choice === "paper" && kairaMove === "rock") ||
    (choice === "scissors" && kairaMove === "paper")
  ) {
    outcome = `You win, ${name ?? "friend"}! *impressed wing flap*`;
    mood = "proud";
    command = "preen";
  } else {
    outcome = "I win that round! Kree! Rematch?";
    mood = "happy";
    command = "fly";
  }

  return {
    text: `You picked ${emoji[choice]} — I picked ${emoji[kairaMove]}!\n${outcome}`,
    mood,
    command,
    topic: "rps",
    suggestions: ["Rock", "Paper", "Scissors", "Quiz me!"],
  };
}

function formatProjectReply(project: Project): TiaReply {
  const actions: TiaAction[] = [];
  if (project.live) {
    actions.push({ label: "Open live site", href: project.live, external: true });
  }
  if (project.code) {
    actions.push({ label: "View source code", href: project.code, external: true });
  }
  actions.push({ label: "Jump to Projects", href: "#work" });

  const idx = projects.findIndex((item) => item.title === project.title);
  const nextProject = projects[(idx + 1) % projects.length];
  const altProject = projects[(idx + 2) % projects.length];

  const extraNote =
    project.title === "Flight booking system"
      ? "\n\nNote: This one focuses on relational SQL schema design and does not have a public GitHub repo linked on the portfolio."
      : "";

  return {
    text: `${project.title} — ${project.summary}.\n\n${project.description}${extraNote}\n\nTech: ${project.tech.join(", ")} (${project.categories.join(" / ")}).`,
    mood: "proud",
    topic: `project:${project.title}`,
    actions,
    suggestions: [`Tell me about ${nextProject.title}`, `Tell me about ${altProject.title}`, "How can I contact him?"],
  };
}

function formatGameGuide(game: GameGuide): TiaReply {
  return {
    text: `${game.title} — ${game.summary}\n\n${game.details}\n\nControls: ${game.controls}`,
    mood: "happy",
    topic: `game:${game.id}`,
    actions: [{ label: "Enter Play Zone", href: playZoneUrl, external: true }],
    suggestions: [
      ...playZoneGameGuides.filter((g) => g.id !== game.id).slice(0, 2).map((g) => `Tell me about ${g.title}`),
      "What's in the Play Zone?",
    ],
  };
}

function getTimeReply(name: string | null): TiaReply {
  const now = new Date();
  const hour = now.getHours();
  const period = hour < 12 ? "morning" : hour < 17 ? "afternoon" : hour < 21 ? "evening" : "night";
  const formatted = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return {
    text: `Good ${period}${name ? `, ${name}` : ""}! It's ${formatted} on your device right now. Ready to explore Anish's portfolio?`,
    mood: period === "night" ? "sleepy" : "happy",
    topic: "greeting",
    suggestions: starterPrompts.slice(0, 4),
  };
}

function normalize(input: string) {
  return input
    .toLowerCase()
    .replace(/[^\w\s+#.-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(text: string) {
  return text
    .split(/[^a-z0-9+#]+/)
    .filter((token) => token.length > 0);
}

// Lightweight Levenshtein distance for small typos (e.g., "skils", "experiance").
function editDistance(a: string, b: string) {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 3;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

function scoreMatch(normalized: string, tokens: string[], keywords: string[], phrases: string[] = []) {
  let score = 0;

  for (const phrase of phrases) {
    if (normalized.includes(phrase)) {
      score += 6 + phrase.split(" ").length;
    }
  }

  for (const keyword of keywords) {
    const key = keyword.toLowerCase();
    if (key.includes(" ") || key.includes("-") || key.includes(".")) {
      if (normalized.includes(key)) score += 4.5;
      continue;
    }
    if (tokens.includes(key)) {
      score += key.length >= 5 ? 3.5 : 2.5;
      continue;
    }
    if (key.length >= 4 && tokens.some((token) => token.length >= 4 && token.startsWith(key))) {
      score += 2.2;
      continue;
    }
    if (key.length >= 5 && tokens.some((token) => token.length >= 4 && editDistance(token, key) <= 1)) {
      score += 2;
    }
  }

  return score;
}

function handleFollowUp(ctx: ResolvedContext): TiaReply | null {
  const { normalized, lastTopic, visitorName } = ctx;
  if (!lastTopic) return null;

  const wantsMore = /^(?:tell me more|more|more info|more details|details|explain more|go on|elaborate)\b/.test(normalized);
  const wantsNext = /^(?:next|another|one more|another one|next one|show another|more jokes?)\b/.test(normalized);
  const wantsLink = /\b(?:link|links|url|github|repo|source|code|live)\b/.test(normalized) && ctx.tokens.length <= 4;
  const wantsTech = /^(?:tech|stack|what tech|what stack|built with|tools?)\??$/.test(normalized);

  if (lastTopic === "joke" && (wantsNext || wantsMore)) {
    return nextJoke(visitorName);
  }
  if (lastTopic === "fact" && (wantsNext || wantsMore)) {
    return nextFunFact();
  }

  if (lastTopic.startsWith("project:")) {
    const title = lastTopic.slice("project:".length);
    const idx = projects.findIndex((p) => p.title === title);
    const project = idx >= 0 ? projects[idx] : null;
    if (!project) return null;

    if (wantsNext) {
      return formatProjectReply(projects[(idx + 1) % projects.length]);
    }
    if (wantsTech) {
      return {
        text: `${project.title} uses: ${project.tech.join(", ")} (categories: ${project.categories.join(", ")}).`,
        mood: "proud",
        topic: lastTopic,
        actions: project.code ? [{ label: "View source code", href: project.code, external: true }] : undefined,
        suggestions: ["Link?", "Next project", "What are his skills?"],
      };
    }
    if (wantsLink) {
      const parts: string[] = [];
      const actions: TiaAction[] = [];
      if (project.live) {
        parts.push(`Live site: ${project.live}`);
        actions.push({ label: "Open live site", href: project.live, external: true });
      }
      if (project.code) {
        parts.push(`Source code: ${project.code}`);
        actions.push({ label: "View source code", href: project.code, external: true });
      }
      if (parts.length === 0) {
        parts.push(`${project.title} doesn't have a public repository or live URL linked yet.`);
      }
      return {
        text: parts.join("\n"),
        mood: "happy",
        topic: lastTopic,
        actions: actions.length ? actions : [{ label: "Jump to Projects", href: "#work" }],
        suggestions: ["Next project", "How can I contact him?"],
      };
    }
    if (wantsMore) {
      return {
        text: `${project.title} highlights:\n• ${project.summary}\n• ${project.description}\n• Stack: ${project.tech.join(", ")}`,
        mood: "proud",
        topic: lastTopic,
        actions: [
          ...(project.live ? [{ label: "Open live site", href: project.live, external: true }] : []),
          ...(project.code ? [{ label: "View source code", href: project.code, external: true }] : []),
        ],
        suggestions: ["Next project", "Who is Anish?"],
      };
    }
  }

  if (lastTopic.startsWith("game:")) {
    const id = lastTopic.slice("game:".length);
    const idx = playZoneGameGuides.findIndex((g) => g.id === id);
    if (idx >= 0) {
      if (wantsNext) return formatGameGuide(playZoneGameGuides[(idx + 1) % playZoneGameGuides.length]);
      if (wantsMore || wantsLink) return formatGameGuide(playZoneGameGuides[idx]);
    }
  }

  if (lastTopic === "experience" && wantsMore) {
    return {
      text: "Duration breakdown:\n• ENTNT: 1 yr 1 mo total (Intern Dec 2025 – May 2026, Full-time Jun 2026 – Present)\n• MLSA IIIT Dharwad: 9 mos (Nov 2024 – Jul 2025)\n• Velocity, IIIT Dharwad: 2 yrs 1 mo (Apr 2023 – Apr 2025)",
      mood: "proud",
      topic: "experience",
      actions: [{ label: "View Experience", href: "#experience" }],
      suggestions: ["Recruiter summary", "Tell me about his projects"],
    };
  }

  return null;
}

function findTechProjectMatch(ctx: ResolvedContext): TiaReply | null {
  const asksForProjects = /\b(?:project|projects|built|build|using|use|uses|with|made|app|apps|show|which)\b/.test(ctx.normalized);
  if (!asksForProjects) return null;

  for (const entry of TECH_PROJECT_INDEX) {
    const hit = entry.aliases.some((alias) => {
      if (alias.includes(".")) return ctx.normalized.includes(alias);
      return ctx.tokens.includes(alias);
    });
    if (!hit) continue;
    const matched = projects.filter(entry.match);
    if (matched.length >= 2) {
      return {
        text: `Projects using ${entry.label} (${matched.length}):\n\n${matched.map((p) => `• ${p.title} — ${p.summary} (${p.tech.join(", ")})`).join("\n")}`,
        mood: "proud",
        topic: "projects",
        actions: [{ label: "Open Projects", href: "#work" }],
        suggestions: matched.map((p) => `Tell me about ${p.title}`),
      };
    }
  }

  return null;
}

const knowledgeEntries: KnowledgeEntry[] = [
  {
    id: "privacy-phone",
    keywords: ["phone", "mobile", "number", "call", "whatsapp", "telephone", "cell", "address", "home"],
    phrases: ["phone number", "mobile number", "contact number", "home address", "where does he live"],
    weight: 2.4,
    reply: () => ({
      text: "I keep Anish's personal phone number and exact address private — wings sealed! The best way to reach him is by email, LinkedIn, or GitHub.",
      mood: "curious",
      topic: "contact",
      actions: [
        { label: "Email Anish", href: `mailto:${links.email}` },
        { label: "Copy email", copyEmail: true },
        { label: "LinkedIn", href: LINKEDIN_URL, external: true },
      ],
      suggestions: ["Who is Anish?", "Where does he work?"],
    }),
  },
  // Live Falcon Commands
  {
    id: "cmd-dive",
    keywords: ["dive", "stoop", "hunt", "catch", "firefly", "swoop"],
    phrases: ["do a dive", "go hunt", "chase firefly", "catch firefly", "peregrine dive"],
    weight: 2.0,
    reply: ({ visitorName }) => ({
      text: `Watch closely, ${visitorName ?? "friend"}! *tucks wings and dives like a real peregrine!*`,
      mood: "proud",
      command: "dive",
      topic: "trick",
      suggestions: ["Fly around!", "Preen yourself", "Fun fact"],
    }),
  },
  {
    id: "cmd-fly",
    keywords: ["fly", "soar", "glide", "flip", "spin", "zoom", "laps"],
    phrases: ["do a flip", "fly around", "take a lap", "go fly", "show me you fly", "stretch wings"],
    weight: 1.9,
    reply: ({ visitorName }) => ({
      text: `Wheee! Taking a smooth lap just for you${visitorName ? `, ${visitorName}` : ""}! *spreads wings*`,
      mood: "happy",
      command: "fly",
      topic: "trick",
      suggestions: ["Do a dive!", "Take a nap", "Quiz me!"],
    }),
  },
  {
    id: "cmd-sleep",
    keywords: ["sleep", "nap", "sleepy", "bedtime", "snooze", "rest"],
    phrases: ["go to sleep", "take a nap", "good night", "goodnight"],
    weight: 1.9,
    reply: () => ({
      text: "*fluffs feathers and closes eyes* Wake me whenever you want to explore again... zZz",
      mood: "sleepy",
      command: "sleep",
      topic: "trick",
      suggestions: ["Wake up!", "Tell me a joke"],
    }),
  },
  {
    id: "cmd-wake",
    keywords: ["wake", "awake", "wakey", "rise"],
    phrases: ["wake up", "rise and shine"],
    weight: 2.0,
    reply: ({ visitorName }) => ({
      text: `Kree! Wide awake and smiling${visitorName ? `, ${visitorName}` : ""}! What should we check out next?`,
      mood: "happy",
      command: "wake",
      topic: "trick",
      suggestions: ["Do a dive!", "Tell me about his projects", "Quiz me!"],
    }),
  },
  {
    id: "cmd-preen",
    keywords: ["preen", "pet", "pat", "scritches", "cuddle", "boop", "treat", "snack"],
    phrases: ["good girl", "good bird", "good falcon", "pet kaira", "ruffle feathers"],
    weight: 1.9,
    reply: ({ visitorName }) => ({
      text: `*happy feather ruffle* Aww, thank you${visitorName ? `, ${visitorName}` : ""}! Dropping a lucky feather for you.`,
      mood: "happy",
      command: "preen",
      topic: "trick",
      suggestions: ["Fly around!", "Quiz me!", "Tell me a joke"],
    }),
  },
  // Mini-games & Playful interactions
  {
    id: "quiz",
    keywords: ["quiz", "trivia", "test", "challenge"],
    phrases: ["quiz me", "play a quiz", "play quiz", "test me", "play quiz again", "trivia game"],
    weight: 2.1,
    reply: ({ visitorName }) => startQuiz(visitorName),
  },
  {
    id: "joke",
    keywords: ["joke", "jokes", "laugh", "funny", "pun", "puns", "humor", "humour"],
    phrases: ["tell me a joke", "make me laugh", "another joke", "falcon joke", "coding joke"],
    weight: 2.0,
    reply: ({ visitorName }) => nextJoke(visitorName),
  },
  {
    id: "fact",
    keywords: ["fact", "facts", "trivia", "surprise", "easter", "secret"],
    phrases: ["fun fact", "did you know", "surprise me", "another fact", "easter egg", "hidden secret"],
    weight: 1.9,
    reply: () => nextFunFact(),
  },
  {
    id: "coin",
    keywords: ["coin", "heads", "tails", "toss"],
    phrases: ["flip a coin", "coin flip", "toss a coin", "heads or tails"],
    weight: 2.0,
    reply: () => {
      const side = Math.random() < 0.5 ? "Heads" : "Tails";
      return {
        text: `*flicks a shiny coin with a talon* ... It landed on ${side}!`,
        mood: "happy",
        topic: "coin",
        suggestions: ["Flip a coin", "Roll a dice", "Rock Paper Scissors"],
      };
    },
  },
  {
    id: "dice",
    keywords: ["dice", "die", "d6", "roll"],
    phrases: ["roll a dice", "roll dice", "roll a die", "random number"],
    weight: 2.0,
    reply: () => {
      const n = 1 + Math.floor(Math.random() * 6);
      return {
        text: `*clatter-clatter* Rolled a ${n}!${n === 6 ? " Lucky six!" : ""}`,
        mood: n === 6 ? "proud" : "happy",
        topic: "dice",
        suggestions: ["Roll a dice", "Flip a coin", "Quiz me!"],
      };
    },
  },
  {
    id: "rps-start",
    keywords: ["rps", "rock", "paper", "scissors"],
    phrases: ["rock paper scissors", "play rps", "play rock paper scissors"],
    weight: 1.8,
    reply: ({ normalized, visitorName }) => {
      if (/\brock\b/.test(normalized) && !/paper/.test(normalized)) return playRps("rock", visitorName);
      if (/\bpaper\b/.test(normalized) && !/rock/.test(normalized)) return playRps("paper", visitorName);
      if (/\bscissors\b/.test(normalized) && !/rock/.test(normalized)) return playRps("scissors", visitorName);
      return {
        text: "Let's play Rock-Paper-Scissors! Pick your move:",
        mood: "happy",
        topic: "rps",
        suggestions: ["Rock", "Paper", "Scissors"],
      };
    },
  },
  {
    id: "time",
    keywords: ["time", "clock"],
    phrases: ["what time is it", "current time", "what's the time", "whats the time"],
    weight: 1.8,
    reply: ({ visitorName }) => getTimeReply(visitorName),
  },
  {
    id: "help",
    keywords: ["help", "commands", "menu", "guide", "options"],
    phrases: ["what can you do", "how to use", "things to ask", "show commands"],
    weight: 1.6,
    reply: () => ({
      text: "Here's what we can do together:\n• Ask about Anish: bio, ENTNT/MLSA/Velocity, skills, education, certs, or a 30-second recruiter summary\n• Ask about any of his 6 projects (or by tech like \"projects using React\")\n• Explore all 15 Play Zone games (controls, Full View mode, high scores & secrets!)\n• Play with me: \"Quiz me!\", \"Tell me a joke\", \"Flip a coin\", \"Roll a dice\", \"Rock Paper Scissors\"\n• Falcon tricks: \"Fly around!\", \"Do a dive!\", \"Preen yourself\", \"Take a nap\"",
      mood: "happy",
      topic: "help",
      suggestions: ["Recruiter summary", "Quiz me!", "Do a dive!", "Tell me a joke"],
    }),
  },
  // Deep Portfolio & Profile Knowledge
  {
    id: "recruiter-summary",
    keywords: ["recruiter", "tldr", "pitch", "elevator", "overview", "hire", "hiring"],
    phrases: ["recruiter summary", "30 second pitch", "pitch him", "elevator pitch", "tl dr", "quick summary", "why hire him"],
    weight: 1.9,
    reply: ({ visitorName }) => ({
      text: `30-second summary${visitorName ? ` for you, ${visitorName}` : ""}:\n\n• Software Engineer (Full-time) at ENTNT; B.Tech CS, IIIT Dharwad (May 2026)\n• Core focus: Backend-first & Full-stack (Node.js, Express, REST APIs, Microservices, SQL/MongoDB, React)\n• Experience: ENTNT (1 yr 1 mo), MLSA open source (9 mos), Velocity senior web dev (2 yrs 1 mo)\n• Standout build: QueueCTL (crash-resilient CLI job queue in Node.js & SQLite)\n• Certified: Problem Solving (Intermediate & Java), regular DSA practice`,
      mood: "proud",
      topic: "recruiter",
      actions: [
        { label: "Email Anish", href: `mailto:${links.email}` },
        { label: "LinkedIn", href: LINKEDIN_URL, external: true },
        { label: "GitHub", href: links.github, external: true },
      ],
      suggestions: ["Tell me about QueueCTL", "How much experience?", "How can I contact him?"],
    }),
  },
  {
    id: "experience-duration",
    keywords: ["fresher", "senior", "duration", "years", "months", "total"],
    phrases: ["how much experience", "years of experience", "total experience", "is he a fresher", "where did he intern", "how long at entnt"],
    weight: 1.6,
    reply: () => ({
      text: "Anish isn't starting from scratch — he has:\n• ENTNT: 1 year 1 month total (Intern Dec 2025 – May 2026 → Full-time Jun 2026 – Present)\n• MLSA IIIT Dharwad: 9 months as Open Source Developer (Nov 2024 – Jul 2025)\n• Velocity, IIIT Dharwad: 2 years 1 month as Senior Web Developer (Apr 2023 – Apr 2025)",
      mood: "proud",
      topic: "experience",
      actions: [{ label: "View Experience", href: "#experience" }],
      suggestions: ["Recruiter summary", "Tell me about his projects"],
    }),
  },
  {
    id: "who-is-anish",
    keywords: ["anish", "raja", "bio", "summary", "intro", "introduction", "profile", "background", "yourself"],
    phrases: ["who is anish", "tell me about anish", "about anish", "what does he do", "what does anish do", "introduce anish", "about him", "who is he"],
    reply: () => ({
      text: "Anish Raja is a Software Engineer at ENTNT and a 2026 Computer Science (B.Tech) graduate from IIIT Dharwad. He's backend-first and full-stack: he builds REST APIs, database schemas, microservices, and resilient job queues, and ships them through to React front ends. He also practices DSA regularly.\n\nHis motto: \"I don't fear complex projects. I fear unclear requirements.\"",
      mood: "proud",
      topic: "bio",
      actions: [
        { label: "About section", href: "#about" },
        { label: "Explore projects", href: "#work" },
      ],
      suggestions: ["Where does he work?", "Recruiter summary", "Tell me about his projects"],
    }),
  },
  {
    id: "location",
    keywords: ["location", "city", "country", "india", "karnataka", "dharwad", "based", "where"],
    phrases: ["where is he", "where is anish", "where is he based", "where is he from", "based in"],
    reply: () => ({
      text: "Anish is based in Dharwad, Karnataka, India — where he also completed his B.Tech in Computer Science at IIIT Dharwad.",
      mood: "happy",
      topic: "location",
      actions: [{ label: "Contact section", href: "#contact" }],
      suggestions: ["Tell me about his education", "Where does he work?"],
    }),
  },
  {
    id: "experience",
    keywords: ["experience", "work", "job", "jobs", "career", "company", "companies", "entnt", "mlsa", "velocity", "intern", "internship", "role", "roles", "resume", "cv", "timeline", "history"],
    phrases: ["where does he work", "work experience", "work history", "current job", "current role", "software engineer"],
    reply: () => ({
      text: "Here's Anish's experience:\n\n• ENTNT — Software Engineer (Full-time), Jun 2026 – Present\n• ENTNT — Software Engineer Intern, Dec 2025 – May 2026\n• MLSA IIIT Dharwad — Open Source Developer, Nov 2024 – Jul 2025\n• Velocity, IIIT Dharwad — Senior Web Developer, Apr 2023 – Apr 2025",
      mood: "proud",
      topic: "experience",
      actions: [{ label: "View Experience", href: "#experience" }],
      suggestions: ["Tell me more", "Tell me about ENTNT", "What are his skills?"],
    }),
  },
  {
    id: "entnt",
    keywords: ["entnt", "fulltime", "current"],
    phrases: ["at entnt", "about entnt", "full time"],
    weight: 1.4,
    reply: () => ({
      text: "Anish works as a Software Engineer at ENTNT! He started as a Software Engineer Intern (Dec 2025 – May 2026) and moved into a full-time Software Engineer role in June 2026 (1 year 1 month total).",
      mood: "proud",
      topic: "experience",
      actions: [{ label: "Jump to Experience", href: "#experience" }],
      suggestions: ["What about MLSA?", "What about Velocity?", "Tell me about his projects"],
    }),
  },
  {
    id: "mlsa",
    keywords: ["mlsa", "microsoft", "open source", "opensource"],
    phrases: ["open source", "at mlsa"],
    weight: 1.5,
    reply: () => ({
      text: "Anish served as an Open Source Developer with MLSA IIIT Dharwad from November 2024 to July 2025 (9 months) in Dharwad, Karnataka.",
      mood: "happy",
      topic: "experience",
      actions: [{ label: "Jump to Experience", href: "#experience" }],
      suggestions: ["Where does he work now?", "Tell me about his projects"],
    }),
  },
  {
    id: "velocity",
    keywords: ["velocity", "senior", "club"],
    phrases: ["at velocity", "senior web developer"],
    weight: 1.5,
    reply: () => ({
      text: "At Velocity, IIIT Dharwad, Anish was a Senior Web Developer from April 2023 to April 2025 (2 years 1 month) in Dharwad, Karnataka.",
      mood: "happy",
      topic: "experience",
      actions: [{ label: "Jump to Experience", href: "#experience" }],
      suggestions: ["What about MLSA?", "Tell me about his skills"],
    }),
  },
  {
    id: "education",
    keywords: ["education", "college", "university", "degree", "btech", "b.tech", "iiit", "iiitdwd", "graduate", "graduated", "graduation", "school", "cse", "computer", "science", "swami", "nityanand", "study", "studied"],
    phrases: ["computer science", "high school", "when did he graduate", "where did he study", "which college", "graduation date"],
    reply: () => ({
      text: "Education:\n• Indian Institute of Information Technology (IIIT) Dharwad — B.Tech in Computer Science (Aug 2022 – May 2026)\n• Swami Nityanand International Academy — High School Diploma",
      mood: "happy",
      topic: "education",
      actions: [{ label: "About section", href: "#about" }],
      suggestions: ["Any certifications?", "Where does he work?"],
    }),
  },
  {
    id: "certifications",
    keywords: ["cert", "certs", "certification", "certifications", "certificate", "certificates", "badge", "credential", "credentials", "dsa", "algorithms"],
    phrases: ["problem solving", "data structures"],
    reply: () => ({
      text: "Anish holds certifications in:\n• Problem Solving (Intermediate)\n• Problem Solving (Java)\n\nHe also practices data structures & algorithms regularly.",
      mood: "proud",
      topic: "certifications",
      actions: [{ label: "View Skills", href: "#skills" }],
      suggestions: ["What are his skills?", "Tell me about his projects"],
    }),
  },
  {
    id: "skills",
    keywords: ["skill", "skills", "stack", "tech", "technology", "technologies", "language", "languages", "framework", "frameworks", "tool", "tools", "database", "databases", "db", "frontend", "backend", "microservice", "microservices", "system", "design", "oop", "javascript", "java", "cpp", "c++", "python", "react", "redux", "tailwind", "node", "nodejs", "express", "rest", "api", "apis", "mysql", "mongodb", "mssql", "sqlite", "git", "postman"],
    phrases: ["tech stack", "what does he know", "what languages", "system design", "back-end operations", "top skills", "what he works with", "what he uses"],
    reply: () => ({
      text: `Anish's toolkit:\n\n${skillGroups.map(({ category, items }) => `• ${category}: ${items.join(", ")}`).join("\n")}\n\nHis LinkedIn top skills highlight Microservices, Back-end Operations, and Systems Design.`,
      mood: "proud",
      topic: "skills",
      actions: [{ label: "Jump to Skills", href: "#skills" }],
      suggestions: ["Projects using React", "Show his backend projects"],
    }),
  },
  {
    id: "projects-overview",
    keywords: ["project", "projects", "build", "built", "portfolio", "apps", "app", "repo", "repos", "repository", "repositories", "code", "showcase"],
    phrases: ["what has he built", "what did he build", "his projects", "best project", "featured project", "list projects", "all projects", "how many projects"],
    reply: () => ({
      text: `Anish has ${projects.length} featured projects on this portfolio:\n\n${projects.map((p) => `• ${p.title} — ${p.summary} (${p.tech.join(", ")})`).join("\n")}\n\nQueueCTL is his featured project! Ask about any one by name, or ask by tech (like "projects using MongoDB").`,
      mood: "proud",
      topic: "projects",
      actions: [
        { label: "Open Projects folder", href: "#work" },
        { label: "GitHub profile", href: links.github, external: true },
      ],
      suggestions: ["Tell me about QueueCTL", "Tell me about RadMac", "Tell me about ExploreMate"],
    }),
  },
  {
    id: "contact",
    keywords: ["contact", "email", "mail", "reach", "freelance", "connect", "message", "dm", "linkedin", "github", "instagram", "insta", "twitter", "x", "social", "socials", "links", "link", "available", "opportunity", "opportunities", "collaborate", "collab"],
    phrases: ["get in touch", "reach him", "contact him", "email address", "hire him", "how to contact", "work with him", "social links"],
    reply: () => ({
      text: `You can reach Anish here:\n• Email: ${links.email}\n• LinkedIn: linkedin.com/in/anish-raja-a1b694224\n• GitHub: github.com/codefundamentals1\n• Instagram: @anishtagraam\n• X / Twitter: @anishr888999\n\nI'll keep his phone number private, but email or LinkedIn works great!`,
      mood: "happy",
      topic: "contact",
      actions: [
        { label: "Email Anish", href: `mailto:${links.email}` },
        { label: "Copy email", copyEmail: true },
        { label: "LinkedIn", href: LINKEDIN_URL, external: true },
        { label: "GitHub", href: links.github, external: true },
        { label: "Instagram", href: links.instagram, external: true },
        { label: "X / Twitter", href: links.twitter, external: true },
      ],
      suggestions: ["Where does he work?", "Recruiter summary"],
    }),
  },
  {
    id: "play-zone",
    keywords: ["play", "zone", "playzone", "game", "games", "fun", "interactive", "arcade"],
    phrases: ["play zone", "in the play zone", "play zone games"],
    reply: () => ({
      text: `This portfolio also has a Play Zone with 15 browser games — with Full View mode, an All Games grid menu, mobile scroll slider, global mute & saved high scores:\n\n${playZoneGameGuides.map((g) => `• ${g.title} — ${g.summary}`).join("\n")}\n\nAsk me about any game by name for controls & secrets!`,
      mood: "happy",
      topic: "play-zone",
      actions: [{ label: "Enter Play Zone", href: playZoneUrl, external: true }],
      suggestions: ["Tell me about Chai Tapri", "Tell me about Maze Munch", "Tell me about Garden Pop"],
    }),
  },
  {
    id: "website",
    keywords: ["website", "site", "page", "built", "made", "portrait", "webgl", "3d", "shader", "folder", "laser", "laserflow", "footer", "patch", "bruno", "pip", "boo"],
    phrases: ["this portfolio", "this website", "this site", "how was this built", "interactive portrait", "living portrait"],
    reply: () => ({
      text: "This portfolio is built with React, TypeScript, Vite, Tailwind CSS, Motion (Framer Motion), GSAP, and custom WebGL shaders!\n\nTry dragging Anish's Living Portrait in the hero (48×48 physics mesh with 16-direction gaze tracking), opening the glass Projects folder, or hovering the doodle crew in the footer.",
      mood: "proud",
      topic: "website",
      actions: [
        { label: "Try the hero portrait", href: "#home" },
        { label: "Enter Play Zone", href: playZoneUrl, external: true },
      ],
      suggestions: ["What's in the Play Zone?", "Tell me about his projects"],
    }),
  },
  {
    id: "tia-identity",
    keywords: ["kaira", "tia", "falcon", "bird", "hawk", "kree", "chirp", "wing", "wings", "feather", "feathers", "assistant", "bot", "chatbot", "name"],
    phrases: ["who are you", "what are you", "are you ai", "are you real", "are you a falcon", "are you a bird", "your name"],
    reply: ({ visitorName }) => ({
      text: `I'm Kaira — Anish's smiling peregrine falcon guide${visitorName ? `, and happy to fly with you, ${visitorName}` : ""}! I perch between his sections, answer questions about his work, run 100% locally in your browser, and can play mini-games or do falcon tricks on command.\n\n*happy wing ruffle* Try saying "Do a dive!" or "Quiz me!"`,
      mood: "happy",
      command: "preen",
      topic: "identity",
      suggestions: ["Do a dive!", "Quiz me!", "What can you do?"],
    }),
  },
  {
    id: "greeting",
    keywords: ["hi", "hello", "hey", "hii", "hiii", "yo", "sup", "hola", "namaste", "greetings", "morning", "afternoon", "evening"],
    phrases: ["good morning", "good evening", "good afternoon", "how are you", "what's up", "whats up"],
    weight: 0.9,
    reply: ({ visitorName }) => getTimeReply(visitorName),
  },
  {
    id: "thanks",
    keywords: ["thanks", "thank", "ty", "thx", "awesome", "cool", "nice", "great", "amazing", "cute", "love", "bye", "goodbye", "cya"],
    phrases: ["thank you", "see you", "so cute", "good job", "well done"],
    weight: 0.85,
    reply: ({ visitorName }) => ({
      text: `*happy wing fluff* Glad I could help${visitorName ? `, ${visitorName}` : ""}! If you'd like to talk to Anish directly, feel free to email him or connect on LinkedIn.`,
      mood: "sleepy",
      topic: "thanks",
      actions: [
        { label: "Email Anish", href: `mailto:${links.email}` },
        { label: "LinkedIn", href: LINKEDIN_URL, external: true },
      ],
      suggestions: ["Tell me about his projects", "Quiz me!"],
    }),
  },
  {
    id: "backend-filter",
    keywords: ["backend", "back-end", "server", "sql", "sqlite", "cli", "queue"],
    phrases: ["backend projects", "back-end projects", "sql projects", "server projects", "good for backend"],
    weight: 1.15,
    reply: () => {
      const matched = projects.filter((p) => p.categories.includes("Backend"));
      return {
        text: `Anish's backend-focused projects (${matched.length}):\n\n${matched.map((p) => `• ${p.title} — ${p.summary} (${p.tech.join(", ")})`).join("\n")}\n\nQueueCTL is his featured backend project!`,
        mood: "proud",
        topic: "projects",
        actions: [{ label: "View Projects", href: "#work" }],
        suggestions: matched.map((p) => `Tell me about ${p.title}`),
      };
    },
  },
  {
    id: "ai-filter",
    keywords: ["ai", "ml", "machine", "learning", "forecast", "data"],
    phrases: ["ai projects", "ml projects", "machine learning projects", "python projects"],
    weight: 1.15,
    reply: () => {
      const matched = projects.filter((p) => p.categories.includes("AI / ML"));
      return {
        text: `Anish's AI / ML projects (${matched.length}):\n\n${matched.map((p) => `• ${p.title} — ${p.summary} (${p.tech.join(", ")})`).join("\n")}`,
        mood: "proud",
        topic: "projects",
        actions: [{ label: "View Projects", href: "#work" }],
        suggestions: matched.map((p) => `Tell me about ${p.title}`),
      };
    },
  },
  {
    id: "fullstack-filter",
    keywords: ["fullstack", "full-stack", "mern", "web"],
    phrases: ["full stack projects", "full-stack projects", "react projects", "mern projects", "web projects", "good for fullstack"],
    weight: 1.15,
    reply: () => {
      const matched = projects.filter((p) => p.categories.includes("Full-stack"));
      return {
        text: `Anish's full-stack projects (${matched.length}):\n\n${matched.map((p) => `• ${p.title} — ${p.summary} (${p.tech.join(", ")})`).join("\n")}`,
        mood: "proud",
        topic: "projects",
        actions: [{ label: "View Projects", href: "#work" }],
        suggestions: matched.map((p) => `Tell me about ${p.title}`),
      };
    },
  },
  {
    id: "live-demo",
    keywords: ["live", "demo", "deployed", "hosted", "vercel"],
    phrases: ["live site", "live demo", "live project", "deployed app"],
    weight: 1.25,
    reply: () => {
      const liveProjects = projects.filter((p) => p.live);
      const list = liveProjects.map((p) => `• ${p.title} — ${p.summary}`).join("\n");
      return {
        text: `You can try this project live right now:\n\n${list}\n\nAnd you can also explore the 15 interactive games in the Play Zone!`,
        mood: "happy",
        topic: "projects",
        actions: [
          ...liveProjects.map((p) => ({ label: `Open ${p.title}`, href: p.live, external: true })),
          { label: "Enter Play Zone", href: playZoneUrl, external: true },
        ],
        suggestions: ["Tell me about QueueCTL", "Tell me about his projects"],
      };
    },
  },
  {
    id: "why-hire",
    keywords: ["strength", "strengths", "special", "unique", "philosophy", "motto", "quote", "requirements"],
    phrases: ["why hire", "why should", "what makes", "his strengths", "complex projects", "unclear requirements", "good for java"],
    weight: 1.2,
    reply: () => ({
      text: "Anish brings a backend-first, systems mindset plus end-to-end delivery: resilient job queues (QueueCTL), relational schemas, microservices, Java/DSA certifications, and clean React UIs. He lives by \"I don't fear complex projects. I fear unclear requirements.\"",
      mood: "proud",
      topic: "recruiter",
      actions: [
        { label: "Email Anish", href: `mailto:${links.email}` },
        { label: "LinkedIn", href: LINKEDIN_URL, external: true },
      ],
      suggestions: ["Recruiter summary", "Tell me about QueueCTL"],
    }),
  },
];

export function answerAsTia(rawQuestion: string, context: ChatContext = {}): TiaReply {
  const normalized = normalize(rawQuestion);
  if (!normalized) return welcomeReply;
  const tokens = tokenize(normalized);

  const ctx: ResolvedContext = {
    visitorName: context.visitorName ?? null,
    lastTopic: context.lastTopic ?? null,
    quiz: context.quiz ?? null,
    normalized,
    tokens,
  };

  // Active quiz session takes priority so answer chips/letters advance cleanly.
  if (ctx.quiz && ctx.quiz.index >= 0 && ctx.quiz.index < QUIZ_QUESTIONS.length) {
    // Let explicit privacy requests interrupt safely.
    if (scoreMatch(normalized, tokens, ["phone", "mobile", "whatsapp", "address"], ["phone number", "mobile number"]) >= 4.5) {
      return knowledgeEntries[0].reply(ctx);
    }
    return handleQuizAnswer(ctx);
  }

  // Contextual follow-ups ("tell me more", "link?", "next", "another").
  const followUp = handleFollowUp(ctx);
  if (followUp) return followUp;

  // Individual Play Zone game guides.
  let bestGame: { game: GameGuide; score: number } | null = null;
  for (const game of playZoneGameGuides) {
    const score =
      scoreMatch(normalized, tokens, game.keywords, game.phrases) +
      (normalized.includes(game.title.toLowerCase()) ? 8 : 0);
    if (!bestGame || score > bestGame.score) {
      bestGame = { game, score };
    }
  }

  // Specific projects by title, alias, or tech.
  let bestProject: { project: Project; score: number } | null = null;
  for (const project of projects) {
    const titleLower = project.title.toLowerCase();
    const aliases = projectAliases[project.title] ?? [];
    const techTokens = project.tech.map((t) => t.toLowerCase());
    const score =
      scoreMatch(normalized, tokens, [...aliases, ...techTokens], [titleLower]) +
      (normalized.includes(titleLower) ? 10 : 0);

    if (!bestProject || score > bestProject.score) {
      bestProject = { project, score };
    }
  }

  // Evaluate general knowledge, commands, games, and recruiter entries.
  let bestEntry: { entry: KnowledgeEntry; score: number } | null = null;
  for (const entry of knowledgeEntries) {
    const rawScore = scoreMatch(normalized, tokens, entry.keywords, entry.phrases);
    const weighted = rawScore * (entry.weight ?? 1);
    if (!bestEntry || weighted > bestEntry.score) {
      bestEntry = { entry, score: weighted };
    }
  }

  // Privacy always takes top precedence if clearly asked.
  if (bestEntry?.entry.id === "privacy-phone" && bestEntry.score >= 4.5) {
    return bestEntry.entry.reply(ctx);
  }

  // Multi-project tech queries ("projects using React", "which apps use MongoDB?").
  const techListReply = findTechProjectMatch(ctx);
  const directTitleHit = bestProject && normalized.includes(bestProject.project.title.toLowerCase());
  if (techListReply && !directTitleHit && (bestEntry?.score ?? 0) < 9) {
    return techListReply;
  }

  // Specific Play Zone game questions beat generic Play Zone overview.
  if (bestGame && bestGame.score >= 5 && bestGame.score >= (bestEntry?.score ?? 0) - 0.5) {
    return formatGameGuide(bestGame.game);
  }

  // Specific project questions beat generic "projects" / "skills" matches.
  if (bestProject && bestProject.score >= 5 && bestProject.score >= (bestEntry?.score ?? 0) - 0.5) {
    return formatProjectReply(bestProject.project);
  }

  if (bestEntry && bestEntry.score >= 1.9) {
    return bestEntry.entry.reply(ctx);
  }

  if (bestGame && bestGame.score >= 2.8) {
    return formatGameGuide(bestGame.game);
  }

  if (bestProject && bestProject.score >= 2.4) {
    return formatProjectReply(bestProject.project);
  }

  return {
    text: `${namePrefix(ctx.visitorName) ? `Chirp, ${ctx.visitorName}! ` : "Chirp? "}I only know things about Anish and his work — I don't want to guess! Try asking about his experience, projects, tech stack, or Play Zone games — or say "Quiz me!", "Tell me a joke", or "Do a dive!"`,
    mood: "curious",
    actions: [
      { label: "Email Anish", href: `mailto:${links.email}` },
      { label: "Jump to Projects", href: "#work" },
    ],
    suggestions: ["What can you do?", "Quiz me!", "Tell me a joke", "Recruiter summary"],
  };
}
