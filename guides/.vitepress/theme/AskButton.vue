<script setup>
// The button at the corner of every other page. The figure does one squat when the reader reaches for it.
import { onBeforeUnmount, ref } from 'vue';
import PoseFigure from './PoseFigure.vue';
import { chatOpen, openChat, prepareChat } from './chat.mjs';
import { SQUAT_SECONDS, depthAt } from './pose.mjs';

// At rest the figure is part of the way down, since a person standing straight is only a line at this size.
const REST = 0.58;
const depth = ref(REST);
let frame = 0;

function reach() {
  prepareChat();
  if (frame || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const start = performance.now();
  const step = (now) => {
    const seconds = (now - start) / 1000;
    depth.value = seconds < SQUAT_SECONDS ? depthAt(seconds) : REST;
    frame = seconds < SQUAT_SECONDS ? requestAnimationFrame(step) : 0;
  };
  frame = requestAnimationFrame(step);
}

onBeforeUnmount(() => cancelAnimationFrame(frame));
</script>

<template>
  <button
    v-show="!chatOpen"
    type="button"
    class="ask-button"
    aria-haspopup="dialog"
    @pointerenter="reach"
    @focus="reach"
    @click="openChat"
  >
    <svg viewBox="-44 -150 118 164" width="31" height="42" aria-hidden="true">
      <PoseFigure :depth="depth" />
    </svg>
    <span>Ask the guides</span>
  </button>
</template>
