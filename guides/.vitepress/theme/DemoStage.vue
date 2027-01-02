<script setup>
// A trigger on the left, and on the right the phone that runs it. The count comes from the rule in the code.
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import CodeLines from './CodeLines.vue';
import PoseFigure from './PoseFigure.vue';
import { MOVES, depthAt, repCounter } from './pose.mjs';

const COLORS = [
  ['#00E5FF', 'Cyan'],
  ['#B6FF3B', 'Lime'],
  ['#FF8A65', 'Coral'],
  ['#FFFFFF', 'White'],
];

const stage = ref(null);
const move = shallowRef(MOVES[0]);
const color = ref(COLORS[0][0]);
const depth = ref(0);
const playing = ref(true);
const state = ref({ count: 0, inside: false, durationMs: 0 });

const joints = computed(() => move.value.pose(depth.value));
const angle = computed(() => (move.value.angle ? Math.round(move.value.angle(joints.value)) : 0));
const code = computed(() => [
  'const rule = {',
  `  id: '${move.value.id}',`,
  `  enter: ${move.value.enter},`,
  `  exit: ${move.value.exit},`,
  "  emit: 'cycle',",
  '};',
  '',
  '<PoseCamera',
  `  overlay={{ color: '${color.value}' }}`,
  '  triggers={[rule]}',
  '  onTrigger={(e) => setReps(e.count)}',
  '/>',
]);
const lit = computed(() => (state.value.inside ? 2 : -1));

let count = repCounter(move.value);
let clock = 0;
let last = 0;
let frame = 0;
let visible = false;
let watcher;

function show(t) {
  depth.value = t;
  const at = move.value.pose(t);
  state.value = count(at, move.value.angle?.(at), clock * 1000);
}

function step(now) {
  clock += Math.min((now - last) / 1000, 0.05);
  last = now;
  show(depthAt(clock));
  frame = requestAnimationFrame(step);
}

function run() {
  cancelAnimationFrame(frame);
  if (!playing.value || !visible) return;
  last = performance.now();
  frame = requestAnimationFrame(step);
}

function toggle() {
  playing.value = !playing.value;
  run();
}

function choose(next) {
  move.value = next;
  count = repCounter(next);
  clock = 0;
  show(playing.value ? 0 : 0.72);
}

onMounted(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    playing.value = false;
    show(0.72);
  }
  // Nothing moves while the phone is off the screen.
  watcher = new IntersectionObserver(([{ isIntersecting }]) => {
    visible = isIntersecting;
    run();
  });
  // The page finishes loading first, so a slow phone never waits for the demo.
  const whenIdle = window.requestIdleCallback ?? ((next) => setTimeout(next, 300));
  whenIdle(() => stage.value && watcher.observe(stage.value), { timeout: 2000 });
});

onBeforeUnmount(() => {
  cancelAnimationFrame(frame);
  watcher?.disconnect();
});
</script>

<template>
  <div ref="stage" class="stage" :style="{ '--pose-color': color }">
    <div class="stage-top">
      <div class="stage-moves" role="group" aria-label="Movement">
        <button
          v-for="item in MOVES"
          :key="item.id"
          type="button"
          :aria-pressed="item === move"
          @click="choose(item)"
        >
          {{ item.label }}
        </button>
      </div>
      <div class="stage-colors" role="group" aria-label="Skeleton color">
        <button
          v-for="[value, name] in COLORS"
          :key="value"
          type="button"
          :aria-label="name"
          :aria-pressed="value === color"
          :style="{ '--swatch': value }"
          @click="color = value"
        />
      </div>
    </div>

    <div class="stage-body">
      <div class="stage-code">
        <CodeLines :lines="code" :lit="lit" label="The rule, and the camera that runs it" />
        <p class="stage-event" :class="{ fresh: state.count && !state.inside }">
          <template v-if="state.count">
            onTrigger <b>count: {{ state.count }}</b>
            <span>durationMs: {{ state.durationMs }}</span>
          </template>
          <template v-else>Waiting for the first rep</template>
        </p>
      </div>

      <div class="phone">
        <div class="phone-view">
          <div class="phone-count" aria-hidden="true">
            <span>Reps</span>
            <strong>{{ state.count }}</strong>
          </div>
          <svg viewBox="-82 -214 184 246" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
            <ellipse class="phone-floor" cx="8" cy="12" rx="58" ry="7" />
            <PoseFigure :depth="depth" :pose="move.pose" body />
            <text
              v-if="move.joint"
              class="phone-angle"
              :class="{ inside: state.inside }"
              :x="joints[move.joint][0] + 15"
              :y="joints[move.joint][1] + 5"
            >
              {{ angle }}°
            </text>
            <g v-else class="phone-line" :class="{ inside: state.inside }">
              <line x1="-70" x2="90" :y1="joints[move.line][1]" :y2="joints[move.line][1]" />
              <text x="58" :y="joints[move.line][1] - 6">{{ move.line }}</text>
            </g>
          </svg>
          <button
            type="button"
            class="phone-play"
            :aria-label="playing ? 'Pause the demo' : 'Play the demo'"
            @click="toggle"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              <path
                :d="playing ? 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z' : 'M8 5v14l11-7z'"
                fill="currentColor"
              />
            </svg>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
