<script setup>
// The skeleton, drawn as the library draws it over a camera, and with `body` the person under it.
import { computed } from 'vue';
import { BONES, squat } from './pose.mjs';

const props = defineProps({
  depth: { type: Number, default: 0 },
  pose: { type: Function, default: squat },
  body: Boolean,
});
const joints = computed(() => props.pose(props.depth));
const head = computed(() => [joints.value.ear[0] + 5, joints.value.ear[1]]);
const points = computed(() => Object.entries(joints.value));
</script>

<template>
  <g v-if="body" class="body">
    <g class="body-far" transform="translate(8 -4)">
      <path :d="`M${joints.hip}L${joints.knee}L${joints.ankle}L${joints.toe}`" stroke-width="15" />
      <path :d="`M${joints.shoulder}L${joints.elbow}L${joints.wrist}`" stroke-width="10" />
    </g>
    <path :d="`M${joints.shoulder}L${head}`" stroke-width="11" />
    <circle :cx="head[0]" :cy="head[1]" r="14.5" />
    <path :d="`M${joints.ankle}L${joints.toe}`" stroke-width="10" />
    <path :d="`M${joints.knee}L${joints.ankle}`" stroke-width="14" />
    <path :d="`M${joints.hip}L${joints.knee}`" stroke-width="20" />
    <path :d="`M${joints.shoulder}L${joints.hip}`" stroke-width="28" />
    <path
      class="body-arm"
      :d="`M${joints.shoulder}L${joints.elbow}L${joints.wrist}`"
      stroke-width="11"
    />
  </g>
  <g class="pose">
    <g class="pose-far" transform="translate(8 -4)">
      <line
        v-for="[a, b] in BONES.slice(0, 8)"
        :key="a + b"
        :x1="joints[a][0]"
        :y1="joints[a][1]"
        :x2="joints[b][0]"
        :y2="joints[b][1]"
      />
    </g>
    <line
      v-for="[a, b] in BONES"
      :key="a + b"
      :x1="joints[a][0]"
      :y1="joints[a][1]"
      :x2="joints[b][0]"
      :y2="joints[b][1]"
    />
    <circle v-for="[name, [x, y]] in points" :key="name" :cx="x" :cy="y" r="3.6" />
  </g>
</template>

<style scoped>
.pose {
  stroke: var(--pose-color, #00e5ff);
  stroke-width: var(--pose-line, 3.4);
  stroke-linecap: round;
  fill: var(--pose-color, #00e5ff);
}
.pose circle {
  stroke: none;
}
.pose-far {
  opacity: 0.32;
}
.body {
  fill: none;
  stroke: #2b3d5c;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.body circle {
  fill: #2b3d5c;
  stroke: none;
}
.body-far {
  stroke: #1d2b44;
}
.body-arm {
  stroke: #364b6e;
}
</style>
