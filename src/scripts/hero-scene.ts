/**
 * Fusion — the canvas half of the hero scene: circuit → type.
 * The terminal itself is a DOM component (hero-terminal.ts + Hero.astro);
 * this scene reads its rect to root copper circuit traces at the panel's
 * edge and listens for landed commands. Every time one lands, a volley of
 * ember pulses shoots out of the panel down the traces — and the swarm of
 * particles floating in the open space bursts and re-forms into the next
 * word of the stack. One story: the terminal is the source, the circuit is
 * the transport, the type is the output. The cursor scatters particles and
 * accelerates pulses.
 *
 * Pure 2D canvas: static board etched offscreen, pulse comets re-computed
 * along their traces every frame (no persistent buffers — accumulation
 * layers leave 8-bit alpha residue that never fades), particles drawn from
 * a cached sprite atlas (the ParticleStyle picked for this visit),
 * Bricolage sampled once fonts are ready.
 */

import type { HeroTerminal } from './hero-terminal';
import type { ParticleStyle } from './particle-styles';

// Fallback only — the real list ships on the word canvas's data-words
// attribute (expert-tier stack, same source as the marquee)
const FALLBACK_WORDS = ['JavaScript', 'TypeScript', 'React', 'Go', 'Tailwind CSS', 'GSAP'];

function readWords(el: HTMLCanvasElement | null): string[] {
  try {
    const parsed = JSON.parse(el?.dataset.words ?? '');
    if (Array.isArray(parsed) && parsed.length >= 2) return parsed;
  } catch {
    /* fall through */
  }
  return FALLBACK_WORDS;
}

// ── Theme ────────────────────────────────────────────────
interface Theme {
  trace: string;
  pad: string;
  pulseCore: string;
  pulseGlow: string;
  comet: readonly [number, number, number];
  cometAlpha: number;
  additive: boolean;
  pulseSpeed: readonly [number, number];
  basePulses: number;
  particle: readonly [number, number, number];
  particleAlpha: number;
  particleCrisp: boolean; // light theme: solid ink, no glow halo
  stiffness: number;
}

const THEMES: Record<'dark' | 'light', Theme> = {
  dark: {
    trace: 'rgba(190, 112, 56, 0.11)',
    pad: 'rgba(214, 134, 66, 0.28)',
    pulseCore: 'rgba(255, 226, 170, 0.95)',
    pulseGlow: 'rgba(255, 158, 62, 0.5)',
    comet: [255, 158, 62],
    cometAlpha: 0.5,
    additive: true,
    pulseSpeed: [110, 240],
    basePulses: 8,
    particle: [255, 182, 92],
    particleAlpha: 1.0,
    particleCrisp: false,
    stiffness: 0.032,
  },
  light: {
    trace: 'rgba(146, 78, 30, 0.17)',
    pad: 'rgba(146, 78, 30, 0.32)',
    pulseCore: 'rgba(150, 68, 18, 0.9)',
    pulseGlow: 'rgba(178, 94, 38, 0.45)',
    comet: [150, 68, 18],
    cometAlpha: 0.35,
    additive: false,
    pulseSpeed: [60, 130],
    basePulses: 4,
    particle: [170, 80, 24],
    particleAlpha: 0.9,
    particleCrisp: true,
    stiffness: 0.022,
  },
};

// ── Circuit (routing helpers shared with the page background) ──
export interface Trace {
  pts: number[];
  cum: number[];
  total: number;
}

interface Pulse {
  trace: number;
  s: number;
  v: number;
}

const DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

export const CELL = 26;

export function routeTrace(
  startCx: number,
  startCy: number,
  startDir: number,
  cols: number,
  rows: number,
  used: Set<number>
): Trace | null {
  let cx = startCx;
  let cy = startCy;
  let dir = startDir;
  const pts: number[] = [cx * CELL, cy * CELL];
  const runs = 3 + Math.floor(Math.random() * 5);
  for (let r = 0; r < runs; r++) {
    const len = 2 + Math.floor(Math.random() * 5);
    let nx = cx;
    let ny = cy;
    let steps = 0;
    for (let i = 0; i < len; i++) {
      const tx = nx + DIRS[dir][0];
      const ty = ny + DIRS[dir][1];
      if (tx < 1 || ty < 1 || tx >= cols - 1 || ty >= rows - 1 || used.has(ty * cols + tx)) break;
      nx = tx;
      ny = ty;
      steps++;
    }
    if (steps > 0) {
      for (let i = 1; i <= steps; i++) {
        used.add((cy + DIRS[dir][1] * i) * cols + (cx + DIRS[dir][0] * i));
      }
      cx = nx;
      cy = ny;
      pts.push(cx * CELL, cy * CELL);
    }
    dir = (dir + (Math.random() < 0.5 ? 1 : 7)) % 8;
  }
  if (pts.length < 6) return null;
  const cum = [0];
  let total = 0;
  for (let i = 2; i < pts.length; i += 2) {
    total += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
    cum.push(total);
  }
  return total > CELL * 4 ? { pts, cum, total } : null;
}

export function pointAt(trace: Trace, s: number): [number, number] {
  const { pts, cum } = trace;
  let i = 1;
  while (i < cum.length - 1 && cum[i] < s) i++;
  const segLen = cum[i] - cum[i - 1] || 1;
  const t = Math.min(1, Math.max(0, (s - cum[i - 1]) / segLen));
  const x0 = pts[(i - 1) * 2];
  const y0 = pts[(i - 1) * 2 + 1];
  return [x0 + (pts[i * 2] - x0) * t, y0 + (pts[i * 2 + 1] - y0) * t];
}

// ── Particle type ────────────────────────────────────────
function sampleWord(
  word: string,
  w: number,
  h: number,
  anchorX: number,
  anchorY: number,
  maxW: number,
  count: number
): Float32Array {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  // Fill the word box's height; the maxW clamp below still rules for long
  // words on narrow layouts
  let size = Math.round(Math.max(110, Math.min(240, h * 0.5)));
  ctx.font = `700 ${size}px 'Bricolage Grotesque', sans-serif`;
  const measured = ctx.measureText(word).width;
  if (measured > maxW) size = Math.floor((size * maxW) / measured);
  ctx.font = `700 ${size}px 'Bricolage Grotesque', sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(word, anchorX, anchorY);
  const data = ctx.getImageData(0, 0, w, h).data;
  for (let step = 3; step <= 8; step++) {
    const pts: number[] = [];
    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        if (data[(y * w + x) * 4 + 3] > 128) pts.push(x, y);
      }
    }
    if (pts.length / 2 <= count || step === 8) return new Float32Array(pts);
  }
  return new Float32Array(0);
}

// ── Scene ────────────────────────────────────────────────
export async function startHeroScene(
  canvas: HTMLCanvasElement,
  wordCanvas: HTMLCanvasElement | null,
  terminal: HeroTerminal,
  style: ParticleStyle
): Promise<void> {
  const ctx = canvas.getContext('2d');
  if (!ctx) return; // the CSS mist stays
  const wordCtx = wordCanvas?.getContext('2d') ?? null;
  const words = readWords(wordCanvas);

  await document.fonts.ready;

  const rect = () => canvas.parentElement!.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio, 2);
  let { width: w, height: h } = rect();

  const theme = () =>
    document.documentElement.getAttribute('data-theme') === 'light' ? THEMES.light : THEMES.dark;

  // Static board layer; pulses and their tails are computed per frame
  const board = document.createElement('canvas');
  const boardCtx = board.getContext('2d')!;

  // Panel geometry — read from the DOM terminal, never computed here
  let px = 0;
  let py = 0;
  let ph = 0;

  // Circuit state
  let traces: Trace[] = [];
  let rooted: number[] = []; // trace indices born at the panel's edge
  let pulses: Pulse[] = [];
  const flashes: { x: number; y: number; born: number }[] = [];

  // Particle state — all word-swarm coordinates are local to wordCanvas,
  // whose box CSS owns (composition column left of the terminal)
  const COUNT = style.count;
  let wordsOn = false;
  let ww = 0; // word box size (css px)
  let wh = 0;
  let wox = 0; // word box offset inside the hero, for mouse translation
  let woy = 0;
  let targets: Float32Array[] = [];
  let wordIndex = 0;
  const positions = new Float32Array(COUNT * 2);
  const velocities = new Float32Array(COUNT * 2);
  const goals = new Float32Array(COUNT * 2);
  const seeds = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) seeds[i] = Math.random();
  const buildSprites = () => {
    const t = theme();
    const rgb = t.particleCrisp && style.lightColor ? style.lightColor : t.particle;
    return style.sprites(rgb, t.particleCrisp);
  };
  let sprites = buildSprites();
  let stiffness = theme().stiffness;

  function assignGoals(burst: boolean) {
    const pts = targets[wordIndex];
    const n = pts.length / 2;
    if (!n) return;
    for (let i = 0; i < COUNT; i++) {
      const j = (i + wordIndex * 131) % n;
      goals[i * 2] = pts[j * 2] + (Math.random() - 0.5) * 2;
      goals[i * 2 + 1] = pts[j * 2 + 1] + (Math.random() - 0.5) * 2;
      if (burst) {
        velocities[i * 2] += (Math.random() - 0.5) * 9;
        velocities[i * 2 + 1] += (Math.random() - 0.5) * 9;
      }
    }
  }

  function buildCircuit() {
    const cols = Math.floor(w / CELL);
    const rows = Math.floor(h / CELL);
    const used = new Set<number>();
    traces = [];
    rooted = [];

    // Traces rooted at the panel's left edge — the terminal feeds the board
    const edgeCx = Math.max(2, Math.round(px / CELL) - 1);
    for (let i = 0; i < 10; i++) {
      const cy = Math.round((py + ph * (0.15 + 0.7 * Math.random())) / CELL);
      const dir = [1, 6, 7][Math.floor(Math.random() * 3)]; // left, left-down, left-up
      const t = routeTrace(edgeCx, Math.min(rows - 2, Math.max(1, cy)), dir, cols, rows, used);
      if (t) {
        rooted.push(traces.length);
        traces.push(t);
      }
    }
    // Ambient traces across the rest of the hero
    const wanted = Math.max(18, Math.min(48, Math.round((w * h) / 40000)));
    for (let n = 0; n < wanted * 3 && traces.length < wanted + rooted.length; n++) {
      const cx = 1 + Math.floor(Math.random() * (cols - 2));
      const cy = 1 + Math.floor(Math.random() * (rows - 2));
      if (used.has(cy * cols + cx)) continue;
      const t = routeTrace(cx, cy, Math.floor(Math.random() * 8), cols, rows, used);
      if (t) traces.push(t);
    }
  }

  function etchBoard() {
    const t = theme();
    boardCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    boardCtx.clearRect(0, 0, w, h);
    boardCtx.lineJoin = 'round';
    boardCtx.lineCap = 'round';
    boardCtx.lineWidth = 1.4;
    boardCtx.strokeStyle = t.trace;
    boardCtx.fillStyle = t.pad;
    for (const trace of traces) {
      boardCtx.beginPath();
      boardCtx.moveTo(trace.pts[0], trace.pts[1]);
      for (let i = 2; i < trace.pts.length; i += 2) boardCtx.lineTo(trace.pts[i], trace.pts[i + 1]);
      boardCtx.stroke();
      for (const end of [0, trace.pts.length - 2]) {
        boardCtx.beginPath();
        boardCtx.arc(trace.pts[end], trace.pts[end + 1], 3.2, 0, Math.PI * 2);
        boardCtx.stroke();
      }
      for (let i = 2; i < trace.pts.length - 2; i += 2) {
        boardCtx.beginPath();
        boardCtx.arc(trace.pts[i], trace.pts[i + 1], 1.6, 0, Math.PI * 2);
        boardCtx.fill();
      }
    }
  }

  function spawnBasePulses() {
    const t = theme();
    pulses = [];
    for (let i = 0; i < Math.min(t.basePulses, traces.length); i++) {
      pulses.push({
        trace: Math.floor(Math.random() * traces.length),
        s: -Math.random() * 500,
        v: t.pulseSpeed[0] + Math.random() * (t.pulseSpeed[1] - t.pulseSpeed[0]),
      });
    }
  }

  /** A command landed: the terminal discharges into the board. */
  function emit() {
    const t = theme();
    if (rooted.length) {
      // Staggered launch so the volley reads as a train leaving the terminal
      for (let i = 0; i < 5 && pulses.length < 22; i++) {
        pulses.push({
          trace: rooted[Math.floor(Math.random() * rooted.length)],
          s: -i * 30,
          v: t.pulseSpeed[0] + Math.random() * (t.pulseSpeed[1] - t.pulseSpeed[0]),
        });
      }
    }
  }

  // The type runs on its own steady clock — the terminal's typing rhythm is
  // random by nature, so word changes are decoupled from it: a constant
  // dwell per word, random pick without immediate repeats.
  const WORD_MS = 4000;
  let nextWordAt = performance.now() + WORD_MS;

  function changeWord() {
    if (!wordsOn || targets.length < 2) return;
    let next = wordIndex;
    while (next === wordIndex) next = Math.floor(Math.random() * targets.length);
    wordIndex = next;
    assignGoals(true);
  }

  function resizeCanvases() {
    canvas.width = board.width = Math.round(w * dpr);
    canvas.height = board.height = Math.round(h * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  /** CSS owns the panel's responsive layout — the scene just reads it. */
  function readPanel() {
    const host = rect();
    const p = terminal.el.getBoundingClientRect();
    px = p.left - host.left;
    py = p.top - host.top;
    ph = p.height;
  }

  function layoutWords() {
    // CSS hides the word box under 700px — clientWidth 0 means off
    wordsOn = !!wordCtx && wordCanvas!.clientWidth > 0;
    if (!wordsOn) return;
    const host = rect();
    const r = wordCanvas!.getBoundingClientRect();
    wox = r.left - host.left;
    woy = r.top - host.top;
    ww = r.width;
    wh = r.height;
    wordCanvas!.width = Math.round(ww * dpr);
    wordCanvas!.height = Math.round(wh * dpr);
    wordCtx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    targets = words.map((word) => sampleWord(word, Math.round(ww), Math.round(wh), ww / 2, wh * 0.45, ww * 0.86, COUNT));
    for (let i = 0; i < COUNT; i++) {
      positions[i * 2] = Math.random() * ww;
      positions[i * 2 + 1] = Math.random() * wh;
      velocities[i * 2] = 0;
      velocities[i * 2 + 1] = 0;
    }
    assignGoals(false);
  }

  function layout() {
    resizeCanvases();
    readPanel();
    layoutWords();
    buildCircuit();
    etchBoard();
    spawnBasePulses();
  }
  layout();

  const themeObserver = new MutationObserver(() => {
    sprites = buildSprites();
    stiffness = theme().stiffness;
    etchBoard();
    spawnBasePulses();
  });
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // The DOM terminal drives the story: a landed command fires the volley
  terminal.onCommand(emit);

  // ── Input & lifecycle ───────────────────────────────
  const mouse = { x: -9999, y: -9999 };
  window.addEventListener(
    'pointermove',
    (e) => {
      const r = canvas.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom) {
        mouse.x = -9999;
        return;
      }
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    },
    { passive: true }
  );

  let resizeTimer = 0;
  new ResizeObserver(() => {
    const size = rect();
    if (!size.width || !size.height) return;
    w = size.width;
    h = size.height;
    // Instant: correct pixel grid + re-etch existing traces, so the raster
    // never stretches while dragging. Deferred: re-route the circuit and
    // resample word glyphs once the drag settles.
    resizeCanvases();
    readPanel();
    etchBoard();
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      layoutWords();
      buildCircuit();
      etchBoard();
      spawnBasePulses();
    }, 180);
  }).observe(canvas.parentElement!);

  let visible = true;
  let rafId = 0;
  let last = performance.now();
  const REPEL = 110;

  function loop() {
    const now = performance.now();
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const t = theme();

    if (now >= nextWordAt) {
      changeWord();
      nextWordAt = now + WORD_MS;
    }

    // Composite: board, pulses (computed comets, no persistent buffer), type
    ctx!.clearRect(0, 0, w, h);
    ctx!.setTransform(1, 0, 0, 1, 0, 0);
    ctx!.drawImage(board, 0, 0);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx!.globalCompositeOperation = t.additive ? 'lighter' : 'source-over';
    const [cr, cg, cb] = t.comet;

    for (const pulse of pulses) {
      const trace = traces[pulse.trace];
      pulse.s += pulse.v * dt;
      if (pulse.s > trace.total) {
        // The pulse lands: remember the spot so the pad can flash
        const [ex, ey] = pointAt(trace, trace.total);
        flashes.push({ x: ex, y: ey, born: now });
        pulse.trace = Math.floor(Math.random() * traces.length);
        pulse.s = -Math.random() * 400;
        pulse.v = t.pulseSpeed[0] + Math.random() * (t.pulseSpeed[1] - t.pulseSpeed[0]);
        continue;
      }
      if (pulse.s < 0) continue;
      const [x, y] = pointAt(trace, pulse.s);
      if (Math.hypot(x - mouse.x, y - mouse.y) < 150) pulse.s += pulse.v * dt * 0.9;

      // Comet tail re-evaluated along the trace every frame: it always lies
      // on the track and vanishes with the pulse (no ghost residue)
      const len = pulse.v * 0.25;
      for (let k = 6; k >= 1; k--) {
        const sk = pulse.s - (k / 6) * len;
        if (sk < 0) continue;
        const [tx, ty] = pointAt(trace, sk);
        const fadeK = 1 - k / 7;
        ctx!.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${(t.cometAlpha * fadeK * fadeK).toFixed(3)})`;
        ctx!.beginPath();
        ctx!.arc(tx, ty, 1.2 + fadeK * 2.2, 0, Math.PI * 2);
        ctx!.fill();
      }

      const glow = ctx!.createRadialGradient(x, y, 0, x, y, 8);
      glow.addColorStop(0, t.pulseCore);
      glow.addColorStop(0.35, t.pulseGlow);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx!.fillStyle = glow;
      ctx!.fillRect(x - 8, y - 8, 16, 16);
    }

    // Landing flashes: a brief expanding glow, then gone for real
    for (let i = flashes.length - 1; i >= 0; i--) {
      const age = (now - flashes[i].born) / 600;
      if (age >= 1) {
        flashes.splice(i, 1);
        continue;
      }
      const { x, y } = flashes[i];
      const a = (1 - age) * (1 - age);
      const r = 6 + age * 12;
      const burst = ctx!.createRadialGradient(x, y, 0, x, y, r);
      burst.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, ${(a * 0.8).toFixed(3)})`);
      burst.addColorStop(1, 'rgba(0,0,0,0)');
      ctx!.fillStyle = burst;
      ctx!.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx!.globalCompositeOperation = 'source-over';

    if (wordsOn) {
      wordCtx!.clearRect(0, 0, ww, wh);
      wordCtx!.globalCompositeOperation = t.additive ? 'lighter' : 'source-over';
      const time = now / 1000;
      // Physics tuned at 60fps; fr converts elapsed time to "frames' worth"
      // so the swarm moves identically on 120Hz displays and stutter frames
      const fr = dt * 60;
      const damp = Math.pow(0.9, fr);
      // Mouse lives in hero coordinates; the swarm in word-box coordinates
      const mx = mouse.x - wox;
      const my = mouse.y - woy;
      for (let i = 0; i < COUNT; i++) {
        const ix = i * 2;
        const pxp = positions[ix];
        const pyp = positions[ix + 1];
        let vx = velocities[ix] * damp + (goals[ix] - pxp) * stiffness * fr;
        let vy = velocities[ix + 1] * damp + (goals[ix + 1] - pyp) * stiffness * fr;
        const dx = pxp - mx;
        const dy = pyp - my;
        const d2 = dx * dx + dy * dy;
        if (d2 < REPEL * REPEL && d2 > 0.01) {
          const d = Math.sqrt(d2);
          const f = ((REPEL - d) / REPEL) * 2.4 * fr;
          vx += (dx / d) * f;
          vy += (dy / d) * f;
        }
        velocities[ix] = vx;
        velocities[ix + 1] = vy;
        positions[ix] = pxp + vx * fr;
        positions[ix + 1] = pyp + vy * fr;

        const s = style.size(seeds[i], t.particleCrisp);
        const twinkle = 0.7 + 0.3 * Math.sin(time * (1.5 + seeds[i] * 3) + seeds[i] * 40);
        wordCtx!.globalAlpha = twinkle * t.particleAlpha;
        const sprite = sprites[style.pick(seeds[i], time)];
        wordCtx!.drawImage(sprite, positions[ix] - s / 2, positions[ix + 1] - s / 2, s, s);
      }
      wordCtx!.globalAlpha = 1;
      wordCtx!.globalCompositeOperation = 'source-over';
    }

    rafId = requestAnimationFrame(loop);
  }

  function setRunning(run: boolean) {
    cancelAnimationFrame(rafId);
    if (run) {
      last = performance.now();
      // Don't fire a stale word change the instant the scene wakes up
      nextWordAt = Math.max(nextWordAt, last + 600);
      rafId = requestAnimationFrame(loop);
    }
  }

  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      setRunning(visible && !document.hidden);
    },
    { rootMargin: '80px' }
  ).observe(canvas);

  document.addEventListener('visibilitychange', () => setRunning(visible && !document.hidden));

  setRunning(true);
  canvas.classList.add('is-ready');
  wordCanvas?.classList.add('is-ready');
}
