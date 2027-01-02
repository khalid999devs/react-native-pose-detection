<script setup>
// The site's first page. On GitHub, guides/README.md is the index in its place.
import { useData, withBase } from 'vitepress';
import CodeLines from './CodeLines.vue';
import CopyCommand from './CopyCommand.vue';
import DemoStage from './DemoStage.vue';
import { QUESTIONS, writeQuestion, openChat, prepareChat } from './chat.mjs';

const { theme } = useData();

const INSTALL = 'npx expo install react-native-pose-detection';
const EXPORT = ['const { uri } = await exportPose(videoUri).result;'];
const SCREEN = [
  "import { PoseCamera, useCameraPermission } from 'react-native-pose-detection';",
  '',
  'export default function App() {',
  '  const permission = useCameraPermission();',
  '  if (!permission.granted) return null;',
  '',
  '  return <PoseCamera style={{ flex: 1 }} />;',
  '}',
];
const REASONS = [
  {
    title: 'Reps are counted in native code',
    text: 'Angles, positions and holds are checked on the camera thread. JavaScript hears once per rep.',
    link: '/triggers',
    more: 'Triggers',
  },
  {
    title: '30 fps on an iPhone 15',
    text: 'About 16 ms a frame with the default model. A Redmi Note 12, a budget phone, runs the lite model at about 15 fps.',
    link: '/performance',
    more: 'Performance',
  },
  {
    title: 'It looks after heat and battery',
    text: 'Heat, Low Power Mode and an empty frame each lower the rate. It comes back by itself.',
    link: '/performance',
    more: 'Heat and battery',
  },
  {
    title: 'The skeleton looks the way you want',
    text: 'Set the color, the line width, which joints to draw and which angles to write next to them.',
    link: '/reference/pose-camera',
    more: 'PoseCamera props',
  },
  {
    title: '33 landmarks when you want them',
    text: 'Typed arrays in a callback, in batches or one at a time. Nothing is sent until you ask.',
    link: '/data-delivery',
    more: 'Data delivery',
  },
  {
    title: 'No account and no key',
    text: 'MIT licensed, with no runtime dependencies. The model ships inside your app.',
    link: '/comparison',
    more: 'Compared with other libraries',
  },
];
</script>

<template>
  <div class="front">
    <section class="hero">
      <div class="hero-inner">
        <div class="hero-words">
          <h1>Real-time pose detection for React Native</h1>
          <p class="hero-lead">
            One component opens the camera, finds 33 body landmarks with MediaPipe and draws the
            skeleton. For Expo and bare React Native, on iOS and Android.
          </p>

          <div class="ask">
            <button
              type="button"
              class="ask-bar"
              aria-haspopup="dialog"
              @pointerenter="prepareChat"
              @focus="prepareChat"
              @click="openChat"
            >
              <span>Ask the guides anything</span>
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
            <ul class="ask-samples" aria-label="Sample questions">
              <li v-for="question in QUESTIONS['/']" :key="question">
                <button
                  type="button"
                  aria-haspopup="dialog"
                  @pointerenter="prepareChat"
                  @focus="prepareChat"
                  @click="writeQuestion(question)"
                >
                  {{ question }}
                </button>
              </li>
            </ul>
            <p>Answers come from these docs. Free to try, no account needed.</p>
          </div>

          <div class="hero-start">
            <CopyCommand :command="INSTALL" />
            <a class="hero-go" :href="withBase('/getting-started')">Get started</a>
          </div>
        </div>
        <DemoStage />
      </div>
    </section>

    <section class="band photo">
      <img
        :src="withBase('/export-frame.webp')"
        width="1400"
        height="787"
        loading="lazy"
        alt="A woman in a yoga tree pose by the sea, with the detected skeleton drawn over her"
      />
      <div>
        <h2>It works on photos and videos too</h2>
        <p>
          This frame came out of <code>exportPose()</code>. Give it a photo or a video, and it saves
          a copy with the skeleton drawn in. To get only the landmarks, use
          <code>detectOnImage()</code> or <code>detectOnVideo()</code>.
        </p>
        <div class="photo-code"><CodeLines :lines="EXPORT" /></div>
        <p><a :href="withBase('/files')">Photos and video files</a></p>
      </div>
    </section>

    <section class="band">
      <h2>Made for screens where the camera stays on</h2>
      <ul class="reasons">
        <li v-for="reason in REASONS" :key="reason.title">
          <h3>{{ reason.title }}</h3>
          <p>{{ reason.text }}</p>
          <a :href="withBase(reason.link)">{{ reason.more }}</a>
        </li>
      </ul>
    </section>

    <section class="band first">
      <div>
        <h2>Your first camera screen</h2>
        <ol>
          <li>Install the package.</li>
          <li>
            Add <code>react-native-pose-detection</code> to <code>plugins</code> in
            <code>app.json</code>.
          </li>
          <li>
            Build it on a real phone with <code>npx expo run:ios --device</code> or
            <code>npx expo run:android --device</code>.
          </li>
        </ol>
        <p>
          <a :href="withBase('/getting-started')">Every step, for bare React Native too</a>
        </p>
      </div>
      <div class="first-code"><CodeLines :lines="SCREEN" /></div>
    </section>

    <nav class="band all" aria-label="All guides">
      <div v-for="group in theme.sidebar" :key="group.text">
        <h2>{{ group.text }}</h2>
        <ul>
          <li v-for="item in group.items" :key="item.link">
            <a :href="withBase(item.link)">{{ item.text }}</a>
          </li>
        </ul>
      </div>
      <p>
        Working with a coding assistant? Every page is also plain Markdown, listed in
        <a :href="withBase('/llms.txt')" target="_blank">llms.txt</a>, and the package carries
        <a :href="withBase('/installation#working-with-a-coding-assistant')">a short skill</a>.
      </p>
    </nav>
  </div>
</template>
