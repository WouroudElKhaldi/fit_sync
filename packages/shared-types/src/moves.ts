import type { Move, Prop } from './movement';

/** The movements of the figure. What the numbers mean: see movement.ts */
const S = [180, 180] as const; // Standing legs
const SIT = [92, 180] as const; // Sitting legs
const flat = (x1 = -62, x2 = 30, top = 29): Prop => ({ slab: [x1, top, x2, top], wide: 11, legs: true });
const SEAT: Prop = { slab: [-12, 33, 18, 33], wide: 13, legs: true };
const CHAIR: Prop[] = [SEAT, { slab: [-13, 42, -17, 92], wide: 11 }];
/** A bench whose back goes up: hip at 0, 43 */
const INCLINE: Prop[] = [{ slab: [-2, 32, 22, 32], wide: 11, legs: true }, { slab: [-12, 34, -52, 76], wide: 11 }, { rod: [[-36, 58, 0], [-36, 0, 0]], width: 5 }];
const DECLINE: Prop[] = [{ rod: [[-46, 24, 0], [-46, 0, 0]], width: 5 }, { rod: [[20, 40, 0], [20, 0, 0]], width: 5 }, { slab: [-62, 16, 26, 45], wide: 11 }, { rod: [[48, 42, -16], [48, 42, 16]], width: 8 }];
const MAT: Prop = { slab: [-72, 1, 72, 1], thick: 2, wide: 24 };
const HANGBAR: Prop = { rod: [[0, 186, -62], [0, 186, 62]], width: 5 };
const LEG_MACHINE: Prop[] = [{ rod: [[10, 40, 0], [10, 0, 0]], width: 8 }, { rod: [[-18, 1, 0], [36, 1, 0]], width: 5 }, { slab: [-12, 42, 34, 42], wide: 14 }];
const ROW_BENCH: Prop = { slab: [-40, 31, 56, 31], wide: 9, z: -11, legs: true };

export const MOVES = {
  // ── Legs ──
  squat: { from: { at: [4, [215, 38], [12, 8], ...S] }, to: { at: [38, [230, 38], [10, 8], [98, 14], 205] }, fixed: ['foot', 0, 0], holds: 'back', works: ['thigh'] },
  'front-squat': { from: { at: [0, [104, 12], [308, -14], ...S] }, to: { at: [16, [96, 12], [308, -14], [100, 14], 206] }, fixed: ['foot', 0, 0], works: ['thigh'] },
  'air-squat': { from: { at: [2, 168, 160, ...S] }, to: { at: [34, 92, 90, [98, 14], 205] }, fixed: ['foot', 0, 0], holds: 'none', works: ['thigh'] },
  'goblet-squat': { from: { at: [2, [160, 14], [42, -26], ...S] }, to: { at: [24, [150, 14], [46, -26], [100, 22], [204, -6]] }, fixed: ['foot', 0, 0], holds: 'chest', works: ['thigh'] },
  'dumbbell-squat': { from: { at: [2, 180, 180, ...S] }, to: { at: [34, 180, 180, [98, 12], 205] }, fixed: ['foot', 0, 0], grip: 'forward', works: ['thigh'] },
  'hack-squat': { from: { at: [326, [140, 20], [30, 6], 152, 152] }, to: { at: [326, [140, 20], [30, 6], 84, 192] }, fixed: ['foot', 34, 10], holds: 'none', props: [{ rod: [[-84, 118, 22], [20, -2, 22]], width: 4 }, { rod: [[-84, 118, -22], [20, -2, -22]], width: 4 }, { slab: [-80, 112, -8, 20], wide: 13 }, { slab: [22, 4, 58, 14], wide: 20 }], works: ['thigh'] },
  deadlift: { from: { at: [66, 180, 180, 122, 196] }, to: { at: [0, 180, 180, ...S] }, fixed: ['foot', 0, 0], works: ['thigh', 'torso'] },
  'stiff-deadlift': { from: { at: [0, 180, 180, ...S] }, to: { at: [78, 182, 182, 170, 188] }, fixed: ['foot', 0, 0], works: ['thigh', 'torso'] },
  'good-morning': { from: { at: [4, [215, 38], [12, 8], ...S] }, to: { at: [78, [285, 38], [84, 8], 168, 188] }, fixed: ['foot', 0, 0], holds: 'back', works: ['thigh', 'torso'] },
  swing: { from: { at: [62, [205, -8], [212, -10], [150, 14], 196] }, to: { at: [-4, [92, -10], [90, -10], [180, 10], 180] }, fixed: ['foot', 0, 0], holds: 'chest', works: ['thigh', 'torso'], seconds: 1.8 },
  clean: { from: { at: [66, 180, 180, 120, 198] }, to: { at: [4, [104, 12], [308, -12], 168, 190] }, fixed: ['foot', 0, 0], works: ['thigh', 'torso'], seconds: 2.4 },
  'clean-press': { from: { at: [62, 180, 180, 122, 198] }, to: { at: [0, [6, 12], [2, 4], ...S] }, fixed: ['foot', 0, 0], works: ['thigh', 'upperArm'], seconds: 3 },
  lunge: { from: { at: [0, 180, 180, 176, 180], leg: [184, 180] }, to: { at: [4, 180, 180, 95, 180], leg: [190, 262] }, fixed: ['foot', 18, 0], grip: 'forward', works: ['thigh'] },
  'split-squat': { from: { at: [6, 180, 180, 160, 184], leg: [208, 250] }, to: { at: [16, 180, 180, 98, 190], leg: [186, 300] }, fixed: ['foot', 26, 0], grip: 'forward', props: [{ slab: [-70, 30, -40, 30], wide: 18, legs: true }], works: ['thigh'] },
  'step-up': { from: { at: [14, 180, 180, 100, 186], leg: [184, 184] }, to: { at: [0, 180, 180, ...S], leg: [170, 190] }, fixed: ['foot', 14, 30], grip: 'forward', props: [{ slab: [-8, 15, 44, 15], thick: 29, wide: 24 }], works: ['thigh'] },
  'leg-press': { from: { at: [306, [150, 20], 140, [42, 10], 112] }, to: { at: [306, [150, 20], 140, [60, 8], 62] }, fixed: ['hip', -24, 26], holds: 'foot', props: [{ rod: [[-4, 4, 22], [72, 98, 22]], width: 4 }, { rod: [[-4, 4, -22], [72, 98, -22]], width: 4 }, { slab: [-32, 14, -78, 48], wide: 14 }, { slab: [-32, 12, -6, 12], wide: 14 }], works: ['thigh'] },
  'leg-extension': { from: { at: [352, [172, 12], 160, 90, 184] }, to: { at: [352, [172, 12], 160, 90, 98] }, fixed: ['hip', 0, 54], holds: 'roller', props: [...LEG_MACHINE, { slab: [-13, 50, -21, 102], wide: 12 }], works: ['thigh'] },
  'leg-curl': { from: { at: [90, [150, 20], [80, 0], 270, 270] }, to: { at: [90, [150, 20], [80, 0], 270, 6] }, fixed: ['hip', 0, 47], holds: 'roller', props: [flat(-34, 62, 33)], works: ['thigh'] },
  'seated-leg-curl': { from: { at: [346, [160, 12], 120, 90, 98] }, to: { at: [346, [160, 12], 120, 90, 196] }, fixed: ['hip', 0, 54], holds: 'roller', props: [...LEG_MACHINE, { slab: [-14, 50, -27, 102], wide: 12 }], works: ['thigh'] },
  'calf-raise': { from: { at: [0, 180, 180, ...S], foot: 100 }, to: { at: [0, 180, 180, ...S], foot: 135 }, fixed: ['foot', 0, 8], fixedTo: [2, 17], grip: 'forward', props: [{ slab: [6, 3.5, 32, 3.5], thick: 7, wide: 26 }], works: ['shin'], seconds: 2 },
  'seated-calf-raise': { from: { at: [0, [166, 12], 116, 92, 182], foot: 96 }, to: { at: [0, [166, 12], 116, 82, 182], foot: 130 }, fixed: ['hip', 0, 50], holds: 'knee', props: [{ slab: [-14, 38, 16, 38], wide: 13, legs: true }, { slab: [44, 3, 62, 3], thick: 6, wide: 22 }], works: ['shin'], seconds: 2 },
  'hip-thrust': { from: { at: [300, [130, 24], 70, 58, 182] }, to: { at: [271, [112, 24], 70, 89, 180] }, fixed: ['foot', 34, 0], holds: 'hip', props: [{ slab: [-66, 27, -42, 27], wide: 34, thick: 9, legs: true }], works: ['thigh'] },
  'glute-bridge': { from: { at: [270, [94, 12], 90, 46, 155] }, to: { at: [248, [94, 12], 90, 72, 165] }, fixed: ['shoulder', -42, 11], holds: 'hip', props: [MAT], works: ['thigh'] },
  'glute-kickback': { from: { at: [84, 178, 180, 180, 270], leg: [180, 270] }, to: { at: [84, 178, 180, 286, 340], leg: [180, 270] }, fixed: ['hand', 42, 4], holds: 'none', props: [MAT], works: ['thigh'] },
  'leg-swing': { from: { at: [2, [190, 30], [130, 0], 180, 180], leg: [180, 180] }, to: { at: [12, [190, 30], [130, 0], 222, 222], leg: [180, 180] }, fixed: ['hip', 0, 83], holds: 'roller', works: ['thigh'] },
  'side-leg-raise': { from: { at: [0, [190, 30], [130, 0], [180, 2], [180, 2]], leg: [180, 180] }, to: { at: [0, [190, 30], [130, 0], [180, 42], [180, 42]], leg: [180, 180] }, fixed: ['hip', 0, 83], holds: 'none', works: ['thigh'], look: 'front' },
  jump: { from: { at: [40, 235, 215, 112, 204] }, to: { at: [0, 62, 40, ...S], foot: 160 }, fixed: ['foot', 0, 0], fixedTo: [0, 24], holds: 'none', works: ['thigh', 'shin'], seconds: 1.5 },
  'jump-rope': { from: { at: [2, [186, 16], [128, 34], 172, 190], foot: 110 }, to: { at: [0, [186, 16], [128, 34], ...S], foot: 150 }, fixed: ['foot', 0, 4], fixedTo: [0, 14], holds: 'none', works: ['shin'], seconds: 0.7 },
  'box-jump': { from: { at: [42, 235, 215, 112, 204] }, to: { at: [26, 110, 90, 125, 200] }, fixed: ['foot', -34, 0], fixedTo: [26, 38], holds: 'none', props: [{ slab: [6, 19, 52, 19], thick: 38, wide: 24 }], works: ['thigh', 'shin'], seconds: 1.9 },
  run: { from: { at: [10, 140, 60, 130, 200], leg: [205, 262], arm: [225, 130] }, to: { at: [10, 225, 130, 205, 262], leg: [130, 200], arm: [140, 60] }, fixed: ['hip', 0, 80], holds: 'none', works: ['thigh', 'shin'], seconds: 0.9 },
  treadmill: { from: { at: [8, 140, 60, 134, 200], leg: [205, 256], arm: [225, 130] }, to: { at: [8, 225, 130, 205, 256], leg: [134, 200], arm: [140, 60] }, fixed: ['hip', -8, 90], holds: 'none', props: [{ slab: [-62, 5, 48, 5], thick: 9, wide: 22 }, { rod: [[46, 6, 21], [56, 100, 21]], width: 5, front: true }, { rod: [[46, 6, -21], [56, 100, -21]], width: 5, front: true }, { slab: [50, 98, 60, 112], wide: 22, thick: 5, front: true }], works: ['thigh', 'shin'], seconds: 0.9 },
  bike: { from: { at: [42, 100, 96, 100, 198], leg: [142, 196] }, to: { at: [42, 100, 96, 142, 196], leg: [100, 198] }, fixed: ['hip', -20, 88], holds: 'none', props: [{ rod: [[-22, 1, 0], [2, 18, 0]], width: 5 }, { rod: [[-18, 74, 0], [2, 18, 0]], width: 6 }, { rod: [[2, 18, 0], [42, 20, 0]], width: 6 }, { rod: [[42, 2, 0], [34, 106, 0]], width: 6 }, { rod: [[34, 106, -18], [34, 106, 18]], width: 5, front: true }, { rod: [[42, 1, -20], [42, 1, 20]], width: 5 }, { rod: [[-22, 1, -20], [-22, 1, 20]], width: 5 }, { slab: [-32, 76, -8, 76], wide: 8 }], works: ['thigh'], seconds: 1.1 },
  'rowing-machine': { from: { at: [24, 98, 92, 46, 152] }, to: { at: [336, [232, 14], 88, 88, 100] }, fixed: ['foot', 42, 16], holds: 'none', props: [{ slab: [-86, 12, 70, 18], wide: 4, thick: 6 }, { slab: [62, 22, 82, 22], thick: 40, wide: 9 }, { slab: [44, 8, 56, 28], wide: 14, thick: 4 }], works: ['torso', 'thigh'], seconds: 2.2 },
  carry: { from: { at: [2, 180, 180, 158, 184], leg: [204, 214] }, to: { at: [2, 180, 180, 204, 214], leg: [158, 184] }, fixed: ['hip', 0, 80], grip: 'forward', works: ['forearm', 'torso'], seconds: 1.5 },
  'sled-push': { from: { at: [58, 78, 76, 130, 222], leg: [222, 238] }, to: { at: [58, 78, 76, 222, 238], leg: [130, 222] }, fixed: ['hip', -32, 64], holds: 'none', props: [{ slab: [30, 6, 84, 6], thick: 8, wide: 22 }, { slab: [50, 22, 70, 22], thick: 24, wide: 14 }, { rod: [[62, 8, 16], [62, 112, 16]], width: 5 }, { rod: [[62, 8, -16], [62, 112, -16]], width: 5 }], works: ['thigh', 'shin'], seconds: 1.2 },

  // ── Chest ──
  'bench-press': { from: { at: [270, [128, 56], [2, 4], [95, 12], 180] }, to: { at: [270, [4, 14], [0, 4], [95, 12], 180] }, fixed: ['hip', 14, 43], props: [flat()], works: ['upperArm', 'torso'] },
  'incline-press': { from: { at: [316, [150, 54], [6, 4], [95, 12], 180] }, to: { at: [316, [12, 14], [4, 4], [95, 12], 180] }, fixed: ['hip', 0, 43], props: INCLINE, works: ['upperArm', 'torso'] },
  'decline-press': { from: { at: [252, [116, 56], [2, 4], [62, 8], 170] }, to: { at: [252, [2, 14], [0, 4], [62, 8], 170] }, fixed: ['hip', 10, 54], props: DECLINE, works: ['upperArm', 'torso'] },
  'floor-press': { from: { at: [270, [92, 50], [2, 4], [48, 10], 148] }, to: { at: [270, [4, 14], [0, 4], [48, 10], 148] }, fixed: ['hip', 14, 11], props: [MAT], works: ['upperArm', 'torso'] },
  'chest-press': { from: { at: [354, [216, 48], [84, 0], ...SIT] }, to: { at: [354, [92, 18], [90, 2], ...SIT] }, fixed: ['hip', 0, 45], pulley: [-34, 150], props: CHAIR, works: ['upperArm', 'torso'] },
  'push-up': { from: { at: [72, 178, 180, 252, 252], foot: 190 }, to: { at: [88, [256, 46], [172, 4], 268, 268], foot: 190 }, fixed: ['hand', 40, 3], holds: 'none', works: ['upperArm', 'torso'] },
  'incline-push-up': { from: { at: [52, 152, 152, 232, 232], foot: 170 }, to: { at: [60, [240, 46], [150, 4], 240, 240], foot: 170 }, fixed: ['hand', 52, 40], holds: 'none', props: [{ slab: [44, 30, 70, 30], wide: 30, legs: true }], works: ['upperArm', 'torso'] },
  'decline-push-up': { from: { at: [87, 180, 180, 267, 267], foot: 190 }, to: { at: [97, [256, 46], [172, 4], 277, 277], foot: 190 }, fixed: ['hand', 44, 3], holds: 'none', props: [{ slab: [-96, 34, -66, 34], wide: 26, legs: true }], works: ['upperArm', 'torso'] },
  dip: { from: { at: [10, 180, 180, 168, 250] }, to: { at: [26, [252, 14], [168, 0], 176, 250] }, fixed: ['hand', 6, 66], holds: 'none', props: [20, -20].flatMap((z): Prop[] => [{ rod: [[-30, 62, z], [36, 62, z]], width: 5 }, { rod: [[-30, 62, z], [-30, 0, z]], width: 4 }, { rod: [[36, 62, z], [36, 0, z]], width: 4 }]), works: ['upperArm', 'torso'] },
  'bench-dip': { from: { at: [0, 190, 184, 96, 104], foot: 30 }, to: { at: [4, [262, 8], [180, 0], 66, 118], foot: 30 }, fixed: ['hand', -18, 38], holds: 'none', props: [{ slab: [-42, 29, -14, 29], wide: 32, legs: true }], works: ['upperArm'] },
  fly: { from: { at: [270, [60, 76], [10, 58], [95, 12], 180] }, to: { at: [270, [6, 16], [0, -18], [95, 12], 180] }, fixed: ['hip', 14, 43], grip: 'forward', props: [flat()], works: ['torso', 'upperArm'] },
  'incline-fly': { from: { at: [316, [80, 76], [14, 58], [95, 12], 180] }, to: { at: [316, [16, 16], [8, -18], [95, 12], 180] }, fixed: ['hip', 0, 43], grip: 'forward', props: INCLINE, works: ['torso', 'upperArm'] },
  'cable-crossover': { from: { at: [12, { f: 84, t: -8 }, { f: 70, t: 22 }, 168, 190], leg: [192, 196] }, to: { at: [18, { f: 152, t: 46 }, { f: 222, t: 40 }, 168, 190], leg: [192, 196] }, fixed: ['foot', 10, 0], pulley: [-6, 158, 82], works: ['torso', 'upperArm'], look: 'front' },
  'pec-deck': { from: { at: [0, { f: 90, t: 0 }, { f: 40, t: 66 }, ...SIT] }, to: { at: [0, { f: 88, t: 76 }, { f: -20, t: 70 }, ...SIT] }, fixed: ['hip', 0, 45], pulley: [-34, 150], props: CHAIR, works: ['torso', 'upperArm'] },
  pullover: { from: { at: [270, [290, 8], [284, -10], [95, 12], 180] }, to: { at: [270, [2, 8], [4, -10], [95, 12], 180] }, fixed: ['hip', 14, 43], holds: 'chest', props: [flat()], works: ['upperArm', 'torso'] },

  // ── Back ──
  row: { from: { at: [62, 180, 180, 158, 192] }, to: { at: [62, [262, 18], [178, 0], 158, 192] }, fixed: ['foot', 0, 0], grip: 'forward', pulley: [74, 52], works: ['torso', 'upperArm'] },
  'one-arm-row': { from: { at: [82, 180, 180, [172, 14], [186, 4]], leg: [178, 268], arm: [174, 182] }, to: { at: [80, [276, 10], [180, 0], [172, 14], [186, 4]], leg: [178, 268], arm: [174, 182] }, fixed: ['foot', -6, 0], holds: 'one', grip: 'forward', pulley: [84, 30], props: [ROW_BENCH], works: ['torso', 'upperArm'] },
  'incline-row': { from: { at: [52, 180, 180, 206, 232], foot: 130 }, to: { at: [52, [266, 24], [182, 0], 206, 232], foot: 130 }, fixed: ['hip', -12, 62], grip: 'forward', props: [{ rod: [[20, 62, 0], [20, 0, 0]], width: 6 }, { rod: [[-14, 1, 0], [46, 1, 0]], width: 5 }, { slab: [-2, 45, 44, 81], wide: 8 }], works: ['torso', 'upperArm'] },
  'incline-rear-fly': { from: { at: [66, [180, 4], [178, -6], 214, 238], foot: 130 }, to: { at: [66, { f: 84, t: 6 }, { f: 90, t: 0 }, 214, 238], foot: 130 }, fixed: ['hip', -16, 58], grip: 'forward', props: [{ rod: [[18, 50, 0], [18, 0, 0]], width: 6 }, { rod: [[-14, 1, 0], [46, 1, 0]], width: 5 }, { slab: [-8, 45, 42, 66], wide: 8 }], works: ['upperArm', 'torso'] },
  'seated-row': { from: { at: [16, 96, 92, 76, 116], foot: 20 }, to: { at: [354, [232, 14], [92, 0], 76, 116], foot: 20 }, fixed: ['hip', -24, 38], pulley: [84, 64], props: [{ slab: [-46, 25, 12, 25], wide: 11, legs: true }, { slab: [58, 10, 66, 40], wide: 18, thick: 4 }], works: ['torso', 'upperArm'] },
  'high-row': { from: { at: [354, 56, 56, ...SIT] }, to: { at: [350, [222, 24], [52, 0], ...SIT] }, fixed: ['hip', -10, 45], pulley: [74, 168], props: [{ slab: [-22, 33, 10, 33], wide: 13, legs: true }, { rod: [[12, 60, 0], [12, 0, 0]], width: 6 }, { slab: [12, 56, 12, 88], wide: 10, front: true }], works: ['torso', 'upperArm'] },
  'inverted-row': { from: { at: [290, 2, 2, 110, 110], foot: 30 }, to: { at: [304, [116, 34], [2, 0], 124, 124], foot: 40 }, fixed: ['hand', -26, 96], holds: 'none', props: [{ rod: [[-26, 98, -60], [-26, 98, 60]], width: 5 }, { rod: [[-26, 100, 58], [-26, 0, 58]], width: 5 }, { rod: [[-26, 100, -58], [-26, 0, -58]], width: 5 }], works: ['torso', 'upperArm'] },
  'pull-up': { from: { at: [0, { f: 26 }, { f: 4 }, 186, 262] }, to: { at: [4, { f: 134, t: 6 }, { f: -4, t: 8 }, 190, 266] }, fixed: ['hand', 0, 158], holds: 'none', props: [{ rod: [[0, 162, -62], [0, 162, 62]], width: 5 }], works: ['torso', 'upperArm'], look: 'front' },
  pulldown: { from: { at: [352, { f: 26, t: 16 }, { f: 10, t: 10 }, ...SIT] }, to: { at: [346, { f: 146, t: 14 }, { f: 2, t: 14 }, ...SIT] }, fixed: ['hip', -14, 45], pulley: [12, 178], props: [{ slab: [-26, 33, 8, 33], wide: 13, legs: true }, { rod: [[26, 58, 0], [26, 0, 0]], width: 6 }, { slab: [10, 60, 26, 60], wide: 18, thick: 8, front: true }], works: ['torso', 'upperArm'] },
  'straight-arm-pulldown': { from: { at: [18, 62, 58, 172, 186] }, to: { at: [14, 172, 170, 172, 186] }, fixed: ['foot', -20, 0], pulley: [58, 172], works: ['torso', 'upperArm'] },
  'rear-fly': { from: { at: [72, [180, 4], [176, -14], 156, 194] }, to: { at: [72, { f: 82, t: 6 }, { f: 88, t: 0 }, 156, 194] }, fixed: ['foot', 0, 0], grip: 'forward', pulley: [44, 20, -44], works: ['upperArm', 'torso'] },
  'reverse-pec-deck': { from: { at: [4, [92, 6], [90, -6], ...SIT] }, to: { at: [4, { f: 88, t: -8 }, { f: 86, t: 0 }, ...SIT] }, fixed: ['hip', -6, 45], pulley: [34, 150], props: [{ slab: [-18, 33, 14, 33], wide: 13, legs: true }, { slab: [14, 48, 14, 92], wide: 9, front: true }], works: ['upperArm', 'torso'] },
  'face-pull': { from: { at: [0, [92, 6], [90, -8], ...S] }, to: { at: [356, { f: 84, t: 8 }, { f: 14, t: 36 }, ...S] }, fixed: ['foot', -26, 0], pulley: [66, 136], works: ['upperArm', 'torso'] },
  shrug: { from: { at: [0, 180, 180, ...S] }, to: { at: [0, 180, 180, ...S] }, fixed: ['foot', 0, 0], grip: 'forward', works: ['torso'], seconds: 1.8 },
  'back-extension': { from: { at: [150, [150, 24], [350, -20], 236, 236] }, to: { at: [58, [60, 30], [290, -20], 236, 236] }, fixed: ['hip', 4, 68], holds: 'none', props: [{ rod: [[-4, 54, 0], [-4, 0, 0]], width: 7 }, { rod: [[-70, 3, 0], [20, 3, 0]], width: 6 }, { rod: [[-62, 18, 0], [-62, 3, 0]], width: 5 }, { rod: [[-62, 18, -14], [-62, 18, 14]], width: 8 }, { slab: [-12, 44, 8, 56], wide: 14 }], works: ['torso'] },
  superman: { from: { at: [90, 84, 84, 270, 270] }, to: { at: [76, 70, 68, 284, 288] }, fixed: ['hip', 0, 11], holds: 'none', props: [MAT], works: ['torso'] },

  // ── Shoulders ──
  'overhead-press': { from: { at: [0, { f: 146, t: 16 }, { f: 4, t: 6 }, ...S] }, to: { at: [0, { f: 14 }, { f: -2 }, ...S] }, fixed: ['foot', 0, 0], works: ['upperArm'] },
  'seated-press': { from: { at: [356, { f: 142, t: 12 }, { f: 4, t: 4 }, ...SIT] }, to: { at: [356, { f: 14 }, { f: -4 }, ...SIT] }, fixed: ['hip', 0, 45], pulley: [-34, 80], props: CHAIR, works: ['upperArm'] },
  'upright-row': { from: { at: [0, { f: 170, t: 8 }, { f: 196, t: 10 }, ...S] }, to: { at: [0, { f: 72, t: 14 }, { f: 226, t: 14 }, ...S] }, fixed: ['foot', 0, 0], pulley: [50, 4], works: ['upperArm'], look: 'front' },
  'lateral-raise': { from: { at: [2, { f: 172 }, { f: 176, t: 4 }, ...S] }, to: { at: [2, { f: 92, t: 6 }, { f: 88, t: 8 }, ...S] }, fixed: ['foot', 0, 0], grip: 'forward', pulley: [0, 4, -60], works: ['upperArm'], look: 'front' },
  'seated-lateral-raise': { from: { at: [0, { f: 168 }, { f: 174, t: 4 }, ...SIT] }, to: { at: [0, { f: 92, t: 6 }, { f: 88, t: 8 }, ...SIT] }, fixed: ['hip', 0, 45], grip: 'forward', pulley: [-34, 80], props: CHAIR, works: ['upperArm'], look: 'front' },
  'front-raise': { from: { at: [0, 176, 174, ...S] }, to: { at: [0, 90, 86, ...S] }, fixed: ['foot', 0, 0], pulley: [-40, 4], works: ['upperArm'] },

  // ── Arms ──
  curl: { from: { at: [0, 184, 168, ...S] }, to: { at: [0, 176, 24, ...S] }, fixed: ['foot', 0, 0], pulley: [54, 4], works: ['upperArm'] },
  'hammer-curl': { from: { at: [0, 184, 168, ...S] }, to: { at: [0, 176, 24, ...S] }, fixed: ['foot', 0, 0], grip: 'forward', pulley: [54, 4], works: ['upperArm', 'forearm'] },
  'seated-curl': { from: { at: [0, 184, 172, ...SIT] }, to: { at: [0, 176, 24, ...SIT] }, fixed: ['hip', 0, 45], props: CHAIR, works: ['upperArm'] },
  'incline-curl': { from: { at: [320, 184, 176, [95, 12], 180] }, to: { at: [320, 180, 34, [95, 12], 180] }, fixed: ['hip', 0, 43], props: INCLINE, works: ['upperArm'] },
  'concentration-curl': { from: { at: [42, [172, 4], [176, 0], [92, 30], [180, 4]], arm: [[172, 24], [110, -20]] }, to: { at: [42, [172, 4], [42, -10], [92, 30], [180, 4]], arm: [[172, 24], [110, -20]] }, fixed: ['hip', -10, 45], holds: 'one', props: [{ slab: [-34, 33, 8, 33], wide: 12, legs: true }], works: ['upperArm'] },
  'preacher-curl': { from: { at: [14, [132, 4], 130, [92, 10], 180] }, to: { at: [14, [132, 4], 14, [92, 10], 180] }, fixed: ['hip', -24, 47], props: [{ slab: [-40, 35, -10, 35], wide: 12, legs: true }, { rod: [[16, 60, 0], [16, 0, 0]], width: 6 }, { slab: [0, 78, 28, 52], wide: 20, thick: 6 }], works: ['upperArm'] },
  'wrist-curl': { from: { at: [38, [158, 6], 112, [92, 8], 180] }, to: { at: [38, [158, 6], 84, [92, 8], 180] }, fixed: ['hip', -24, 45], props: [{ slab: [-42, 33, -6, 33], wide: 12, legs: true }], works: ['forearm'], seconds: 1.8 },
  pushdown: { from: { at: [8, 172, 40, ...S] }, to: { at: [8, 178, 166, ...S] }, fixed: ['foot', -10, 0], pulley: [34, 172], works: ['upperArm'] },
  kickback: { from: { at: [66, 252, 160, 160, 192] }, to: { at: [66, 252, 254, 160, 192] }, fixed: ['foot', 0, 0], grip: 'forward', works: ['upperArm'] },
  'one-arm-kickback': { from: { at: [80, 264, 178, [172, 14], [186, 4]], leg: [178, 268], arm: [174, 182] }, to: { at: [80, 264, 262, [172, 14], [186, 4]], leg: [178, 268], arm: [174, 182] }, fixed: ['foot', -6, 0], holds: 'one', grip: 'forward', props: [ROW_BENCH], works: ['upperArm'] },
  'overhead-extension': { from: { at: [0, [4, 10], [232, -22], ...S] }, to: { at: [0, [6, 10], [2, -14], ...S] }, fixed: ['foot', 0, 0], holds: 'chest', pulley: [-50, 4], works: ['upperArm'] },
  'seated-extension': { from: { at: [356, [4, 10], [232, -22], ...SIT] }, to: { at: [356, [6, 10], [2, -14], ...SIT] }, fixed: ['hip', 0, 45], holds: 'chest', pulley: [-60, 4], props: [SEAT, { slab: [-13, 42, -16, 72], wide: 11 }], works: ['upperArm'] },
  skullcrusher: { from: { at: [270, [350, 6], [262, 0], [95, 12], 180] }, to: { at: [270, [2, 6], 0, [95, 12], 180] }, fixed: ['hip', 14, 43], pulley: [-78, 30], props: [flat()], works: ['upperArm'] },

  // ── Core ──
  crunch: { from: { at: [272, [318, 40], [100, -30], 48, 148] }, to: { at: [312, [350, 40], [140, -30], 48, 148] }, fixed: ['hip', 4, 11], holds: 'none', props: [MAT], works: ['torso'] },
  'ball-crunch': { from: { at: [262, [308, 40], [92, -30], 92, 180] }, to: { at: [302, [344, 40], [130, -30], 92, 180] }, fixed: ['hip', 4, 48], holds: 'none', props: [{ ball: [-14, 21, 21] }], works: ['torso'] },
  'decline-crunch': { from: { at: [252, [298, 40], [80, -30], [62, 8], 170] }, to: { at: [318, [4, 40], [140, -30], [62, 8], 170] }, fixed: ['hip', 10, 54], holds: 'none', props: DECLINE, works: ['torso'] },
  'cable-crunch': { from: { at: [12, [80, 20], [324, -20], 186, 270] }, to: { at: [92, [160, 20], [44, -20], 196, 270] }, fixed: ['knee', -10, 6], pulley: [56, 172], props: [MAT], works: ['torso'] },
  'bicycle-crunch': { from: { at: [300, [346, 46], [120, -40], 20, 120], leg: [72, 76], twist: 24 }, to: { at: [300, [346, 46], [120, -40], 72, 76], leg: [20, 120], twist: -24 }, fixed: ['hip', 0, 11], holds: 'none', props: [MAT], works: ['torso', 'thigh'], seconds: 1.8 },
  'leg-raise': { from: { at: [270, 92, 92, 88, 90] }, to: { at: [270, 92, 92, 8, 4] }, fixed: ['hip', 0, 11], holds: 'none', props: [MAT], works: ['torso', 'thigh'] },
  'hanging-leg-raise': { from: { at: [0, [2, 10], 0, 180, 182] }, to: { at: [352, [4, 10], 0, 84, 92] }, fixed: ['hand', 0, 182], holds: 'none', props: [HANGBAR], works: ['torso', 'thigh'] },
  plank: { from: { at: [80, 178, 92, 260, 262], foot: 190 }, to: { at: [79, 178, 92, 261, 262], foot: 190 }, fixed: ['foot', -62, 4], holds: 'none', props: [MAT], works: ['torso'], seconds: 3 },
  'side-plank': { from: { at: [{ f: 68 }, 180, 92, { f: -102 }, { f: -102 }], arm: [{ f: 0 }, { f: 0 }], leg: [{ f: 104 }, { f: 104 }] }, to: { at: [{ f: 77 }, 180, 92, { f: -106 }, { f: -106 }], arm: [{ f: 0 }, { f: 0 }], leg: [{ f: 110 }, { f: 110 }] }, fixed: ['hand', 0, 5], holds: 'none', works: ['torso'], seconds: 3, look: 'front' },
  'mountain-climber': { from: { at: [70, 178, 180, 252, 252], leg: [104, 250], foot: 190 }, to: { at: [70, 178, 180, 104, 250], leg: [252, 252], foot: 190 }, fixed: ['hand', 42, 3], holds: 'none', works: ['torso', 'thigh'], seconds: 1.1 },
  'bird-dog': { from: { at: [86, 178, 180, 182, 270], leg: [182, 270], arm: [178, 180] }, to: { at: [86, 178, 180, 270, 272], leg: [182, 270], arm: [86, 86] }, fixed: ['hand', 42, 4], holds: 'none', props: [MAT], works: ['torso', 'thigh'] },
  rollout: { from: { at: [66, [176, 4], [172, -10], 186, 270] }, to: { at: [98, [108, 4], [112, -10], 222, 270] }, fixed: ['knee', -24, 6], holds: 'chest', props: [MAT], works: ['torso'] },
  'russian-twist': { from: { at: [322, [130, 4], [86, -24], 62, 122], twist: 44 }, to: { at: [322, [130, 4], [86, -24], 62, 122], twist: -44 }, fixed: ['hip', 0, 12], holds: 'chest', props: [MAT], works: ['torso'], seconds: 1.8 },
  'wood-chop': { from: { at: [4, [58, -6], [50, -18], [180, 12], 180], twist: -48 }, to: { at: [18, [150, -6], [146, -18], [168, 12], 190], twist: 48 }, fixed: ['foot', 0, 0], holds: 'chest', pulley: [24, 160, 62], works: ['torso'], seconds: 2.2, look: 'front' },
  'side-bend': { from: { at: [{ f: 0 }, 180, 180, ...S], arm: [180, 180] }, to: { at: [{ f: 26 }, { f: 172 }, { f: 178 }, ...S], arm: [{ f: 200 }, { f: 186 }] }, fixed: ['foot', 0, 0], holds: 'one', grip: 'forward', works: ['torso'], look: 'front' },
} satisfies Record<string, Move>;

export type MoveName = keyof typeof MOVES;
