/**
 * Particle styles for the hero swarm — one is picked at random per visit
 * (?scene=name forces one). A style owns everything that differs between
 * variants: swarm density, the cached sprite atlas, which sprite a particle
 * shows over time, and draw size. Scene physics never changes.
 */

export interface ParticleStyle {
  /** Swarm size — dense for small sprites, sparse for readable shapes. */
  count: number;
  /** Cached sprite atlas for the theme's particle color; drawImage per
   *  particle, never path/text calls. crisp = light theme (sharp ink). */
  sprites(rgb: readonly [number, number, number], crisp: boolean): HTMLCanvasElement[];
  /** Atlas index for a particle; time-varying styles shimmer. */
  pick(seed: number, time: number): number;
  /** Draw size in px for this seed. */
  size(seed: number, crisp: boolean): number;
  /** Light-theme ink override when the theme default reads too faint. */
  lightColor?: readonly [number, number, number];
}

function blank(px: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const s = document.createElement('canvas');
  s.width = s.height = px;
  return [s, s.getContext('2d')!];
}

// ── dots — the original: soft ember orbs / ink points ────
const dots: ParticleStyle = {
  count: 1400,
  sprites(rgb, crisp) {
    const [s, c] = blank(24);
    const g = c.createRadialGradient(12, 12, 0, 12, 12, 12);
    if (crisp) {
      // Ink dot for light backgrounds: a glow halo just reads as a smudge
      g.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 1)`);
      g.addColorStop(0.55, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.9)`);
      g.addColorStop(0.72, 'rgba(0,0,0,0)');
    } else {
      g.addColorStop(0, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.95)`);
      g.addColorStop(0.4, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.35)`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
    }
    c.fillStyle = g;
    c.fillRect(0, 0, 24, 24);
    return [s];
  },
  pick: () => 0,
  size: (seed, crisp) => (3 + seed * 5) * (crisp ? 0.75 : 1),
};

// ── ascii — monospace code glyphs, code-rain shimmer ─────
const GLYPHS = ['{', '}', '<', '>', '/', '*', '+', '=', ';', ':', '$', '#', '0', '1'];

const ascii: ParticleStyle = {
  count: 900,
  sprites(rgb, crisp) {
    return GLYPHS.map((ch) => {
      const [s, c] = blank(32);
      c.font = `500 22px 'Martian Mono', ui-monospace, monospace`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      if (!crisp) {
        c.shadowColor = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.8)`;
        c.shadowBlur = 5;
      }
      c.fillStyle = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
      c.fillText(ch, 16, 17);
      return s;
    });
  },
  // Seeded base glyph, slowly mutating through the set — shimmer without
  // the whole swarm flickering in sync
  pick: (seed, time) => Math.floor(seed * GLYPHS.length + time * (0.2 + seed * 0.6)) % GLYPHS.length,
  // Glyph strokes are too thin to survive shrinking on light — full size
  size: (seed) => 7 + seed * 7,
  lightColor: [150, 62, 16],
};

// ── circuit — PCB dust: pads, vias, test points, jumpers ─
const circuit: ParticleStyle = {
  count: 1100,
  sprites(rgb, crisp) {
    const ink = `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
    const glow = (c: CanvasRenderingContext2D) => {
      if (!crisp) {
        c.shadowColor = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.8)`;
        c.shadowBlur = 5;
      }
    };
    const shapes: Array<(c: CanvasRenderingContext2D) => void> = [
      (c) => {
        // pad: filled rounded square
        c.beginPath();
        c.roundRect(9, 9, 14, 14, 3);
        c.fillStyle = ink;
        c.fill();
      },
      (c) => {
        // via: hollow ring
        c.beginPath();
        c.arc(16, 16, 7.5, 0, Math.PI * 2);
        c.strokeStyle = ink;
        c.lineWidth = 3.5;
        c.stroke();
      },
      (c) => {
        // test point: plus
        c.fillStyle = ink;
        c.fillRect(14, 7, 4, 18);
        c.fillRect(7, 14, 18, 4);
      },
      (c) => {
        // jumper: filled diamond
        c.beginPath();
        c.moveTo(16, 7);
        c.lineTo(25, 16);
        c.lineTo(16, 25);
        c.lineTo(7, 16);
        c.closePath();
        c.fillStyle = ink;
        c.fill();
      },
    ];
    return shapes.map((draw) => {
      const [s, c] = blank(32);
      glow(c);
      draw(c);
      return s;
    });
  },
  // Solder doesn't morph: shape is fixed per particle
  pick: (seed) => Math.floor(seed * 4) % 4,
  size: (seed, crisp) => (4.5 + seed * 6) * (crisp ? 0.85 : 1),
  lightColor: [150, 62, 16],
};

export const PARTICLE_STYLES: Record<string, ParticleStyle> = { dots, ascii, circuit };
