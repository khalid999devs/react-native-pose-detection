<script setup>
// Code that changes while the page runs, which the site's own highlighter cannot color.
import { computed } from 'vue';
import CopyButton from './CopyButton.vue';

const props = defineProps({
  lines: Array,
  name: String,
  label: String,
  lit: { type: Number, default: -1 },
});

const TOKEN =
  /('[^']*')|(\b\d+\b)|(<\/?[A-Z]\w*|\/>)|(\b(?:import|from|export|default|function|const|if|return|null|await)\b)|(\b(?:\w+(?==|:)))/g;
const KINDS = ['', 'text', 'number', 'tag', 'word', 'name'];

function parts(line) {
  const out = [];
  let end = 0;
  for (const match of line.matchAll(TOKEN)) {
    if (match.index > end) out.push(['', line.slice(end, match.index)]);
    out.push([KINDS[match.findIndex((group, i) => i > 0 && group)], match[0]]);
    end = match.index + match[0].length;
  }
  if (end < line.length) out.push(['', line.slice(end)]);
  return out;
}
const rows = computed(() => props.lines.map(parts));
</script>

<template>
  <div class="code-block">
    <div v-if="name" class="code-bar">
      <span>{{ name }}</span>
      <CopyButton :text="lines.join('\n')" label="Copy the code" />
    </div>
    <pre class="code" tabindex="0" role="region" :aria-label="label"><code><span
      v-for="(row, i) in rows"
      :key="i"
      class="code-line"
      :class="{ lit: i === lit }"
    ><span v-for="([kind, text], j) in row" :key="j" :class="kind && `code-${kind}`">{{ text }}</span>{{ '\n' }}</span></code></pre>
  </div>
</template>
