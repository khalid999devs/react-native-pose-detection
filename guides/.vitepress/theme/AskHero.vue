<script setup>
// The top of the home page: the library's own camera view, with a figure whose squats are counted by the rule of the
// Triggers guide, and the way into the chat.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import PoseFigure from './PoseFigure.vue';
import { openChat, prepareChat } from './chat.mjs';
import { depthAt, kneeAngle, repCounter, squat } from './pose.mjs';

const stage = ref(null);
const depth = ref(0);
const reps = ref(0);
const inside = ref(false);
const joints = computed(() => squat(depth.value));
const angle = computed(() => Math.round(kneeAngle(joints.value)));

let frame = 0;
let watcher;
const count = repCounter();
let started;

function show(t) {
  depth.value = t;
  const state = count(kneeAngle(squat(t)));
  reps.value = state.count;
  inside.value = state.inside;
}

function play(now) {
  started ??= now;
  show(depthAt((now - started) / 1000));
  frame = requestAnimationFrame(play);
}

onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    show(0.72);
    return;
  }
  // Nothing moves while the figure is off the screen.
  watcher = new IntersectionObserver(([{ isIntersecting }]) => {
    cancelAnimationFrame(frame);
    if (isIntersecting) frame = requestAnimationFrame(play);
  });
  watcher.observe(stage.value);
});

onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  watcher?.disconnect();
});
</script>

<template>
  <section class="ask-hero" aria-label="Ask the guides">
    <div class="ask-hero-words">
      <h2>Ask the guides</h2>
      <p>Setup, camera, triggers, speed. You get a short answer and the page it came from.</p>
      <button
        type="button"
        class="ask-hero-bar"
        aria-haspopup="dialog"
        @pointerenter="prepareChat"
        @focus="prepareChat"
        @click="openChat"
      >
        <span>How do I count squats?</span>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path
            d="M12 19V5m-6 6 6-6 6 6"
            fill="none"
            stroke="currentColor"
            stroke-width="2.4"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
    </div>
    <div ref="stage" class="ask-hero-stage" aria-hidden="true">
      <svg viewBox="-58 -186 150 200">
        <PoseFigure :depth="depth" />
        <text
          class="ask-hero-angle"
          :class="{ inside }"
          :x="joints.knee[0] + 13"
          :y="joints.knee[1] + 5"
        >
          {{ angle }}°
        </text>
      </svg>
      <dl class="ask-hero-hud">
        <div>
          <dt>Reps</dt>
          <dd>{{ reps }}</dd>
        </div>
      </dl>
    </div>
  </section>
</template>
