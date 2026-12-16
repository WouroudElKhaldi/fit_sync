import { MOVES, type MoveName } from './moves';

/**
 * The animated athlete that shows an exercise. A small three-dimensional model: numbers in, simple shapes out, so the
 * website and the phone draw the same figure with their own SVG, from every side and also without internet.
 * The movements themselves are in moves.ts.
 *
 * x is forward, y is up, z is to the side. Directions are in degrees: 0 points up, 90 forward, 180 down, 270 back.
 * A limb is one of:
 *   angle                  forward and back, with its usual small distance from the body
 *   [angle, out]           the same, and this many degrees out to the side
 *   { f: angle, t: tilt }  seen from the front: 0 up, 90 straight out to the side, 180 down, tilted forward by t
 */
export type Limb = number | readonly [angle: number, out: number] | { f: number; t?: number };
export type Angles = [torso: Limb, upperArm: Limb, forearm: Limb, thigh: Limb, shin: Limb];
export interface Pose {
  at: Angles;
  /** The other leg and the other arm, when they do something else */
  leg?: [thigh: Limb, shin: Limb];
  arm?: [upperArm: Limb, forearm: Limb];
  foot?: number;
  head?: number;
  /** Degrees the shoulders turn */
  twist?: number;
}
type Joint = 'foot' | 'hip' | 'hand' | 'shoulder' | 'knee';
type Part = 'torso' | 'upperArm' | 'forearm' | 'thigh' | 'shin';
type P3 = [x: number, y: number, z: number];
/** What stands around the person. A slab goes from one point to the other in side view: a seat, a backrest, a box. */
export type Prop =
  | { slab: [x1: number, y1: number, x2: number, y2: number]; thick?: number; wide?: number; z?: number; legs?: boolean; /** Between you and the person when you look from the front */ front?: boolean }
  | { rod: [P3, P3]; width?: number; front?: boolean }
  | { ball: [x: number, y: number, r: number] };
export interface Move {
  from: Pose;
  to: Pose;
  /** The joint that stays where it is, and where */
  fixed: [joint: Joint, x: number, y: number];
  fixedTo?: [x: number, y: number];
  /** Where the weight is held. `one`: only in the hand on your side. `chest`: one thing in both hands */
  holds?: Joint | 'back' | 'chest' | 'none' | 'one' | 'roller';
  /** How a dumbbell lies in the hand: across, or pointing forward */
  grip?: 'across' | 'forward';
  /** A cable, band or lever comes from here. Two of them for a cable crossover. */
  pulley?: [x: number, y: number, z?: number];
  props?: Prop[];
  works: Part[];
  seconds?: number;
  /** The side to look from first */
  look?: ViewName;
}
export type ViewName = 'angle' | 'side' | 'front';
export interface Camera { turn: number; tilt: number }
/** Every movement can be seen from all of these, and from everything between them. */
export const VIEWS: Record<ViewName, Camera> = { angle: { turn: 42, tilt: 14 }, side: { turn: 0, tilt: 3 }, front: { turn: 88, tilt: 7 } };

export type { MoveName };
export const MOVE_NAMES = Object.keys(MOVES) as MoveName[];
export const isMove = (name: string | null | undefined): name is MoveName => !!name && name in MOVES;
const specOf = (name: MoveName): Move => MOVES[name];
export const viewOf = (name: MoveName): ViewName => specOf(name).look ?? 'angle';

/** What to draw, back to front, already in the coordinates of the picture. The tone decides the colour: that choice belongs to the app. */
export type Tone = 'floor' | 'prop' | 'propTop' | 'back' | 'body' | 'works' | 'weight' | 'cable';
export type Shape =
  | { type: 'path'; d: string; tone: Tone }
  | { type: 'line'; x1: number; y1: number; x2: number; y2: number; width: number; tone: Tone }
  | { type: 'ring'; x: number; y: number; rx: number; ry: number; width: number; tone: Tone };
export const FIGURE_BOX = { x: -110, y: -15, width: 220, height: 220 };
const TOP = 196;

const LENGTH = { torso: 48, upperArm: 27, forearm: 25, thigh: 41, shin: 39, foot: 13, head: 19 };
const OUT = { torso: 0, upperArm: 9, forearm: 2, thigh: 5, shin: 0 };
const SHOULDER = 15;
const HIP = 8;
const add = (a: P3, b: P3, k = 1): P3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const rad = (degrees: number) => (degrees * Math.PI) / 180;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The short way round */
const turn = (a: number, b: number, t: number) => a + (((((b - a) % 360) + 540) % 360) - 180) * t;

const PARTS: Part[] = ['torso', 'upperArm', 'forearm', 'thigh', 'shin'];
function directionOf(limb: Limb, part: Part, side: 1 | -1): P3 {
  if (typeof limb === 'object' && 'f' in limb) {
    const [f, t] = [rad(limb.f), rad(limb.t ?? 0)];
    return [Math.sin(t), Math.cos(f) * Math.cos(t), (part === 'torso' ? 1 : side) * Math.sin(f) * Math.cos(t)];
  }
  const [angle, out] = typeof limb === 'number' ? [limb, OUT[part]] : limb;
  return [Math.sin(rad(angle)) * Math.cos(rad(out)), Math.cos(rad(angle)) * Math.cos(rad(out)), (part === 'torso' ? 0 : side) * Math.sin(rad(out))];
}
/** From one direction to the other over the ball, so a limb keeps its length. */
function between(a: P3, b: P3, t: number): P3 {
  const cos = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
  const angle = Math.acos(cos);
  if (angle < 0.001 || angle > 3.14) return t < 0.5 ? a : b;
  const [p, q] = [Math.sin((1 - t) * angle) / Math.sin(angle), Math.sin(t * angle) / Math.sin(angle)];
  return [a[0] * p + b[0] * q, a[1] * p + b[1] * q, a[2] * p + b[2] * q];
}

/** Where the figure is in its repetition: up quickly, a short hold, down slowly, a short hold. */
export function phaseAt(move: MoveName, milliseconds: number): number {
  const seconds = specOf(move).seconds ?? 2.8;
  const t = ((milliseconds / 1000) % seconds) / seconds;
  const ease = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;
  if (t < 0.36) return ease(t / 0.36);
  if (t < 0.46) return 1;
  if (t < 0.92) return 1 - ease((t - 0.46) / 0.46);
  return 0;
}

const BAR_TOOLS = ['barbell', 'smith-machine', 'trap-bar', 'ez-bar'];
const NO_TOOL = ['body-only', 'pull-up-bar', 'dip-bars', 'box', 'suspension', 'foam-roll', 'cardio-machine', 'jump-rope', 'rope', 'exercise-ball'];
const PULLED = ['cable', 'bands', 'machine'];

// ─── The body ────────────────────────────────────────────
interface Side { s: P3; h: P3; elbow: P3; hand: P3; knee: P3; ankle: P3; toe: P3 }
function skeleton(name: MoveName, move: Move, phase: number) {
  const towards = (from: Limb, to: Limb, part: Part, side: 1 | -1) => between(directionOf(from, part, side), directionOf(to, part, side), phase);
  const build = (hip: P3) => {
    const up = towards(move.from.at[0], move.to.at[0], 'torso', 1);
    const twist = rad(mix(move.from.twist ?? 0, move.to.twist ?? 0, phase));
    // Across the shoulders: to the side, at a right angle to the spine, turned around it by the twist.
    const bend = Math.hypot(up[0], up[1]) || 1;
    const across: P3 = [(-up[0] / bend) * up[2], (-up[1] / bend) * up[2], bend];
    const ahead: P3 = [up[1] * across[2] - up[2] * across[1], up[2] * across[0] - up[0] * across[2], up[0] * across[1] - up[1] * across[0]];
    const [c, s] = [Math.cos(twist), Math.sin(twist)];
    const width = add([across[0] * c, across[1] * c, across[2] * c], ahead, s);
    /** Arms follow the shoulders when they turn. */
    const spun = (d: P3): P3 => {
      if (!twist) return d;
      const [x, z, y] = [d[0] * ahead[0] + d[1] * ahead[1] + d[2] * ahead[2], d[0] * across[0] + d[1] * across[1] + d[2] * across[2], d[0] * up[0] + d[1] * up[1] + d[2] * up[2]];
      const turned: P3 = add(add([0, 0, 0], ahead, x * c + z * s), across, z * c - x * s);
      return add(turned, up, y);
    };
    const shoulder = add(hip, up, LENGTH.torso + (name === 'shrug' ? phase * 6 : 0));
    const side = (dir: 1 | -1): Side => {
      const limbs = PARTS.map((part, i) => towards(move.from.at[i], move.to.at[i], part, dir));
      if (dir < 0 && (move.from.arm || move.to.arm)) {
        const [a, b] = [move.from.arm ?? [move.from.at[1], move.from.at[2]], move.to.arm ?? [move.to.at[1], move.to.at[2]]];
        limbs[1] = towards(a[0], b[0], 'upperArm', dir);
        limbs[2] = towards(a[1], b[1], 'forearm', dir);
      }
      if (dir < 0 && move.from.leg && move.to.leg) {
        limbs[3] = towards(move.from.leg[0], move.to.leg[0], 'thigh', dir);
        limbs[4] = towards(move.from.leg[1], move.to.leg[1], 'shin', dir);
      }
      const start = add(add(shoulder, width, dir * SHOULDER), up, -4);
      const h = add(hip, across, dir * HIP);
      const elbow = add(start, spun(limbs[1]), LENGTH.upperArm);
      const knee = add(h, limbs[3], LENGTH.thigh);
      const ankle = add(knee, limbs[4], LENGTH.shin);
      const foot = turn(move.from.foot ?? 92, move.to.foot ?? 92, phase);
      return { s: start, h, elbow, hand: add(elbow, spun(limbs[2]), LENGTH.forearm), knee, ankle, toe: add(ankle, directionOf([foot, 10], 'shin', dir), LENGTH.foot) };
    };
    return { hip, up, ahead, shoulder, near: side(1), far: side(-1) };
  };
  const [joint, x0, y0] = move.fixed;
  const target = [mix(x0, move.fixedTo?.[0] ?? x0, phase), mix(y0, move.fixedTo?.[1] ?? y0, phase) + (joint === 'foot' ? 4 : 0)];
  const draft = build([0, 0, 0]);
  const spot: P3 = { foot: draft.near.ankle, hip: draft.hip, hand: draft.near.hand, shoulder: draft.shoulder, knee: draft.near.knee }[joint];
  // Somebody lying on their side also has to stay in the middle of the picture.
  const body = build([target[0] - spot[0], target[1] - spot[1], Math.abs(draft.up[2]) > 0.6 ? -spot[2] + 44 : 0]);
  // The head looks where the body goes: a little up when the body leans far forward.
  const lean = (Math.atan2(body.up[0], body.up[1]) * 180) / Math.PI;
  const tip = rad(move.from.head !== undefined ? turn(move.from.head, move.to.head ?? move.from.head, phase) : lean + (lean > 40 && lean < 130 ? -14 : 4));
  const flat = Math.hypot(body.up[0], body.up[1]);
  const head = add(body.shoulder, [Math.sin(tip) * flat, Math.cos(tip) * flat, body.up[2]], LENGTH.head);
  return { ...body, head, ground: target };
}

// ─── The picture ─────────────────────────────────────────
type P2 = [x: number, y: number];
function outline(points: P2[]): string {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P2, a: P2, b: P2) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list: P2[]) => {
    const hull: P2[] = [];
    for (const p of list) {
      while (hull.length > 1 && cross(hull[hull.length - 2], hull[hull.length - 1], p) <= 0) hull.pop();
      hull.push(p);
    }
    hull.pop();
    return hull;
  };
  const left = half(sorted);
  return `M${[...left, ...half(sorted.reverse())].map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;
}
const CIRCLE = Array.from({ length: 14 }, (_, i): P2 => [Math.cos((i / 7) * Math.PI), Math.sin((i / 7) * Math.PI)]);
/** The outline around a few discs, so a limb is thick at one end and thin at the other. */
const around = (discs: [P2, number][]) => outline(discs.flatMap(([[x, y], r]) => CIRCLE.map(([c, s]): P2 => [x + c * r, y + s * r])));

/** `phase` goes from 0 (start of the movement) to 1 (end). `camera` is where you stand: see VIEWS. */
export function figureShapes(name: MoveName, equipment: string, phase: number, camera: Camera = VIEWS[viewOf(name)]): Shape[] {
  const move = specOf(name);
  const body = skeleton(name, move, phase);
  const [cos, sin] = [Math.cos(rad(camera.turn)), Math.sin(rad(camera.turn))];
  const [cosTilt, sinTilt] = [Math.cos(rad(camera.tilt)), Math.sin(rad(camera.tilt))];
  const depth = (p: P3) => p[0] * sin + p[2] * cos;
  const see = (p: P3): P2 => [p[0] * cos - p[2] * sin, TOP - (p[1] * cosTilt - depth(p) * sinTilt) - 46 * sinTilt];

  const drawn: { depth: number; shapes: Shape[] }[] = [];
  const draw = (at: number, ...shapes: Shape[]) => void drawn.push({ depth: at, shapes });
  const rod = (a: P3, b: P3, width: number, tone: Tone): Shape => {
    const [[x1, y1], [x2, y2]] = [see(a), see(b)];
    return { type: 'line', x1, y1, x2, y2, width, tone };
  };
  const middle = (...points: P3[]) => points.reduce((sum, p) => sum + depth(p), 0) / points.length;

  // ── Around the person. Behind everything, unless it stands in front.
  const BEHIND = -1000;
  const slab = (p: Extract<Prop, { slab: unknown }>): Shape[] => {
    const [x1, y1, x2, y2] = p.slab;
    const [thick, wide, z] = [p.thick ?? 7, p.wide ?? 11, p.z ?? 0];
    const long = Math.hypot(x2 - x1, y2 - y1) || 1;
    const n: P3 = [(-(y2 - y1) / long) * (thick / 2), ((x2 - x1) / long) * (thick / 2), 0];
    const corner = (end: 0 | 1, up: 1 | -1, side: 1 | -1): P3 => [(end ? x2 : x1) + n[0] * up, (end ? y2 : y1) + n[1] * up, z + wide * side];
    const all = ([0, 1] as const).flatMap((e) => ([1, -1] as const).flatMap((u) => ([1, -1] as const).map((s) => corner(e, u, s))));
    const shapes: Shape[] = [];
    if (p.legs) for (const x of [x1 + 7, x2 - 7]) for (const s of [-1, 1]) shapes.push(rod([x, y1 - thick / 2, z + s * (wide - 3)], [x, 0, z + s * (wide - 3)], 3.2, 'prop'));
    shapes.push({ type: 'path', d: outline(all.map(see)), tone: 'prop' });
    // The face that looks at you is lighter.
    const facing = n[0] * sin * cosTilt + n[1] * sinTilt;
    if (Math.abs(facing) > 0.12 * thick) {
      const up = facing > 0 ? 1 : -1;
      shapes.push({ type: 'path', d: outline([corner(0, up, 1), corner(0, up, -1), corner(1, up, -1), corner(1, up, 1)].map(see)), tone: 'propTop' });
    }
    return shapes;
  };
  for (const [i, p] of (move.props ?? []).entries()) {
    const back = BEHIND + i;
    if ('slab' in p) draw(p.front && camera.turn > 12 ? middle([(p.slab[0] + p.slab[2]) / 2, 0, 0]) : back, ...slab(p));
    else if ('rod' in p) draw(p.front ? middle(...p.rod) : back, rod(p.rod[0], p.rod[1], p.width ?? 4, 'prop'));
    else {
      const [x, y] = see([p.ball[0], p.ball[1], 0]);
      draw(back, { type: 'path', d: around([[[x, y], p.ball[2]]]), tone: 'prop' }, { type: 'path', d: around([[[x - 6, y - 8], p.ball[2] * 0.45]]), tone: 'propTop' });
    }
  }

  // ── The person
  const centre = depth(body.hip);
  const tone = (part: Part, back: boolean): Tone => (move.works.includes(part) ? 'works' : back ? 'back' : 'body');
  const limb = (a: P3, b: P3, r1: number, r2: number, t: Tone) => draw(middle(a, b), { type: 'path', d: around([[see(a), r1], [see(b), r2]]), tone: t });
  for (const s of [body.near, body.far]) {
    const back = depth(s.h) - centre < -4;
    limb(s.ankle, s.toe, 3.8, 2.8, back ? 'back' : 'body');
    limb(s.knee, s.ankle, 5.4, 3.6, tone('shin', back));
    limb(s.h, s.knee, 8, 5.6, tone('thigh', back));
    limb(s.s, s.elbow, 5.4, 4.2, tone('upperArm', back));
    limb(s.elbow, s.hand, 4.4, 3, tone('forearm', back));
    draw(depth(s.hand) + 0.1, { type: 'path', d: around([[see(s.hand), 4]]), tone: back ? 'back' : 'body' });
  }
  const trunk = (share: number) => add(body.hip, body.up, LENGTH.torso * share);
  draw(middle(body.hip, body.shoulder), { type: 'path', d: around([[see(add(body.near.s, body.up, -3)), 6.4], [see(add(body.far.s, body.up, -3)), 6.4], [see(trunk(0.7)), 10.5], [see(trunk(0.25)), 8.6], [see(body.near.h), 7.4], [see(body.far.h), 7.4]]), tone: tone('torso', false) });
  draw(depth(body.head), { type: 'path', d: around([[see(add(body.shoulder, body.up, -2)), 4.6], [see(body.head), 4.2]]), tone: 'body' }, { type: 'path', d: around([[see(body.head), 10]]), tone: 'body' });

  // ── The weight
  const holds = move.holds ?? 'hand';
  if (holds !== 'none' && !NO_TOOL.includes(equipment)) {
    const hands = holds === 'one' ? [body.near.hand] : [body.near.hand, body.far.hand];
    const centreOf = (a: P3, b: P3): P3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const feet = centreOf(body.near.ankle, body.far.ankle);
    const bar = (at: P3) => {
      const half = equipment === 'ez-bar' ? 36 : 56;
      draw(depth(at) + 4, rod(add(at, [0, 0, -half]), add(at, [0, 0, half]), 3, 'weight'));
      for (const z of [-half + 8, half - 8]) {
        const plate = add(at, [0, 0, z]);
        const [x, y] = see(plate);
        draw(depth(plate), { type: 'ring', x, y, rx: Math.max(1.5, 13 * Math.abs(cos)), ry: 13, width: 5, tone: 'weight' });
      }
      if (equipment === 'smith-machine') for (const z of [-46, 46]) draw(BEHIND, rod([at[0], 0, z], [at[0], 182, z], 5, 'prop'));
    };
    const dumbbell = (at: P3) => {
      const axis: P3 = move.grip === 'forward' ? [1, 0, 0] : [0, 0, 1];
      draw(depth(at) + 3, rod(add(at, axis, -9), add(at, axis, 9), 3.4, 'weight'), rod(add(at, axis, -10), add(at, axis, -6.5), 11, 'weight'), rod(add(at, axis, 6.5), add(at, axis, 10), 11, 'weight'));
    };
    /** A cable station: the post and its stack of plates */
    const tower = (foot: P3, top: number) => {
      const up = (y: number): P3 => [foot[0], y, foot[2]];
      draw(BEHIND, rod(foot, up(Math.max(top, 150) + 6), 7, 'prop'), rod(up(12), up(62), 15, 'prop'), rod(up(12), up(34), 11, 'propTop'));
    };
    const disc = (at: P3, r: number) => draw(depth(at) + 5, { type: 'path', d: around([[see(at), r]]), tone: 'weight' });
    const ring = (at: P3, r: number) => {
      const [x, y] = see(at);
      draw(depth(at) + 5, { type: 'ring', x, y, rx: Math.max(2, r * Math.abs(cos)), ry: r, width: 5, tone: 'weight' });
    };
    const kettlebell = (at: P3) => {
      const [x, y] = see(at);
      draw(depth(at) + 4, { type: 'ring', x, y: y + 2, rx: 4.5, ry: 4.5, width: 3, tone: 'weight' }, { type: 'path', d: around([[[x, y + 11], 7.8]]), tone: 'weight' });
    };

    if (holds === 'foot') {
      // The platform of a leg press goes with the feet.
      const at: P3 = [feet[0] + 8, feet[1] + 8, 0];
      draw(camera.turn > 60 ? depth(at) + 20 : BEHIND + 500, ...slab({ slab: [at[0] - 12, at[1] + 16, at[0] + 12, at[1] - 16], wide: 22, thick: 6 }));
    } else if (holds === 'roller') {
      const ankle = body.near.ankle;
      if (equipment === 'cable' || equipment === 'bands') {
        draw(depth(ankle) - 1, rod([66, 5, ankle[2]], ankle, 1.8, 'cable'));
        if (equipment === 'cable') tower([74, 0, ankle[2]], 5);
      }
      else if (equipment !== 'dumbbell') {
        const at = add(feet, [name === 'leg-extension' ? 5 : -5, 0, 0]);
        draw(depth(at) + 6, rod(add(at, [0, 0, -17]), add(at, [0, 0, 17]), 9, 'weight'));
      }
    } else {
      let places: P3[] = hands;
      if (holds === 'back') places = [add(add(body.shoulder, body.ahead, -9), body.up, 1)];
      else if (holds === 'hip') places = [add(body.hip, body.ahead, 11)];
      else if (holds === 'knee') places = [add(centreOf(body.near.knee, body.far.knee), [-4, 8, 0])];
      else if (holds === 'chest') places = [centreOf(body.near.hand, body.far.hand)];
      const together = centreOf(places[0], places[places.length - 1]);
      const onBody = holds === 'back' || holds === 'hip' || holds === 'knee';
      if (PULLED.includes(equipment) && !onBody) {
        const two = name === 'cable-crossover';
        // A cable from the middle pulls one handle, held with both hands.
        const ends = equipment === 'cable' && !two && places.length === 2 ? [together] : places;
        if (ends.length === 1 && places.length === 2) draw(depth(together) + 3, rod(places[0], places[1], 4, 'weight'));
        const [px, py, pz = 0] = move.pulley ?? (equipment === 'machine' ? [-34, 120] : [60, 4]);
        for (const [i, place] of ends.entries()) {
          const side = i ? -1 : 1;
          const anchor: P3 = equipment === 'bands' ? (py > 90 ? [px, py, 0] : [body.ground[0], 1, side * 8]) : [px, py, two ? pz * side : equipment === 'machine' ? side * 18 : pz];
          draw(Math.min(depth(place), depth(anchor)) - 2, rod(anchor, place, equipment === 'machine' ? 4.5 : 1.8, equipment === 'machine' ? 'prop' : 'cable'));
          if (equipment === 'machine') draw(depth(place) + 3, rod(add(place, [0, 0, -6]), add(place, [0, 0, 6]), 6, 'weight'));
          if (equipment === 'cable') {
            const foot: P3 = pz && Math.abs(px) < 30 ? [px, 0, anchor[2] + Math.sign(anchor[2]) * 9] : [px + (px >= 0 ? 9 : -9), 0, anchor[2]];
            tower(foot, py);
            draw(BEHIND, rod([foot[0], py, foot[2]], anchor, 5, 'prop'));
          }
        }
        if (equipment === 'machine') draw(BEHIND, rod([px, 0, 0], [px, py, 0], 9, 'prop'), rod([px, py, -20], [px, py, 20], 6, 'prop'));
      } else if (BAR_TOOLS.includes(equipment) || (onBody && equipment === 'machine')) bar(onBody || holds === 'one' ? places[0] : [together[0], together[1], 0]);
      else if (equipment === 'medicine-ball' || equipment === 'strongman') disc(onBody ? places[0] : together, 10);
      else if (equipment === 'plate' || equipment === 'ab-wheel') ring(onBody ? places[0] : together, 11);
      else if (equipment === 'sled') disc(together, 5);
      else (holds === 'back' ? hands : places).forEach(equipment === 'kettlebell' ? kettlebell : dumbbell);
    }
  }

  const floor: Shape = camera.tilt < 10 ? rod([-92 * Math.abs(cos), 0, 92 * sin], [92 * Math.abs(cos), 0, -92 * sin], 2, 'floor') : { type: 'path', d: outline(Array.from({ length: 28 }, (_, i) => see([Math.cos((i / 14) * Math.PI) * 88, 0, Math.sin((i / 14) * Math.PI) * 70]))), tone: 'floor' };
  return [floor, ...drawn.sort((a, b) => a.depth - b.depth).flatMap((d) => d.shapes)];
}
