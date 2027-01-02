<script setup>
import { useRoute, useRouter, withBase } from 'vitepress';
import DefaultTheme from 'vitepress/theme';
import { computed, onMounted, watch } from 'vue';
import AskButton from './AskButton.vue';
import AskHero from './AskHero.vue';
import { mountChat, showQuestions } from './chat.mjs';

const { Layout } = DefaultTheme;
const route = useRoute();
const router = useRouter();
const home = computed(() => route.path === withBase('/'));

onMounted(() => {
  mountChat({ base: withBase('/'), router });
  watch(() => route.path, showQuestions);
});
</script>

<template>
  <Layout>
    <template #doc-before>
      <AskHero v-if="home" />
    </template>
    <template #layout-bottom>
      <AskButton v-if="!home" />
    </template>
  </Layout>
</template>
