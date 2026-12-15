/**
 * The animated athlete that shows an exercise. Plain numbers in, simple shapes out, so the website and the
 * phone draw the same figure with their own SVG, also without internet.
 *
 * A pose is a list of angles in degrees: 0 points up, 90 forward (right), 180 down, 270 back.
 * Side view: [torso, upper arm, forearm, thigh, shin]. Front view: the same for one side, the other is its mirror.
 */
type Angles = [torso: number, upperArm: number, forearm: number, thigh: number, shin: number];
interface Pose {
  at: Angles;
  /** The other leg, when it does something else */
  leg?: [thigh: number, shin: number];
  /** The other arm */
  arm?: [upperArm: number, forearm: number];
  foot?: number;
  head?: number;
}
type Joint = 'foot' | 'hip' | 'hand' | 'shoulder' | 'knee';
type Part = 'torso' | 'upperArm' | 'forearm' | 'thigh' | 'shin';
interface Move {
  view?: 'front';
  from: Pose;
  to: Pose;
  /** The joint that stays where it is, and where */
  fixed: [joint: Joint, x: number, y: number];
  fixedTo?: [x: number, y: number];
  /** Where the weight is held */
  holds?: Joint | 'back' | 'none';
  /** A cable or band comes from here */
  pulley?: [x: number, y: number];
  /** Benches, boxes and bars: x, y (top), width, height */
  props?: [x: number, y: number, width: number, height: number][];
  works: Part[];
  seconds?: number;
}

const BENCH: [number, number, number, number] = [-52, 34, 100, 7];
const STAND = [180, 180] as const;

const MOVES = {
  squat: { from: { at: [4, 215, 35, ...STAND] }, to: { at: [38, 230, 20, 98, 205] }, fixed: ['foot', 0, 0], holds: 'back', works: ['thigh'] },
  deadlift: { from: { at: [72, 180, 180, 122, 196] }, to: { at: [0, 180, 180, ...STAND] }, fixed: ['foot', 0, 0], works: ['thigh', 'torso'] },
  'good-morning': { from: { at: [4, 215, 35, ...STAND] }, to: { at: [78, 285, 100, 168, 188] }, fixed: ['foot', 0, 0], holds: 'back', works: ['thigh', 'torso'] },
  swing: { from: { at: [62, 205, 212, 150, 196] }, to: { at: [-4, 92, 90, ...STAND] }, fixed: ['foot', 0, 0], works: ['thigh', 'torso'], seconds: 1.8 },
  clean: { from: { at: [66, 180, 180, 120, 198] }, to: { at: [4, 118, 318, 168, 190] }, fixed: ['foot', 0, 0], works: ['thigh', 'torso'], seconds: 2.4 },
  'clean-press': { from: { at: [62, 180, 180, 122, 198] }, to: { at: [0, 6, 2, ...STAND] }, fixed: ['foot', 0, 0], works: ['thigh', 'upperArm'], seconds: 3 },
  lunge: { from: { at: [0, 180, 180, 176, 180], leg: [184, 180] }, to: { at: [4, 180, 180, 95, 180], leg: [190, 262] }, fixed: ['foot', 18, 0], works: ['thigh'] },
  'step-up': { from: { at: [14, 180, 180, 100, 186], leg: [184, 184] }, to: { at: [0, 180, 180, ...STAND], leg: [170, 190] }, fixed: ['foot', 14, 32], props: [[-6, 32, 46, 32]], works: ['thigh'] },
  'leg-press': { from: { at: [-52, 150, 130, 52, 128] }, to: { at: [-52, 150, 130, 62, 66] }, fixed: ['hip', -26, 22], holds: 'foot', props: [[-74, 22, 52, 6]], works: ['thigh'] },
  'leg-extension': { from: { at: [-8, 170, 160, 90, 184] }, to: { at: [-8, 170, 160, 90, 98] }, fixed: ['hip', -24, 52], holds: 'foot', props: [[-42, 45, 56, 8], [-44, 92, 7, 50]], works: ['thigh'] },
  'leg-curl': { from: { at: [90, 170, 100, 270, 270] }, to: { at: [90, 170, 100, 270, 6] }, fixed: ['hip', 0, 46], holds: 'foot', props: [[-34, 39, 100, 7]], works: ['thigh'] },
  'calf-raise': { from: { at: [0, 180, 180, ...STAND], foot: 78 }, to: { at: [0, 180, 180, ...STAND], foot: 128 }, fixed: ['foot', 0, 10], fixedTo: [2, 20], props: [[2, 9, 26, 9]], works: ['shin'], seconds: 2 },
  'hip-thrust': { from: { at: [298, 112, 104, 62, 182] }, to: { at: [272, 92, 84, 88, 180] }, fixed: ['foot', 34, 0], holds: 'hip', props: [[-76, 34, 26, 34]], works: ['thigh'] },
  jump: { from: { at: [40, 235, 215, 112, 204] }, to: { at: [0, 20, 10, ...STAND], foot: 160 }, fixed: ['foot', 0, 0], fixedTo: [0, 26], holds: 'none', works: ['thigh', 'shin'], seconds: 1.5 },
  'box-jump': { from: { at: [42, 235, 215, 112, 204] }, to: { at: [26, 110, 90, 125, 200] }, fixed: ['foot', -30, 0], fixedTo: [26, 38], holds: 'none', props: [[8, 38, 46, 38]], works: ['thigh', 'shin'], seconds: 1.9 },
  run: { from: { at: [10, 140, 60, 130, 200], leg: [205, 262], arm: [225, 130] }, to: { at: [10, 225, 130, 205, 262], leg: [130, 200], arm: [140, 60] }, fixed: ['hip', 0, 80], holds: 'none', works: ['thigh', 'shin'], seconds: 0.9 },
  bike: { from: { at: [42, 120, 110, 100, 198], leg: [142, 196] }, to: { at: [42, 120, 110, 142, 196], leg: [100, 198] }, fixed: ['hip', -20, 78], holds: 'none', props: [[-30, 74, 22, 5]], works: ['thigh'], seconds: 1.1 },
  carry: { from: { at: [2, 180, 180, 158, 184], leg: [204, 214] }, to: { at: [2, 180, 180, 204, 214], leg: [158, 184] }, fixed: ['hip', 0, 80], works: ['forearm', 'torso'], seconds: 1.5 },

  'bench-press': { from: { at: [270, 110, 2, 95, 180] }, to: { at: [270, 4, 0, 95, 180] }, fixed: ['hip', 14, 42], props: [BENCH], works: ['upperArm', 'torso'] },
  'incline-press': { from: { at: [318, 135, 6, 95, 180] }, to: { at: [318, 12, 4, 95, 180] }, fixed: ['hip', 10, 42], props: [[-8, 35, 42, 7]], works: ['upperArm', 'torso'] },
  'push-up': { from: { at: [72, 178, 180, 252, 252], foot: 190 }, to: { at: [88, 262, 168, 268, 268], foot: 190 }, fixed: ['hand', 40, 0], holds: 'none', works: ['upperArm', 'torso'] },
  dip: { from: { at: [10, 180, 180, 168, 250] }, to: { at: [26, 252, 168, 176, 250] }, fixed: ['hand', 6, 62], holds: 'none', props: [[-30, 60, 66, 5]], works: ['upperArm', 'torso'] },
  'overhead-press': { view: 'front', from: { at: [0, 142, 12, 176, 180] }, to: { at: [0, 14, -6, 176, 180] }, fixed: ['foot', 0, 0], works: ['upperArm'] },
  fly: { view: 'front', from: { at: [0, 84, 72, 176, 180] }, to: { at: [0, 142, 236, 176, 180] }, fixed: ['foot', 0, 0], pulley: [70, 128], works: ['torso', 'upperArm'] },
  pullover: { from: { at: [270, 290, 284, 95, 180] }, to: { at: [270, 2, 4, 95, 180] }, fixed: ['hip', 14, 42], props: [BENCH], works: ['upperArm', 'torso'] },

  row: { from: { at: [62, 180, 180, 158, 192] }, to: { at: [62, 262, 178, 158, 192] }, fixed: ['foot', 0, 0], works: ['torso', 'upperArm'] },
  'pull-up': { view: 'front', from: { at: [0, 26, 2, 178, 182] }, to: { at: [0, 138, 4, 178, 182] }, fixed: ['hand', 26, 184], holds: 'none', props: [[-62, 189, 124, 5]], works: ['torso', 'upperArm'] },
  pulldown: { from: { at: [352, 18, 8, 92, 180] }, to: { at: [344, 162, 24, 92, 180] }, fixed: ['hip', -10, 44], pulley: [20, 168], props: [[-28, 37, 40, 7]], works: ['torso', 'upperArm'] },
  'rear-fly': { view: 'front', from: { at: [0, 168, 176, 176, 180] }, to: { at: [0, 88, 84, 176, 180] }, fixed: ['foot', 0, 0], pulley: [0, 60], works: ['upperArm', 'torso'] },
  shrug: { view: 'front', from: { at: [0, 176, 180, 176, 180] }, to: { at: [0, 176, 180, 176, 180] }, fixed: ['foot', 0, 0], works: ['torso'], seconds: 1.8 },
  'upright-row': { view: 'front', from: { at: [0, 170, 190, 176, 180] }, to: { at: [0, 72, 222, 176, 180] }, fixed: ['foot', 0, 0], works: ['upperArm'] },
  'lateral-raise': { view: 'front', from: { at: [0, 172, 176, 176, 180] }, to: { at: [0, 92, 88, 176, 180] }, fixed: ['foot', 0, 0], works: ['upperArm'] },
  'front-raise': { from: { at: [0, 176, 174, ...STAND] }, to: { at: [0, 90, 86, ...STAND] }, fixed: ['foot', 0, 0], works: ['upperArm'] },

  curl: { from: { at: [0, 184, 168, ...STAND] }, to: { at: [0, 176, 24, ...STAND] }, fixed: ['foot', 0, 0], works: ['upperArm'] },
  'preacher-curl': { from: { at: [16, 132, 128, 92, 180] }, to: { at: [16, 132, 12, 92, 180] }, fixed: ['hip', -18, 48], props: [[-36, 41, 36, 7]], works: ['upperArm'] },
  'wrist-curl': { from: { at: [30, 160, 100, 92, 180] }, to: { at: [30, 160, 82, 92, 180] }, fixed: ['hip', -18, 48], props: [[-36, 41, 36, 7]], works: ['forearm'], seconds: 1.8 },
  pushdown: { from: { at: [8, 172, 40, ...STAND] }, to: { at: [8, 178, 166, ...STAND] }, fixed: ['foot', 0, 0], pulley: [44, 166], works: ['upperArm'] },
  kickback: { from: { at: [66, 252, 160, 160, 192] }, to: { at: [66, 252, 254, 160, 192] }, fixed: ['foot', 0, 0], works: ['upperArm'] },
  'overhead-extension': { from: { at: [0, 4, 232, ...STAND] }, to: { at: [0, 6, 2, ...STAND] }, fixed: ['foot', 0, 0], works: ['upperArm'] },
  skullcrusher: { from: { at: [270, 350, 262, 95, 180] }, to: { at: [270, 2, 0, 95, 180] }, fixed: ['hip', 14, 42], props: [BENCH], works: ['upperArm'] },

  crunch: { from: { at: [272, 318, 130, 48, 148] }, to: { at: [312, 350, 170, 48, 148] }, fixed: ['hip', 4, 8], holds: 'none', works: ['torso'] },
  'leg-raise': { from: { at: [270, 92, 92, 88, 90] }, to: { at: [270, 92, 92, 8, 4] }, fixed: ['hip', 0, 8], holds: 'none', works: ['torso', 'thigh'] },
  'hanging-leg-raise': { from: { at: [0, 2, 0, 180, 182] }, to: { at: [352, 4, 0, 84, 92] }, fixed: ['hand', 0, 184], holds: 'none', props: [[-34, 189, 68, 5]], works: ['torso', 'thigh'] },
  plank: { from: { at: [80, 178, 92, 260, 262], foot: 190 }, to: { at: [79, 178, 92, 261, 262], foot: 190 }, fixed: ['foot', -62, 4], holds: 'none', works: ['torso'], seconds: 3 },
  'mountain-climber': { from: { at: [70, 178, 180, 252, 252], leg: [120, 236], foot: 190 }, to: { at: [70, 178, 180, 120, 236], leg: [252, 252], foot: 190 }, fixed: ['hand', 42, 0], holds: 'none', works: ['torso', 'thigh'], seconds: 1.1 },
  rollout: { from: { at: [52, 176, 172, 186, 270] }, to: { at: [98, 62, 72, 222, 270] }, fixed: ['knee', -24, 2], holds: 'hand', works: ['torso'] },
  'russian-twist': { view: 'front', from: { at: [-5, 200, 235, 128, 206], arm: [185, 150] }, to: { at: [5, 185, 150, 128, 206], arm: [200, 235] }, fixed: ['hip', 0, 12], works: ['torso'], seconds: 1.8 },
  'side-bend': { view: 'front', from: { at: [0, 176, 180, 176, 180] }, to: { at: [26, 166, 178, 176, 180] }, fixed: ['foot', 0, 0], works: ['torso'] },
  'back-extension': { from: { at: [152, 150, 20, 236, 236] }, to: { at: [58, 60, 290, 236, 236] }, fixed: ['hip', 4, 66], holds: 'none', props: [[-20, 60, 32, 8], [-8, 52, 8, 52]], works: ['torso'] },
} satisfies Record<string, Move>;

export type MoveName = keyof typeof MOVES;
export const MOVE_NAMES = Object.keys(MOVES) as MoveName[];
export const isMove = (name: string | null | undefined): name is MoveName => !!name && name in MOVES;

/** What to draw, back to front. The tone decides the colour: that choice belongs to the app. */
export type Tone = 'prop' | 'back' | 'body' | 'works' | 'weight' | 'cable';
export type Shape =
  | { type: 'line'; x1: number; y1: number; x2: number; y2: number; width: number; tone: Tone }
  | { type: 'circle'; x: number; y: number; r: number; tone: Tone; hollow?: boolean }
  | { type: 'rect'; x: number; y: number; width: number; height: number; r: number; tone: Tone };
/** y grows upwards here, as in real life. When drawing: screen y = FIGURE_BOX.top - y */
export const FIGURE_BOX = { x: -104, top: 196, width: 208, height: 204 };

const LENGTH = { torso: 48, upperArm: 27, forearm: 25, thigh: 41, shin: 39, foot: 13, head: 19 };
const WIDTH = { torso: 21, upperArm: 9.5, forearm: 8, thigh: 14, shin: 10, foot: 6 };
type Point = [x: number, y: number];
const go = ([x, y]: Point, angle: number, length: number): Point => [x + Math.sin((angle * Math.PI) / 180) * length, y + Math.cos((angle * Math.PI) / 180) * length];
/** The short way round, so a limb never spins through the body. */
const turn = (a: number, b: number, t: number) => a + ((((b - a) % 360) + 540) % 360 - 180) * t;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Where the figure is in its repetition: up quickly, a short hold, down slowly, a short hold. */
export function phaseAt(move: MoveName, milliseconds: number): number {
  const spec: Move = MOVES[move];
  const t = ((milliseconds / 1000) % (spec.seconds ?? 2.8)) / (spec.seconds ?? 2.8);
  const ease = (x: number) => (1 - Math.cos(Math.PI * x)) / 2;
  if (t < 0.36) return ease(t / 0.36);
  if (t < 0.46) return 1;
  if (t < 0.92) return 1 - ease((t - 0.46) / 0.46);
  return 0;
}

const BAR_TOOLS = ['barbell', 'smith-machine', 'trap-bar', 'ez-bar'];
const NO_TOOL = ['body-only', 'pull-up-bar', 'dip-bars', 'box', 'suspension', 'foam-roll', 'cardio-machine', 'jump-rope'];
const PULLED = ['cable', 'bands'];

/** `phase` goes from 0 (start of the movement) to 1 (end). */
export function figureShapes(name: MoveName, equipment: string, phase: number): Shape[] {
  const move: Move = MOVES[name];
  const a = move.from.at.map((angle, i) => turn(angle, move.to.at[i], phase)) as Angles;
  const pair = (from: readonly number[] | undefined, to: readonly number[] | undefined, own: number[]) => (from && to ? from.map((angle, i) => turn(angle, to[i], phase)) : own);
  const [torso, upperArm, forearm, thigh, shin] = a;
  const leg2 = pair(move.from.leg, move.to.leg, [thigh, shin]);
  const arm2 = pair(move.from.arm, move.to.arm, [upperArm, forearm]);
  const foot = turn(move.from.foot ?? 92, move.to.foot ?? 92, phase);
  const front = move.view === 'front';
  const lift = name === 'shrug' ? phase * 5 : 0;

  // Build the body from the hip, then move it so the fixed joint is where it should be.
  const build = (hip: Point) => {
    const shoulder = go(hip, torso, LENGTH.torso + lift);
    const side = (dir: 1 | -1, arm: number[], leg: number[]) => {
      const s: Point = front ? [shoulder[0] + dir * 13, shoulder[1] - 3] : shoulder;
      const h: Point = front ? [hip[0] + dir * 8, hip[1]] : hip;
      const elbow = go(s, dir * arm[0], LENGTH.upperArm);
      const hand = go(elbow, dir * arm[1], LENGTH.forearm);
      const knee = go(h, dir * leg[0], front && name === 'russian-twist' ? 26 : LENGTH.thigh);
      const ankle = go(knee, dir * leg[1], front && name === 'russian-twist' ? 26 : LENGTH.shin);
      return { s, h, elbow, hand, knee, ankle, toe: go(ankle, front ? dir * 120 : foot, front ? 6 : LENGTH.foot) };
    };
    return { hip, shoulder, near: side(1, [upperArm, forearm], [thigh, shin]), far: side(-1, front || move.from.arm ? arm2 : [upperArm, forearm], leg2) };
  };
  const sideView = (b: ReturnType<typeof build>) => {
    if (front) return b;
    // In the side view both sides use the same direction: redo the far side without mirroring it.
    const elbow = go(b.shoulder, arm2[0], LENGTH.upperArm);
    const knee = go(b.hip, leg2[0], LENGTH.thigh);
    const ankle = go(knee, leg2[1], LENGTH.shin);
    return { ...b, far: { s: b.shoulder, h: b.hip, elbow, hand: go(elbow, arm2[1], LENGTH.forearm), knee, ankle, toe: go(ankle, foot, LENGTH.foot) } };
  };
  const [joint, x0, y0] = move.fixed;
  const target: Point = [mix(x0, move.fixedTo?.[0] ?? x0, phase), mix(y0, move.fixedTo?.[1] ?? y0, phase)];
  const draft = sideView(build([0, 0]));
  const spot: Point = { foot: front ? [0, draft.near.ankle[1] - 3] as Point : draft.near.ankle, hip: draft.hip, hand: draft.near.hand, shoulder: draft.shoulder, knee: draft.near.knee }[joint];
  const height = joint === 'foot' ? 3 : 0;
  const body = sideView(build([target[0] - spot[0], target[1] + height - spot[1]]));

  const shapes: Shape[] = [];
  const line = (from: Point, to: Point, width: number, tone: Tone) => shapes.push({ type: 'line', x1: from[0], y1: from[1], x2: to[0], y2: to[1], width, tone });
  const tone = (part: Part, back: boolean): Tone => (back && !front ? 'back' : move.works.includes(part) ? 'works' : 'body');
  const limbs = (s: typeof body.near, back: boolean, what: 'arm' | 'leg') => {
    if (what === 'leg') {
      line(s.ankle, s.toe, WIDTH.foot, back && !front ? 'back' : 'body');
      line(s.knee, s.ankle, WIDTH.shin, tone('shin', back));
      line(s.h, s.knee, WIDTH.thigh, tone('thigh', back));
    } else {
      line(s.s, s.elbow, WIDTH.upperArm, tone('upperArm', back));
      line(s.elbow, s.hand, WIDTH.forearm, tone('forearm', back));
    }
  };

  line([FIGURE_BOX.x + 10, -1], [FIGURE_BOX.x + FIGURE_BOX.width - 10, -1], 2, 'prop');
  for (const [x, y, width, h] of move.props ?? []) {
    shapes.push({ type: 'rect', x, y: y - Math.min(h, y), width, height: Math.min(h, y), r: 3, tone: 'prop' });
    if (h < 9 && y > 20 && y < 120 && width > 30) for (const leg of [x + 8, x + width - 8]) line([leg, y - h], [leg, 0], 3, 'prop');
  }

  // Weights
  const holds = move.holds ?? 'hand';
  const usesTool = holds !== 'none' && !NO_TOOL.includes(equipment);
  const places: Point[] = [];
  if (usesTool) {
    if (holds === 'back') places.push(BAR_TOOLS.includes(equipment) || equipment === 'machine' ? go(body.shoulder, torso + 250, 7) : body.near.hand);
    else if (holds === 'foot') places.push(body.near.ankle);
    else if (holds === 'hip') places.push([body.hip[0], body.hip[1] + 11]);
    else places.push(body.near.hand, ...(front || move.from.arm ? [body.far.hand] : []));
  }
  // A ball or a plate is held with both hands.
  if (places.length === 2 && ['medicine-ball', 'exercise-ball', 'plate', 'ab-wheel', 'strongman'].includes(equipment) && (name === 'russian-twist' || equipment !== 'plate')) places.splice(0, 2, [(places[0][0] + places[1][0]) / 2, (places[0][1] + places[1][1]) / 2]);
  if (usesTool && PULLED.includes(equipment)) {
    for (const [i, place] of places.entries()) {
      const anchor: Point = equipment === 'bands' ? [target[0] * (i ? -1 : 1), 0] : move.pulley ? [move.pulley[0] * (front && i ? -1 : 1), move.pulley[1]] : [front ? (i ? -60 : 60) : 66, name === 'row' ? 52 : 4];
      line(anchor, place, 1.8, 'cable');
      if (equipment === 'cable') shapes.push({ type: 'circle', x: anchor[0], y: anchor[1], r: 4.5, tone: 'prop' });
    }
  }
  const bar = BAR_TOOLS.includes(equipment) || equipment === 'machine';

  limbs(body.far, true, 'leg');
  if (!front) limbs(body.far, true, 'arm');
  limbs(body.near, false, 'leg');
  const chest = go(body.shoulder, torso + 180, 5);
  line([body.hip[0], body.hip[1]], chest, WIDTH.torso + (front ? 7 : 0), tone('torso', false));
  const head = go(body.shoulder, turn(move.from.head ?? torso, move.to.head ?? torso, phase) + (front ? 0 : torso > 40 && torso < 130 ? -14 : 4), LENGTH.head);
  line(body.shoulder, head, 8, 'body');
  shapes.push({ type: 'circle', x: head[0], y: head[1], r: 10.5, tone: 'body' });

  if (usesTool && bar && front && places.length === 2) {
    const [right, left] = places;
    const y = (right[1] + left[1]) / 2;
    line([Math.min(left[0], -20) - 26, y], [Math.max(right[0], 20) + 26, y], 3, 'weight');
    for (const dir of [-1, 1]) {
      const x = dir > 0 ? Math.max(right[0], 20) + 20 : Math.min(left[0], -20) - 20;
      line([x, y - 13], [x, y + 13], 6, 'weight');
      line([x + dir * 7, y - 9], [x + dir * 7, y + 9], 4, 'weight');
    }
  }
  if (front) limbs(body.far, true, 'arm');
  limbs(body.near, false, 'arm');
  if (usesTool && !PULLED.includes(equipment)) {
    for (const [x, y] of places) {
      if (bar) {
        if (!front) shapes.push({ type: 'circle', x, y, r: 15, tone: 'weight', hollow: true }, { type: 'circle', x, y, r: 4, tone: 'weight' });
      } else if (equipment === 'kettlebell') shapes.push({ type: 'circle', x, y: y - 9, r: 7.5, tone: 'weight' }, { type: 'circle', x, y: y - 2, r: 4.5, tone: 'weight', hollow: true });
      else if (['medicine-ball', 'exercise-ball', 'strongman'].includes(equipment)) shapes.push({ type: 'circle', x, y, r: equipment === 'exercise-ball' ? 17 : 10, tone: 'weight' });
      else if (equipment === 'plate' || equipment === 'ab-wheel') shapes.push({ type: 'circle', x, y, r: 11, tone: 'weight', hollow: true });
      else if (equipment === 'sled') shapes.push({ type: 'rect', x: x - 4, y: y - 8, width: 24, height: 12, r: 3, tone: 'weight' });
      else {
        // A dumbbell: two heads and a handle
        const [dx, dy] = front ? [7, 0] : [0, 0];
        line([x - dx, y - dy], [x + dx, y + dy], 4, 'weight');
        if (front) for (const d of [-8, 8]) line([x + d, y - 5], [x + d, y + 5], 5, 'weight');
        else shapes.push({ type: 'circle', x, y, r: 7.5, tone: 'weight' });
      }
    }
  }
  return shapes;
}
