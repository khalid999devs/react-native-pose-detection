<script setup>
// What the library does, each with a drawing made from its own numbers.
import { withBase } from 'vitepress';
import FrontFigure from './FrontFigure.vue';
import PoseFigure from './PoseFigure.vue';
import { BODY, MOVES, SQUAT_SECONDS, depthAt, repCounter } from './pose.mjs';

// Three squats as the knee angle over time, counted by the rule of the demo above.
const SECONDS = SQUAT_SECONDS * 3;
const squat = MOVES[0];
const count = repCounter(squat);
const x = (seconds) => (seconds / SECONDS) * 100;
const y = (angle) => 100 - ((angle - 50) / 135) * 100;
const curve = [];
const reps = [];
for (let i = 0; i <= 240; i += 1) {
  const seconds = (i / 240) * SECONDS;
  const joints = squat.pose(depthAt(seconds));
  const angle = squat.angle(joints);
  curve.push(`${x(seconds).toFixed(2)},${y(angle).toFixed(2)}`);
  const state = count(joints, angle, seconds * 1000);
  if (state.count > reps.length) reps.push({ left: x(seconds), top: y(angle), count: state.count });
}

const SPEEDS = [
  ['iPhone 15', 'full model', 30],
  ['Redmi Note 12', 'lite model', 15],
];
const FRAMES = [0, 0.45, 0.75, 1, 0.6];
const NAMED = [
  [0, 'nose', -1],
  [13, 'leftElbow', 1],
  [24, 'rightHip', -1],
  [25, 'leftKnee', 1],
];
</script>

<template>
  <ul class="features">
    <li class="feature wide">
      <div class="art chart" aria-hidden="true">
        <div class="chart-plot">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <line class="chart-limit" x1="0" x2="100" :y1="y(160)" :y2="y(160)" />
            <line class="chart-limit" x1="0" x2="100" :y1="y(90)" :y2="y(90)" />
            <polyline class="chart-line" :points="curve.join(' ')" />
          </svg>
          <span class="chart-label" :style="{ top: `${y(160)}%` }">160°</span>
          <span class="chart-label" :style="{ top: `${y(90)}%` }">90°</span>
          <b
            v-for="rep in reps"
            :key="rep.count"
            :style="{ left: `${rep.left}%`, top: `${rep.top}%` }"
            >{{ rep.count }}</b
          >
        </div>
      </div>
      <h3><a :href="withBase('/triggers')">Write a rule, and it runs natively</a></h3>
      <p>
        Say what to look for: joint angles, positions, speed, a hold, or any mix of them. Every
        frame is checked on the camera thread, and your JavaScript runs only when something happens.
        Count reps, time a plank or catch a raised hand.
      </p>
    </li>

    <li class="feature tall">
      <div class="art" aria-hidden="true">
        <svg class="landmarks" viewBox="-54 -14 308 350">
          <FrontFigure :points="BODY" />
          <g v-for="[i, name, side] in NAMED" :key="name" class="landmarks-name">
            <line
              :x1="BODY[i][0] + 7 * side"
              :x2="BODY[i][0] + 22 * side"
              :y1="BODY[i][1]"
              :y2="BODY[i][1]"
            />
            <text
              :x="BODY[i][0] + 26 * side"
              :y="BODY[i][1] + 3.5"
              :text-anchor="side > 0 ? 'start' : 'end'"
            >
              {{ name }}
            </text>
          </g>
        </svg>
      </div>
      <h3><a :href="withBase('/data-delivery')">33 landmarks when you need them</a></h3>
      <p>
        For your own math, every landmark comes as a typed array, in batches or live. Nothing is
        sent until you ask.
      </p>
    </li>

    <li class="feature">
      <dl class="art speeds">
        <div v-for="[phone, model, fps] in SPEEDS" :key="phone">
          <dt>
            {{ phone }} <span>{{ model }}</span>
          </dt>
          <dd :style="{ '--share': fps / 30 }">{{ fps }} fps</dd>
        </div>
      </dl>
      <h3><a :href="withBase('/performance')">As fast as each phone allows</a></h3>
      <p>The rate follows what each phone can do, up to the camera's own 30 fps.</p>
    </li>

    <li class="feature">
      <div class="art idle" aria-hidden="true">
        <svg viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline points="0,14 30,14 30,58 56,58 56,78 82,78 82,14 100,14" />
        </svg>
        <span style="top: 0; left: 0">30 fps</span>
        <span style="top: 44%; left: 33%">12</span>
        <span style="top: 64%; left: 59%">5</span>
        <em style="left: 30%">nobody in view</em>
      </div>
      <h3><a :href="withBase('/performance#heat')">Easy on heat and battery</a></h3>
      <p>
        It slows down when nobody is in view, the phone is hot or the battery is low, then comes
        back by itself.
      </p>
    </li>

    <li class="feature wide">
      <div class="art film" aria-hidden="true">
        <svg v-for="depth in FRAMES" :key="depth" viewBox="-72 -200 166 222">
          <PoseFigure :depth="depth" body />
        </svg>
      </div>
      <h3><a :href="withBase('/files')">Photos and videos too</a></h3>
      <p>Read the landmarks from a file, or save a copy of it with the skeleton drawn in.</p>
    </li>

    <li class="feature">
      <div class="art inside" aria-hidden="true">
        <div>
          <span>Your app</span>
          <b>Pose model <i>9 MB</i></b>
        </div>
      </div>
      <h3><a :href="withBase('/comparison')">No account and no key</a></h3>
      <p>
        MIT licensed pose estimation with no runtime dependencies. The model ships inside your app.
      </p>
    </li>
  </ul>
</template>
