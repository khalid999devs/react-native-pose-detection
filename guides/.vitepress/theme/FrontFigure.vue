<script setup>
// A person who faces the camera, with the 33 landmarks over them.
import { computed } from 'vue';
import { BODY_LINES } from './pose.mjs';

const props = defineProps({ points: { type: Array, required: true } });
const path = (...landmarks) => `M${landmarks.map((i) => props.points[i].join(' ')).join('L')}`;
const head = computed(() => {
  const [x, y] = props.points[0];
  return { cx: x, cy: y - 2 };
});
const trunk = computed(() => {
  const [[left, top], [right], [hipLeft, hip], [hipRight]] = [11, 12, 23, 24].map(
    (i) => props.points[i],
  );
  const inward = Math.sign(right - left);
  return `M${right - 8 * inward} ${top + 2}H${left + 8 * inward}L${hipLeft + inward} ${hip - 4}H${hipRight - inward}Z`;
});
</script>

<template>
  <g class="figure">
    <g class="figure-body">
      <path :d="`M${head.cx} ${head.cy + 20}v28`" stroke-width="20" />
      <ellipse v-bind="head" rx="21" ry="26" />
      <path :d="trunk" stroke-width="28" />
      <path :d="path(11, 13, 15) + path(12, 14, 16)" stroke-width="17" />
      <path :d="path(23, 25, 27) + path(24, 26, 28)" stroke-width="25" />
    </g>
    <line
      v-for="[a, b] in BODY_LINES"
      :key="`${a}-${b}`"
      :x1="points[a][0]"
      :y1="points[a][1]"
      :x2="points[b][0]"
      :y2="points[b][1]"
    />
    <circle v-for="([cx, cy], i) in points" :key="i" :cx="cx" :cy="cy" :r="i < 11 ? 2.1 : 3.4" />
  </g>
</template>

<style scoped>
.figure {
  fill: var(--pose-color, #00e5ff);
  stroke: var(--pose-color, #00e5ff);
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.figure line {
  vector-effect: non-scaling-stroke;
}
.figure circle {
  stroke: none;
}
.figure-body {
  fill: #22314b;
  stroke: #22314b;
}
</style>
