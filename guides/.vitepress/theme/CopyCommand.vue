<script setup>
import { computed } from 'vue';
import CopyButton from './CopyButton.vue';

const props = defineProps({ command: String });
// Whole words, so a narrow screen never breaks the package name at a hyphen.
const words = computed(() => props.command.split(' '));
</script>

<template>
  <div class="command">
    <code
      ><template v-for="word in words" :key="word"
        ><span>{{ word }}</span
        >{{ ' ' }}</template
      ></code
    >
    <CopyButton :text="command" label="Copy the install command" />
  </div>
</template>
