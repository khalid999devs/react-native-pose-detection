<script setup>
import { onBeforeUnmount, ref } from 'vue';

const props = defineProps({ command: String });
const copied = ref(false);
let timer;

async function copy() {
  try {
    await navigator.clipboard.writeText(props.command);
  } catch {
    return; // The command can still be selected.
  }
  copied.value = true;
  clearTimeout(timer);
  timer = setTimeout(() => (copied.value = false), 1600);
}
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <div class="command">
    <code>{{ command }}</code>
    <button
      type="button"
      :aria-label="copied ? 'Copied' : 'Copy the install command'"
      @click="copy"
    >
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path
          :d="copied ? 'M5 12.5l4.5 4.5L19 7.5' : 'M9 9h10v11H9zM15 9V4H5v11h4'"
          fill="none"
          stroke="currentColor"
          stroke-width="1.9"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
    </button>
  </div>
</template>
