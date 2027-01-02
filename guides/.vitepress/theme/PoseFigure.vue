<script setup>
// The skeleton, drawn as the library draws it over a camera: cyan joints and bones.
import { computed } from 'vue';
import { BONES, squat } from './pose.mjs';

const props = defineProps({ depth: { type: Number, default: 0 } });
const joints = computed(() => squat(props.depth));
const points = computed(() => Object.entries(joints.value));
</script>

<template>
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
  stroke: #00e5ff;
  stroke-width: var(--pose-line, 3.4);
  stroke-linecap: round;
  fill: #00e5ff;
}
.pose circle {
  stroke: none;
}
.pose-far {
  opacity: 0.32;
}
</style>
