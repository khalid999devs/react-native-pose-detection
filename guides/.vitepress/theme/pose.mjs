// A side view of a squat as the landmarks the library gives, and the rep counter from the Triggers guide run on it:
// the same knee angle, the same 90 and 160 degrees. Lengths are in the figure's own units, with the ankle at 0, 0.

const DOWN = 90;
const UP = 160;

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

export function kneeAngle({ hip, knee, ankle }) {
  const thigh = Math.atan2(hip[1] - knee[1], hip[0] - knee[0]);
  const shin = Math.atan2(ankle[1] - knee[1], ankle[0] - knee[0]);
  const between = Math.abs(((thigh - shin) * 180) / Math.PI);
  return between > 180 ? 360 - between : between;
}

/** Counts a rep the way `emit: 'cycle'` does: once the knee went below 90 degrees and came back above 160. */
export function repCounter() {
  let inside = false;
  let count = 0;
  return (angle) => {
    if (!inside && angle < DOWN) inside = true;
    if (inside && angle > UP) {
      inside = false;
      count += 1;
    }
    return { count, inside };
  };
}

const ease = (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2);

/** How far down the squat is `seconds` into it: down, a short hold, up, then a rest. One squat takes 2.9 seconds. */
export const SQUAT_SECONDS = 2.9;
export function depthAt(seconds) {
  const s = seconds % SQUAT_SECONDS;
  if (s < 1) return ease(s);
  if (s < 1.25) return 1;
  if (s < 2.15) return 1 - ease((s - 1.25) / 0.9);
  return 0;
}
