<script setup>
// The setup as one prompt for a coding agent, and what comes out of it.
import CopyButton from './CopyButton.vue';
import PoseFigure from './PoseFigure.vue';
import { data as prompt } from './prompt.data.mjs';

const LINES = [150, 168, 124, 160];
</script>

<template>
  <div class="agent">
    <div class="agent-words">
      <h2>Or let your coding agent do it</h2>
      <p>
        One prompt holds the setup, a working rep counter and the mistakes to avoid. Your agent adds
        the camera screen, then asks what you want to detect.
      </p>
      <CopyButton v-slot="{ copied }" :text="prompt">
        <span aria-live="polite">{{ copied ? 'Copied, now paste it' : 'Copy the prompt' }}</span>
      </CopyButton>
    </div>
    <svg viewBox="0 0 520 280" aria-hidden="true">
      <g class="agent-sheet" transform="rotate(-3 130 170)">
        <rect x="14" y="44" width="236" height="290" rx="14" />
        <text x="36" y="82">Set up react-native-pose-</text>
        <text x="36" y="102">detection in this project.</text>
        <g v-for="(width, i) in LINES" :key="i">
          <text x="36" :y="142 + i * 30">{{ i + 1 }}</text>
          <path :d="`M58 ${138 + i * 30}h${width}`" />
        </g>
      </g>
      <path class="agent-arrow" d="M276 150c22-20 46-20 66-2m-3-15 4 16-16 2" />
      <g class="agent-phone">
        <rect x="368" y="26" width="140" height="300" rx="26" />
        <text x="386" y="66">Reps</text>
        <text x="385" y="95">3</text>
        <g transform="translate(436 252) scale(.84)">
          <PoseFigure :depth="0.82" body />
        </g>
      </g>
    </svg>
  </div>
</template>
