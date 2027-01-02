<script setup>
import { computed, onBeforeUnmount, ref } from 'vue';

// With words in the slot they are the button's name. Without, `label` is.
const props = defineProps({ text: String, label: String });
const copied = ref(false);
const name = computed(() => props.label && (copied.value ? 'Copied' : props.label));
let timer;

async function copy() {
  try {
    await navigator.clipboard.writeText(props.text);
  } catch {
    return; // The text can still be selected.
  }
  copied.value = true;
  clearTimeout(timer);
  timer = setTimeout(() => (copied.value = false), 2400);
}
onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
  <button
    type="button"
    class="copy"
    :class="{ copied }"
    :aria-label="name"
    :title="name"
    @click="copy"
  >
    <slot :copied="copied" />
  </button>
</template>
