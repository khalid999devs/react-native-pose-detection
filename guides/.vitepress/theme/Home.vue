<script setup>
// The site's first page. On GitHub, guides/README.md is the index in its place.
import { useData, withBase } from 'vitepress';
import AgentPrompt from './AgentPrompt.vue';
import CodeLines from './CodeLines.vue';
import CopyCommand from './CopyCommand.vue';
import DemoStage from './DemoStage.vue';
import Features from './Features.vue';
import FrontFigure from './FrontFigure.vue';
import { openChat, prepareChat } from './chat.mjs';
import { HIGH_FIVE } from './pose.mjs';

const { theme } = useData();

const SCREEN = [
  'import {',
  '  PoseCamera,',
  '  useCameraPermission,',
  "} from 'react-native-pose-detection';",
  '',
  'export default function App() {',
  '  const permission = useCameraPermission();',
  '  if (!permission.granted) return null;',
  '',
  '  return <PoseCamera style={{ flex: 1 }} />;',
  '}',
];
const CHECKS = [
  [
    'On real phones',
    'The example app runs its device check on an iPhone 15 and a Redmi Note 12 before a release.',
  ],
  [
    'In four apps',
    'Each change builds an Expo app and a bare React Native app, for iOS and for Android.',
  ],
  [
    'For security',
    'Each change is checked for known vulnerabilities and for the licenses it brings in.',
  ],
  ['For updates', 'Every release lists what changed and what to do about it.'],
];
const REPOSITORY = 'https://github.com/khalid999devs/react-native-pose-detection';
const CONTRIBUTING = `${REPOSITORY}/blob/main/docs/contributing.md`;
const PROJECT = [
  ['Source on GitHub', REPOSITORY],
  ['Changelog', `${REPOSITORY}/blob/main/CHANGELOG.md`],
  ['Issues', `${REPOSITORY}/issues`],
  ['Discussions', `${REPOSITORY}/discussions`],
  ['Contributing', CONTRIBUTING],
  ['Security policy', `${REPOSITORY}/blob/main/SECURITY.md`],
  ['llms.txt', withBase('/llms.txt')],
];
// The second person is the first one in a mirror, a little shorter, with both hands meeting at x 184.
const FRIEND = HIGH_FIVE.map(([x, y]) => [184 + (184 - x) * 0.93, 6 + (y - 6) * 0.93]);
</script>

<template>
  <main class="front">
    <section class="hero">
      <div class="hero-inner">
        <div class="hero-words">
          <h1>Real-time pose detection for React Native</h1>
          <p class="hero-lead">
            One component opens the camera, finds 33 body landmarks with MediaPipe, draws the
            skeleton and runs your own rules, all in native code. For Expo and bare React Native, on
            iOS and Android.
          </p>
          <div class="hero-start">
            <a class="hero-go" :href="withBase('/getting-started')">Get started</a>
            <button
              type="button"
              class="ask-bar"
              aria-haspopup="dialog"
              @pointerenter="prepareChat"
              @focus="prepareChat"
              @click="openChat"
            >
              <span>Ask the guides anything</span>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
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
            <CopyCommand command="npx expo install react-native-pose-detection" />
          </div>
        </div>
        <DemoStage />
      </div>
    </section>

    <section class="band">
      <h2>Detection, drawing and your rules, all in native code</h2>
      <Features />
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
        <p class="needs">
          Needs Expo SDK 56 or React Native 0.85, iOS 16.4 and Android 9, or newer.
        </p>
        <p>
          <a :href="withBase('/getting-started')">Every step, for bare React Native too</a>
        </p>
      </div>
      <div class="first-code">
        <CodeLines :lines="SCREEN" name="App.tsx" label="A first camera screen" />
      </div>
    </section>

    <section id="agent" class="band beside">
      <AgentPrompt />
    </section>

    <section class="band tested">
      <h2>How each release is tested</h2>
      <p>
        The checks are public, and so are their results.
        <a :href="`${REPOSITORY}/actions/workflows/ci.yml`">See the latest runs</a>
      </p>
      <dl>
        <div v-for="[name, text] in CHECKS" :key="name">
          <dt>{{ name }}</dt>
          <dd>{{ text }}</dd>
        </div>
      </dl>
    </section>

    <section class="band">
      <div class="contribute">
        <div class="contribute-words">
          <h2>Contributions are welcome</h2>
          <p>
            Anyone can open an issue or send a pull request: a bug, an idea, a clearer sentence in
            these guides, or the frame rate you get on your phone.
          </p>
          <a class="contribute-go" :href="CONTRIBUTING">How to contribute</a>
        </div>
        <svg viewBox="22 -14 322 236" aria-hidden="true">
          <FrontFigure :points="FRIEND" style="--pose-color: #eef3f8" />
          <FrontFigure :points="HIGH_FIVE" />
        </svg>
      </div>
    </section>

    <nav class="band all" aria-label="All guides and the project">
      <div v-for="group in theme.sidebar" :key="group.text">
        <h2>{{ group.text }}</h2>
        <ul>
          <li v-for="item in group.items" :key="item.link">
            <a :href="withBase(item.link)">{{ item.text }}</a>
          </li>
        </ul>
      </div>
      <div>
        <h2>Project</h2>
        <ul>
          <li v-for="[name, link] in PROJECT" :key="name">
            <a :href="link">{{ name }}</a>
          </li>
        </ul>
      </div>
    </nav>
  </main>
</template>
