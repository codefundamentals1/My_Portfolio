import { useEffect, useRef, type ReactNode } from "react";

import { faces, releasePortraitPreloads, takePortrait } from "./portfolioAssets";

type Face = keyof typeof faces;
export type PortraitExpression = Extract<Face, "rest" | "smile" | "surprised" | "wink" | "sleepy">;
export type PortraitMood = "angry" | "weeping";
type PortraitPose = { expression?: PortraitExpression; mood?: PortraitMood };
const GRID = 48;
const SIDE = GRID + 1;
const COUNT = SIDE * SIDE;
const STEP = 1 / 240;
const GAZE_CENTER = { u: .5, v: .43 };
const GAZE_HOLD_MS = 1600;

const vertexShader = `
  attribute vec2 aUv;
  attribute vec2 aDelta;
  varying vec2 vUv;
  uniform vec2 uLean;
  uniform vec2 uMood;
  void main() {
    vUv = aUv;
    vec2 p = aUv + aDelta + uLean;
    if (uMood.x + uMood.y > 0.001) {
      float fromCenter = abs(aUv.x - .5);
      vec2 brow = vec2((fromCenter - .091) / .085, (aUv.y - .384) / .064);
      float browWeight = exp(-dot(brow, brow));
      p.y += browWeight * clamp((.098 - fromCenter) * .85, -.024, .037) * uMood.x;
      p.y -= browWeight * clamp((.101 - fromCenter) * .62, -.013, .027) * uMood.y;

      vec2 mouth = vec2(fromCenter / .11, (aUv.y - .596) / .064);
      float frown = exp(-dot(mouth, mouth)) * (smoothstep(.012, .085, fromCenter) - .36);
      p.y += frown * (.032 * uMood.x + .056 * uMood.y);
    }
    gl_Position = vec4((p.x - .5) * 2., (.5 - p.y) * 2., 0., 1.);
  }
`;

const fragmentShader = `
  precision mediump float;
  varying vec2 vUv;
  uniform sampler2D uFaceA;
  uniform sampler2D uFaceB;
  uniform float uMix;
  void main() {
    vec4 color = mix(texture2D(uFaceA, vUv), texture2D(uFaceB, vUv), uMix);
    if (color.a < .01) discard;
    gl_FragColor = color;
  }
`;

const compile = (gl: WebGLRenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error(gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};

/** Builds the interactive photo mesh. Returns its cleanup function. */
function startPortrait(
  wrap: HTMLDivElement,
  canvas: HTMLCanvasElement,
  fallback: HTMLImageElement,
  getPose: () => PortraitPose,
) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true });
  if (!gl) {
    releasePortraitPreloads();
    return () => {};
  }
  const vs = compile(gl, gl.VERTEX_SHADER, vertexShader);
  const fs = compile(gl, gl.FRAGMENT_SHADER, fragmentShader);
  if (!vs || !fs) return () => {};
  const program = gl.createProgram();
  if (!program) return () => {};
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => {};
  gl.useProgram(program);

  const uv = new Float32Array(COUNT * 2);
  const delta = new Float32Array(COUNT * 2);
  const velocity = new Float32Array(COUNT * 2);
  const indices = new Uint16Array(GRID * GRID * 6);
  for (let row = 0; row <= GRID; row++) {
    for (let col = 0; col <= GRID; col++) {
      const i = row * SIDE + col;
      uv[i * 2] = col / GRID;
      uv[i * 2 + 1] = row / GRID;
    }
  }
  for (let row = 0, t = 0; row < GRID; row++) {
    for (let col = 0; col < GRID; col++) {
      const a = row * SIDE + col;
      indices[t++] = a;
      indices[t++] = a + SIDE;
      indices[t++] = a + 1;
      indices[t++] = a + 1;
      indices[t++] = a + SIDE;
      indices[t++] = a + SIDE + 1;
    }
  }

  const uvBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
  const uvLoc = gl.getAttribLocation(program, "aUv");
  gl.enableVertexAttribArray(uvLoc);
  gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 0, 0);

  const deltaBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, deltaBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, delta, gl.DYNAMIC_DRAW);
  const deltaLoc = gl.getAttribLocation(program, "aDelta");
  gl.enableVertexAttribArray(deltaLoc);
  gl.vertexAttribPointer(deltaLoc, 2, gl.FLOAT, false, 0, 0);

  const indexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
  const leanLoc = gl.getUniformLocation(program, "uLean");
  const moodLoc = gl.getUniformLocation(program, "uMood");
  const mixLoc = gl.getUniformLocation(program, "uMix");
  gl.uniform1i(gl.getUniformLocation(program, "uFaceA"), 0);
  gl.uniform1i(gl.getUniformLocation(program, "uFaceB"), 1);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);

  let disposed = false;
  let ready = false;
  let frame = 0;
  let anger = 0;
  let weeping = 0;
  const textures: Partial<Record<Face, WebGLTexture>> = {};
  let hitData: Uint8ClampedArray | null = null;
  const load = async (name: Face) => {
    const image = await takePortrait(faces[name]);
    if (!image || disposed) return;

    const texture = gl.createTexture();
    if (!texture) return;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    textures[name] = texture;

    if (name === "rest") {
      const hit = document.createElement("canvas");
      hit.width = hit.height = 128;
      const ctx = hit.getContext("2d", { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(image, 0, 0, 128, 128);
        hitData = ctx.getImageData(0, 0, 128, 128).data;
      }
      ready = true;
      fallback.style.visibility = "hidden";
    }
  };
  void load("rest").then(async () => {
    const names = (Object.keys(faces) as Face[]).filter((name) => name !== "rest");
    let next = 0;
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (next < names.length && !disposed) await load(names[next++]);
    }));
    releasePortraitPreloads();
  });

  let faceA: Face = "rest";
  let faceB: Face = "rest";
  let switchTime = 0;
  let targetLeanX = 0;
  let targetLeanY = 0;
  let leanX = 0;
  let leanY = 0;
  let pointerU = GAZE_CENTER.u;
  let pointerV = GAZE_CENTER.v;
  let smoothU = GAZE_CENTER.u;
  let smoothV = GAZE_CENTER.v;
  let gazeCandidate: Face = "rest";
  let gazeCandidateSince = 0;
  let currentGaze: Face = "rest";
  let onFace = false;
  let hoverSince = 0;
  let pressed = false;
  let startX = 0;
  let startY = 0;
  let moved = 0;
  let holdU = .5;
  let holdV = .5;
  let pullX = 0;
  let pullY = 0;
  let forcedFace: Face | null = null;
  let forcedUntil = 0;
  let blinkUntil = 0;
  let nextBlink = Infinity;
  let lastPointerMove = -Infinity;
  let nextIdle = Infinity;
  let idleUntil = 0;
  let idleFace: Face = "wink";
  let lastIdleFace: Face = "sleepy";
  let visible = true;
  let last = performance.now();
  let accumulator = 0;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const point = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return [
      (event.clientX - rect.left) / rect.width,
      (event.clientY - rect.top) / rect.height,
    ] as const;
  };
  const solid = (u: number, v: number) => {
    if (!hitData || u < 0 || u >= 1 || v < 0 || v >= 1) return false;
    return hitData[(Math.floor(v * 128) * 128 + Math.floor(u * 128)) * 4 + 3] > 45;
  };
  const gazeAt = (u: number, v: number): Face => {
    const x = u - GAZE_CENTER.u;
    const y = v - GAZE_CENTER.v;
    const distance = Math.min(1, Math.hypot(x / .5, y / .45));
    if (distance < .1) return "rest";
    const upper = y < 0;
    const count = upper ? 3 : 5;
    const step = Math.max(1, Math.min(count, Math.ceil(distance * count)));
    return `${upper ? "t" : "b"}${x < 0 ? "l" : "r"}${step}` as Face;
  };
  const noteInteraction = (now: number) => {
    lastPointerMove = now;
    nextIdle = now + 3800 + Math.random() * 1800;
    idleUntil = 0;
  };
  const onMove = (event: PointerEvent) => {
    const [u, v] = point(event);
    const wasOnFace = onFace;
    const now = performance.now();
    pointerU = u;
    pointerV = v;
    onFace = solid(u, v);
    noteInteraction(now);
    if (pressed) {
      const dx = event.clientX - startX;
      const dy = event.clientY - startY;
      moved = Math.max(moved, Math.hypot(dx, dy));
      pullX = Math.max(-.1, Math.min(.1, dx / canvas.clientWidth * .35));
      pullY = Math.max(-.1, Math.min(.1, dy / canvas.clientHeight * .35));
      targetLeanX = Math.max(-.012, Math.min(.012, dx / canvas.clientWidth * .018));
      targetLeanY = Math.max(-.012, Math.min(.012, dy / canvas.clientHeight * .018));
    } else {
      targetLeanX = (u - .5) * .008;
      targetLeanY = (v - .5) * .006;
      if (onFace && !wasOnFace) hoverSince = now;
    }
    wrap.style.cursor = pressed ? "grabbing" : onFace ? "grab" : "default";
  };
  const onDown = (event: PointerEvent) => {
    const [u, v] = point(event);
    if (!solid(u, v)) return;
    noteInteraction(performance.now());
    pressed = true;
    startX = event.clientX;
    startY = event.clientY;
    holdU = u;
    holdV = v;
    moved = 0;
    wrap.setPointerCapture(event.pointerId);
    event.preventDefault();
  };
  const onUp = (event: PointerEvent) => {
    if (!pressed) return;
    pressed = false;
    if (wrap.hasPointerCapture(event.pointerId)) wrap.releasePointerCapture(event.pointerId);
    if (moved < 9) {
      forcedFace = "surprised";
      forcedUntil = performance.now() + 900;
      nextBlink = Math.max(nextBlink, forcedUntil + 1500);
    }
    pullX = 0;
    pullY = 0;
  };
  const onLeave = () => { onFace = false; };
  window.addEventListener("pointermove", onMove, { passive: true });
  wrap.addEventListener("pointerdown", onDown);
  window.addEventListener("pointerup", onUp);
  window.addEventListener("pointercancel", onUp);
  wrap.addEventListener("pointerleave", onLeave);

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const visibilityObserver = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
  });
  visibilityObserver.observe(wrap);
  resize();

  const physics = () => {
    for (let row = 1; row < GRID; row++) {
      for (let col = 1; col < GRID; col++) {
        const i = (row * SIDE + col) * 2;
        for (let axis = 0; axis < 2; axis++) {
          const n = i + axis;
          const lap = delta[n - 2] + delta[n + 2] + delta[n - SIDE * 2] + delta[n + SIDE * 2] - 4 * delta[n];
          velocity[n] += (lap * 270 - delta[n] * 115 - velocity[n] * 13) * STEP;
          if (pressed) {
            const dx = uv[i] - holdU;
            const dy = uv[i + 1] - holdV;
            const influence = Math.exp(-(dx * dx + dy * dy) / .025);
            const goal = (axis === 0 ? pullX : pullY) * influence;
            velocity[n] += (goal - delta[n]) * influence * 90 * STEP;
          }
          delta[n] += velocity[n] * STEP;
          delta[n] = Math.max(-.085, Math.min(.085, delta[n]));
        }
      }
    }
    // Keep neighboring vertices in order so the stretched texture cannot fold.
    const gap = 1 / GRID * .25;
    for (let row = 1; row < GRID; row++) {
      for (let col = 1; col < GRID; col++) {
        const i = (row * SIDE + col) * 2;
        const x = uv[i] + delta[i];
        const y = uv[i + 1] + delta[i + 1];
        const left = uv[i - 2] + delta[i - 2] + gap;
        const right = uv[i + 2] + delta[i + 2] - gap;
        const up = uv[i - SIDE * 2 + 1] + delta[i - SIDE * 2 + 1] + gap;
        const down = uv[i + SIDE * 2 + 1] + delta[i + SIDE * 2 + 1] - gap;
        delta[i] += Math.max(left, Math.min(right, x)) - x;
        delta[i + 1] += Math.max(up, Math.min(down, y)) - y;
      }
    }
  };

  const render = (now: number) => {
    if (disposed) return;
    frame = requestAnimationFrame(render);
    const elapsed = Math.min(.04, (now - last) / 1000);
    last = now;
    if (!ready || !visible) return;
    // Show the open-eyed pose first, including during the startup fade.
    if (nextBlink === Infinity && textures.blink && !reduced) nextBlink = now + 1000;

    accumulator += elapsed;
    let steps = 0;
    while (accumulator >= STEP && steps < 10) {
      physics();
      accumulator -= STEP;
      steps++;
    }
    if (steps === 10) accumulator = 0;

    const following = pressed || now - lastPointerMove < GAZE_HOLD_MS;
    leanX += ((following ? targetLeanX : 0) - leanX) * (reduced ? 1 : .08);
    leanY += ((following ? targetLeanY : 0) - leanY) * (reduced ? 1 : .08);
    smoothU += ((following ? pointerU : GAZE_CENTER.u) - smoothU) * (reduced ? 1 : .18);
    smoothV += ((following ? pointerV : GAZE_CENTER.v) - smoothV) * (reduced ? 1 : .18);
    const nextGaze = gazeAt(smoothU, smoothV);
    if (nextGaze !== gazeCandidate) {
      gazeCandidate = nextGaze;
      gazeCandidateSince = now;
    } else if (now - gazeCandidateSince > 35) {
      currentGaze = nextGaze;
    }

    if (!pressed && now >= nextIdle && now - lastPointerMove > 3500 && !reduced) {
      idleFace = Math.random() < .5 ? "wink" : "sleepy";
      if (idleFace === lastIdleFace) idleFace = idleFace === "wink" ? "sleepy" : "wink";
      lastIdleFace = idleFace;
      idleUntil = now + 1000;
      nextIdle = now + 4000 + Math.random() * 2500;
    }

    let wanted: Face = currentGaze;
    if (forcedFace && now < forcedUntil) wanted = forcedFace;
    else if (pressed && moved > 20) wanted = "surprised";
    else if (onFace && now - hoverSince > 250 && now - hoverSince < 1200) wanted = "smile";
    else if (now < idleUntil) wanted = idleFace;
    else if (now < blinkUntil) wanted = "blink";
    else if (now >= nextBlink && !reduced) {
      blinkUntil = now + 130;
      nextBlink = now + 2700 + Math.random() * 2600;
      wanted = "blink";
    }
    const { expression, mood } = getPose();
    if (expression) wanted = expression;
    if (!textures[wanted]) wanted = "rest";
    if (wanted !== faceB) {
      faceA = now - switchTime > 65 ? faceB : faceA;
      faceB = wanted;
      switchTime = now;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, deltaBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, delta);
    gl.uniform2f(leanLoc, leanX, leanY);
    const easeMood = reduced ? 1 : .19;
    anger += ((mood === "angry" ? 1 : 0) - anger) * easeMood;
    weeping += ((mood === "weeping" ? 1 : 0) - weeping) * easeMood;
    gl.uniform2f(moodLoc, anger, weeping);
    gl.uniform1f(mixLoc, Math.min(1, (now - switchTime) / 130));
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, textures[faceA] || textures.rest || null);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, textures[faceB] || textures.rest || null);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  };
  frame = requestAnimationFrame(render);

  return () => {
    disposed = true;
    cancelAnimationFrame(frame);
    observer.disconnect();
    visibilityObserver.disconnect();
    window.removeEventListener("pointermove", onMove);
    wrap.removeEventListener("pointerdown", onDown);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    wrap.removeEventListener("pointerleave", onLeave);
    Object.values(textures).forEach((texture) => texture && gl.deleteTexture(texture));
    gl.deleteBuffer(uvBuffer);
    gl.deleteBuffer(deltaBuffer);
    gl.deleteBuffer(indexBuffer);
    gl.deleteProgram(program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
  };
}

export const LivingPortrait = ({ expression, mood, children }: PortraitPose & { children?: ReactNode } = {}) => {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const fallback = useRef<HTMLImageElement>(null);
  const poseRef = useRef<PortraitPose>({ expression, mood });

  useEffect(() => {
    poseRef.current = { expression, mood };
  }, [expression, mood]);

  useEffect(() => {
    if (!wrap.current || !canvas.current || !fallback.current) return;
    return startPortrait(wrap.current, canvas.current, fallback.current, () => poseRef.current);
  }, []);

  return (
    <div ref={wrap} className="hero-portrait" aria-label="Interactive portrait of Anish Raja">
      <img
        ref={fallback}
        src={faces[expression ?? "rest"]}
        alt="Illustrated portrait of Anish Raja"
        className="hero-portrait-image"
        draggable={false}
      />
      <canvas ref={canvas} className="hero-portrait-canvas" aria-hidden="true" />
      {children}
    </div>
  );
};
