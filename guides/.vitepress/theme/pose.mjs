// A person seen from the side, as the landmarks the library gives, and a rep counter that runs the library's own rules
// on them. Lengths are in the figure's own units, with the ankle at 0, 0.

const rad = (degrees) => (degrees * Math.PI) / 180;
const mix = (from, to, t) => from + (to - from) * t;
const along = ([x, y], length, degrees) => [
  x + length * Math.sin(rad(degrees)),
  y - length * Math.cos(rad(degrees)),
];

/** The joints with the squat `t` of the way down, from 0 (standing) to 1 (at the bottom). */
export function squat(t) {
  const ankle = [0, 0];
  const knee = along(ankle, 47, mix(3, 31, t));
  const hip = along(knee, 47, mix(-5, -84, t));
  const lean = mix(3, 36, t);
  const shoulder = along(hip, 54, lean);
  const elbow = along(shoulder, 28, mix(172, 100, t));
  const wrist = along(elbow, 26, mix(158, 88, t));
  const head = along(shoulder, 23, lean * 0.45);
  const [hx, hy] = head;
  return {
    ankle,
    knee,
    hip,
    shoulder,
    elbow,
    wrist,
    heel: [-7, 6],
    toe: [18, 7],
    ear: [hx - 3, hy],
    eye: [hx + 7, hy - 5],
    nose: [hx + 13, hy + 1],
    mouth: [hx + 9, hy + 8],
  };
}

export const BONES = [
  ['shoulder', 'hip'],
  ['hip', 'knee'],
  ['knee', 'ankle'],
  ['ankle', 'heel'],
  ['heel', 'toe'],
  ['ankle', 'toe'],
  ['shoulder', 'elbow'],
  ['elbow', 'wrist'],
  ['ear', 'eye'],
  ['eye', 'nose'],
];

/** The figure at `t` as an image for a stylesheet, where PoseFigure.vue cannot go. */
export function drawing(t) {
  const joints = squat(t);
  const line = ([a, b]) => `M${joints[a]}L${joints[b]}`;
  const dots = Object.values(joints).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6"/>`);
  const svg = [
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-54 -150 146 162" width="146" height="162">',
    '<g fill="none" stroke="#00e5ff" stroke-width="3.4" stroke-linecap="round">',
    `<path d="${BONES.slice(0, 8).map(line).join('')}" transform="translate(8 -4)" opacity=".32"/>`,
    `<path d="${BONES.map(line).join('')}"/></g><g fill="#00e5ff">${dots.join('')}</g></svg>`,
  ];
  return `data:image/svg+xml,${encodeURIComponent(svg.join(''))}`;
}

/** Standing, with the arm where the two angles put it. 180 points down, 0 points up. */
function standing(upperArm, forearm) {
  const joints = squat(0);
  const elbow = along(joints.shoulder, 28, upperArm);
  return { ...joints, elbow, wrist: along(elbow, 26, forearm) };
}

const curl = (t) => standing(mix(176, 168, t), mix(166, 26, t));
const raise = (t) => standing(mix(172, 14, t), mix(158, 4, t));

function angleAt(a, b, c) {
  const one = Math.atan2(a[1] - b[1], a[0] - b[0]);
  const other = Math.atan2(c[1] - b[1], c[0] - b[0]);
  const between = Math.abs(((one - other) * 180) / Math.PI);
  return between > 180 ? 360 - between : between;
}

/** The movements of the home page's demo. Each one is counted by the rule it shows. */
export const MOVES = [
  {
    id: 'squat',
    label: 'Squats',
    pose: squat,
    joint: 'knee',
    angle: ({ hip, knee, ankle }) => angleAt(hip, knee, ankle),
    enters: (joints, angle) => angle < 90,
    exits: (joints, angle) => angle > 160,
    enter: "{ angle: 'leftKnee', below: 90 }",
    exit: "{ angle: 'leftKnee', above: 160 }",
  },
  {
    id: 'curl',
    label: 'Curls',
    pose: curl,
    joint: 'elbow',
    angle: ({ shoulder, elbow, wrist }) => angleAt(shoulder, elbow, wrist),
    enters: (joints, angle) => angle < 60,
    exits: (joints, angle) => angle > 150,
    enter: "{ angle: 'leftElbow', below: 60 }",
    exit: "{ angle: 'leftElbow', above: 150 }",
  },
  {
    id: 'hand-up',
    label: 'Hand up',
    pose: raise,
    line: 'nose',
    enters: ({ wrist, nose }) => wrist[1] < nose[1],
    exits: ({ wrist, nose }) => wrist[1] > nose[1],
    enter: "{ landmarkY: 'leftWrist', below: 'nose' }",
    exit: "{ landmarkY: 'leftWrist', above: 'nose' }",
  },
];

/** Counts the way `emit: 'cycle'` does: once the rule was entered and then left. */
export function repCounter({ enters, exits }) {
  let inside = false;
  let count = 0;
  let since = 0;
  let durationMs = 0;
  return (joints, angle, now) => {
    if (!inside && enters(joints, angle)) {
      inside = true;
      since = now;
    } else if (inside && exits(joints, angle)) {
      inside = false;
      count += 1;
      durationMs = Math.round(now - since);
    }
    return { count, inside, durationMs };
  };
}

const ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

/** How far into a movement the figure is after `seconds`: in, a short hold, back, then a rest. One takes 2.9 seconds. */
export const SQUAT_SECONDS = 2.9;
export function depthAt(seconds) {
  const s = seconds % SQUAT_SECONDS;
  if (s < 1) return ease(s);
  if (s < 1.25) return 1;
  if (s < 2.15) return 1 - ease((s - 1.25) / 0.9);
  return 0;
}

// prettier-ignore
/** The 33 landmarks in buffer order, on a person who faces the camera with both arms up. */
export const BODY = [
  [100, 44],
  [105, 37], [109, 36], [113, 37],
  [95, 37], [91, 36], [87, 37],
  [120, 41], [80, 41],
  [106, 54], [94, 54],
  [130, 94], [70, 94],
  [162, 62], [38, 62],
  [176, 14], [24, 14],
  [183, 1], [17, 1],
  [178, -3], [22, -3],
  [170, 3], [30, 3],
  [115, 182], [85, 182],
  [124, 246], [76, 246],
  [126, 306], [74, 306],
  [122, 317], [78, 317],
  [138, 322], [62, 322],
];
// prettier-ignore
export const BODY_LINES = [
  [11, 12], [11, 23], [12, 24], [23, 24],
  [11, 13], [13, 15], [15, 17], [15, 19], [15, 21], [17, 19],
  [12, 14], [14, 16], [16, 18], [16, 20], [16, 22], [18, 20],
  [23, 25], [25, 27], [27, 29], [29, 31], [27, 31],
  [24, 26], [26, 28], [28, 30], [30, 32], [28, 32],
  [0, 1], [1, 2], [2, 3], [3, 7], [0, 4], [4, 5], [5, 6], [6, 8], [9, 10],
];

// prettier-ignore
/** The same person with one arm down, and the other up for a high five. */
export const HIGH_FIVE = BODY.map((point, i) => ({
  14: [50, 136], 16: [46, 180], 18: [43, 196], 20: [47, 198], 22: [53, 190],
})[i] ?? point);
