<script setup>
import { useRoute, useRouter, withBase } from 'vitepress';
import DefaultTheme from 'vitepress/theme';
import { computed, onMounted, watch } from 'vue';
import AskButton from './AskButton.vue';
import Home from './Home.vue';
import { mountChat, prepareChat, showQuestions } from './chat.mjs';

const { Layout } = DefaultTheme;
const route = useRoute();
const router = useRouter();
const home = computed(() => route.path === withBase('/'));

onMounted(() => {
  mountChat({ base: withBase('/'), router });
  watch(() => route.path, showQuestions);
  if (navigator.connection?.saveData) return;
  const whenIdle = window.requestIdleCallback ?? ((run) => setTimeout(run, 2000));
  whenIdle(prepareChat);
});
</script>

<template>
  <Layout>
    <template #home-hero-before>
      <Home />
    </template>
    <template #layout-bottom>
      <AskButton v-if="!home" />
    </template>
  </Layout>
</template>
