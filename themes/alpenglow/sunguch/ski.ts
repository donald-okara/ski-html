// One ski: a flat bar with softly squared ends, bent along a curve. Two of them
// are the ears and two are the legs.

export type Point = [x: number, y: number];
/** A cubic curve, from the tip to where it goes into the coat. */
export type Curve = [Point, Point, Point, Point];

const round = (n: number) => Math.round(n * 10) / 10;
const STEPS = 14;

/** The outline to fill and to go around with a line `r * 2` wide, which rounds the corners. */
export const skiShape = ([a, b, c, d]: Curve, width: number, r = width * 0.31): string => {
  const at = (t: number): Point => {
    const u = 1 - t;
    const on = (k: 0 | 1) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k];
    return [on(0), on(1)];
  };
  const along = (t: number): Point => {
    const u = 1 - t;
    const on = (k: 0 | 1) => 3 * u * u * (b[k] - a[k]) + 6 * u * t * (c[k] - b[k]) + 3 * t * t * (d[k] - c[k]);
    const x = on(0);
    const y = on(1);
    const length = Math.hypot(x, y) || 1;
    return [x / length, y / length];
  };
  // Start and stop short by the corner's radius, which the line then gives back.
  const inset = (from: 0 | 1) => {
    const [x, y] = at(from);
    for (let i = 1; i <= 60; i++) {
      const t = from ? 1 - i / 150 : i / 150;
      const [px, py] = at(t);
      if (Math.hypot(px - x, py - y) >= r) return t;
    }
    return from ? 0.6 : 0.4;
  };
  const [first, last] = [inset(0), inset(1)];
  const half = width / 2 - r;
  const left: Point[] = [];
  const right: Point[] = [];
  for (let i = 0; i <= STEPS; i++) {
    const t = first + ((last - first) * i) / STEPS;
    const [x, y] = at(t);
    const [vx, vy] = along(t);
    left.push([x - vy * half, y + vx * half]);
    right.unshift([x + vy * half, y - vx * half]);
  }
  const smooth = (points: Point[]) =>
    points.slice(1).map((to, i) => {
      const from = points[i];
      const before = points[i - 1] ?? from;
      const after = points[i + 2] ?? to;
      const numbers = [from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6, to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6, to[0], to[1]];
      return `C${numbers.map(round).join(' ')}`;
    }).join('');
  return `M${left[0].map(round).join(' ')}${smooth(left)}L${right[0].map(round).join(' ')}${smooth(right)}Z`;
};

export const straight = (x1: number, y1: number, x2: number, y2: number): Curve =>
  [0, 1 / 3, 2 / 3, 1].map((t) => [x1 + (x2 - x1) * t, y1 + (y2 - y1) * t]) as Curve;
