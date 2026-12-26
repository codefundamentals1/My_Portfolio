export const FALCON_ASSETS = {
  perch: "/images/tia/falcon-perch.webp",
  smile: "/images/tia/falcon-smile.webp",
  sleep: "/images/tia/falcon-sleep.webp",
  flyUp: "/images/tia/falcon-fly-up.webp",
  flyDown: "/images/tia/falcon-fly-down.webp",
  avatar: "/images/tia/falcon-avatar.webp",
} as const;

export interface AmbientThought {
  text: string;
  prompt?: string;
  askName?: boolean;
}

export interface PerchPoint {
  key: string;
  sectionId: string;
  x: number;
  y: number;
  facing: 1 | -1;
  isRightTwig?: boolean;
  priority: number;
  onArrive?: (name: string | null) => AmbientThought;
}

function faceTowardCenter(x: number): 1 | -1 {
  return x < window.innerWidth / 2 ? 1 : -1;
}

// Single small delicate twig on the bottom-right margin (used as fallback & home perch).
export function getRightTwigPerch(): PerchPoint {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const compact = w < 640;

  return {
    key: "branch-right",
    sectionId: "home",
    isRightTwig: true,
    priority: 1,
    x: w - (compact ? 38 : 48),
    y: Math.max(255, h - (compact ? 94 : 108)),
    facing: -1,
    onArrive: (name) => name
      ? { text: `Hi ${name}! Tried Anish's Play Zone yet? It has 15 games!`, prompt: "What's in the Play Zone?" }
      : { text: "Hi! I'm Kaira, Anish's falcon! What's your name?", askName: true },
  };
}

function getTextRect(el: HTMLElement): DOMRect {
  try {
    const range = document.createRange();
    range.selectNodeContents(el);
    const rects = range.getClientRects();
    if (rects.length > 0) return rects[0];
  } catch {
    // Fallback to element box
  }
  return el.getBoundingClientRect();
}

// Real pixel-accurate landmark perches across every section of the portfolio.
export function getAvailablePerches(): PerchPoint[] {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const candidates: PerchPoint[] = [];

  // Keep comfortably inside viewport so Kaira never clips or gets stuck behind edges.
  const isReachable = (x: number, y: number) =>
    x >= 44 && x <= w - 44 && y >= 78 && y <= h - 42;

  // 1. About: "Contact me" button top edge
  const aboutBtn = document.querySelector<HTMLElement>(".about-contact-button");
  if (aboutBtn) {
    const rect = aboutBtn.getBoundingClientRect();
    const x = rect.left + rect.width * 0.74;
    const y = rect.top + 3;
    if (isReachable(x, y)) {
      candidates.push({
        key: "about-contact",
        sectionId: "about",
        priority: 10,
        x,
        y,
        facing: faceTowardCenter(x),
        onArrive: (name) => ({
          text: name
            ? `${name}, want Anish's email or LinkedIn?`
            : "Hi! I'm Kaira — want to reach Anish?",
          prompt: "How can I contact him?",
        }),
      });
    }
  }

  // 2. Experience: Right digit "1" in "01" (use element box so scroll-reveal transforms track cleanly)
  const firstExpNum = document.querySelector<HTMLElement>("#experience .experience-number");
  if (firstExpNum) {
    const rect = firstExpNum.getBoundingClientRect();
    const x = rect.left + rect.width * 0.72;
    const y = rect.top + 8;
    if (isReachable(x, y)) {
      candidates.push({
        key: "experience-one",
        sectionId: "experience",
        priority: 10,
        x,
        y,
        facing: faceTowardCenter(x),
        onArrive: (name) => ({
          text: name
            ? `${name}, Anish is a Software Engineer at ENTNT!`
            : "Hi! I'm Kaira. Ask me about Anish's work at ENTNT!",
          prompt: "Where does he work?",
        }),
      });
    }
  }

  // 3. Projects: "Projects" heading glyph top edge
  const workHeading = document.querySelector<HTMLElement>("#work-heading");
  if (workHeading) {
    const rect = getTextRect(workHeading);
    const x = rect.left + rect.width * 0.56;
    const y = rect.top + Math.min(11, rect.height * 0.22);
    if (isReachable(x, y)) {
      candidates.push({
        key: "projects-heading",
        sectionId: "work",
        priority: 10,
        x,
        y,
        facing: faceTowardCenter(x),
        onArrive: (name) => ({
          text: name
            ? `${name}, open the folder to explore Anish's 6 projects!`
            : "Psst — QueueCTL is his featured project! Ask me!",
          prompt: "Tell me about QueueCTL",
        }),
      });
    }
  }

  // 4. Skills: top-right edge of the glowing Skills card (right above Backend)
  const skillsCard = document.querySelector<HTMLElement>("#skills [class*='rounded-']");
  if (skillsCard) {
    const rect = skillsCard.getBoundingClientRect();
    const x = Math.min(w - 58, rect.right - 88);
    const y = rect.top + 3;
    if (isReachable(x, y)) {
      candidates.push({
        key: "skills-card",
        sectionId: "skills",
        priority: 10,
        x,
        y,
        facing: faceTowardCenter(x),
        onArrive: (name) => ({
          text: name
            ? `Backend-first & full-stack, ${name}!`
            : "Curious about Anish's tech stack?",
          prompt: "What are his skills?",
        }),
      });
    }
  }

  // 5. Contact footer: "Email me" button top edge
  const emailBtn = document.querySelector<HTMLElement>('#contact a[href^="mailto:"]');
  if (emailBtn) {
    const rect = emailBtn.getBoundingClientRect();
    const x = rect.left + rect.width * 0.55;
    const y = rect.top + 3;
    if (isReachable(x, y)) {
      candidates.push({
        key: "footer-email",
        sectionId: "contact",
        priority: 10,
        x,
        y,
        facing: faceTowardCenter(x),
        onArrive: (name) => ({
          text: name
            ? `Say hi to Anish anytime, ${name}!`
            : "Drop Anish an email or check his LinkedIn!",
          prompt: "How can I contact him?",
        }),
      });
    }
  }

  // 6. Hero: small "Anish Raja" name in hero intro
  const heroName = document.querySelector<HTMLElement>(".hero-intro > p:first-child");
  if (heroName) {
    const rect = getTextRect(heroName);
    const x = rect.left + rect.width * 0.58;
    const y = rect.top + 5;
    if (isReachable(x, y)) {
      candidates.push({
        key: "hero-anish-name",
        sectionId: "home",
        priority: 9,
        x,
        y,
        facing: faceTowardCenter(x),
        onArrive: (name) => name
          ? { text: `Hey ${name}! Want to see Anish's 15 Play Zone games?`, prompt: "What's in the Play Zone?" }
          : { text: "Hi! I'm Kaira — tried Anish's Play Zone yet?", prompt: "What's in the Play Zone?" },
      });
    }
  }

  // 7. Hero: "Enter Play Zone" button top edge
  const playBtn = document.querySelector<HTMLElement>('a[href*="play"]');
  if (playBtn) {
    const rect = playBtn.getBoundingClientRect();
    const x = rect.left + rect.width * 0.68;
    const y = rect.top + 3;
    if (isReachable(x, y)) {
      candidates.push({
        key: "play-zone-btn",
        sectionId: "home",
        priority: 8,
        x,
        y,
        facing: faceTowardCenter(x),
        onArrive: (name) => ({
          text: name
            ? `${name}, check out the Play Zone — 15 fun browser games!`
            : "Try the Play Zone! Rooftop Cat, Pizza Machine & more!",
          prompt: "What's in the Play Zone?",
        }),
      });
    }
  }

  // Always keep the small bottom-right twig available as fallback home.
  candidates.push(getRightTwigPerch());
  return candidates;
}

// Find the exact landmark perch closest to the comfortable viewing center after the user stops scrolling.
export function pickBestVisiblePerch(): PerchPoint {
  const h = window.innerHeight;
  const preferredCenterY = h * 0.48;
  const perches = getAvailablePerches();
  const realPerches = perches.filter((p) => !p.isRightTwig);

  if (realPerches.length === 0) return getRightTwigPerch();

  return realPerches.reduce((best, item) => {
    const itemScore = Math.abs(item.y - preferredCenterY) - item.priority * 18;
    const bestScore = Math.abs(best.y - preferredCenterY) - best.priority * 18;
    return itemScore < bestScore ? item : best;
  });
}

export function getArrivalGreeting(perch: PerchPoint, visitorName: string | null, firstTime: boolean): AmbientThought {
  if (firstTime && !visitorName) {
    return { text: "Hi! I'm Kaira, Anish's falcon. What's your name?", askName: true };
  }
  if (perch.onArrive) return perch.onArrive(visitorName);
  if (!visitorName) {
    return { text: "Hi! I'm Kaira — what's your name?", askName: true };
  }
  return { text: `Hi ${visitorName}! Want to explore the Play Zone?`, prompt: "What's in the Play Zone?" };
}

export interface PlannedBehavior {
  kind: "fly-to-perch" | "dive" | "preen" | "scan" | "nap" | "perch";
  duration: number;
}

// Calm idle cadence while user stays on the same section.
export function pickNextFalconBehavior(currentAction: string): PlannedBehavior {
  const roll = Math.random();
  if (currentAction === "nap") {
    return roll < 0.65
      ? { kind: "preen", duration: 6000 }
      : { kind: "scan", duration: 5500 };
  }
  if (roll < 0.34) return { kind: "scan", duration: 7200 };
  if (roll < 0.56) return { kind: "preen", duration: 5800 };
  if (roll < 0.74) return { kind: "nap", duration: 9500 };
  if (roll < 0.90) return { kind: "fly-to-perch", duration: 2900 };
  return { kind: "dive", duration: 3000 };
}
