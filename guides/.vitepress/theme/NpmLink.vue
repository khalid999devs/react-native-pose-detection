<script setup>
// The npm link at the top of every page, with the downloads since the first release. npm counts them once a day and
// answers for 18 months at most, so each year is a request of its own.
import { onMounted, ref } from 'vue';

defineProps({ screenMenu: Boolean });

const PACKAGE = 'react-native-pose-detection';
const FIRST_YEAR = 2026;
const downloads = ref('');

async function downloadsIn(year) {
  const answer = await fetch(
    `https://api.npmjs.org/downloads/point/${year}-01-01:${year}-12-31/${PACKAGE}`,
  );
  return (await answer.json()).downloads ?? 0;
}

onMounted(async () => {
  const years = [];
  for (let year = FIRST_YEAR; year <= new Date().getFullYear(); year += 1) years.push(year);
  try {
    const counts = await Promise.all(years.map(downloadsIn));
    const total = counts.reduce((sum, count) => sum + count, 0);
    if (total > 0) downloads.value = total.toLocaleString('en');
  } catch {
    // Without an answer the link stands without a number.
  }
});
</script>

<template>
  <a
    class="npm-link"
    :class="{ 'npm-link-menu': screenMenu }"
    :href="`https://www.npmjs.com/package/${PACKAGE}`"
    target="_blank"
    rel="noreferrer"
  >
    npm
    <span class="npm-link-count" :class="{ known: downloads }" data-nosnippet>
      {{ downloads || '0,000' }}<span class="npm-link-word"> downloads</span>
    </span>
  </a>
</template>

<style scoped>
.npm-link {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 12px;
  color: var(--vp-c-text-1);
  font-size: 14px;
  font-weight: 500;
  line-height: var(--vp-nav-height);
  white-space: nowrap;
  transition: color 0.25s;
}

.npm-link:hover {
  color: var(--vp-c-brand-1);
}

/* The number keeps its place while it loads, so the links next to it do not move. */
.npm-link-count {
  visibility: hidden;
  padding: 0 10px;
  border-radius: 12px;
  background: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
  font-size: 13px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  line-height: 24px;
}

.npm-link-count.known {
  visibility: visible;
}

.npm-link-menu {
  padding: 12px 0 11px;
  border-bottom: 1px solid var(--vp-c-divider);
  line-height: 24px;
}

/* Between a phone and a laptop the top bar has less room. */
@media (min-width: 768px) and (max-width: 1099px) {
  .npm-link-word {
    display: none;
  }
}

@media (min-width: 768px) and (max-width: 899px) {
  .npm-link-count {
    display: none;
  }
}
</style>
