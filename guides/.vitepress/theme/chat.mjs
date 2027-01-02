// The chat that answers from these guides, in a side panel. It runs on the reader's own AI account through AI Connect
// (https://github.com/tensorpass/aiconnect), so the site pays nothing for an answer and holds no secret. The key below
// is a public one: it names this site and works only on its own address and on localhost.

import { nextTick, ref } from 'vue';
import panelStyle from './panel.css?inline';
import { drawing } from './pose.mjs';
import { searchSections } from './search.mjs';

const DIST = 'https://cdn.jsdelivr.net/npm/@tensorpass/aiconnect-elements@0.1.27/dist';
// Of aiconnect-loader.js in that version: the browser refuses any other file.
const LOADER_HASH = 'sha384-LfBunV0NRQO9ussArpAWRGL9xLKZXHkxvSda9r4iTT7TNtZCTKFfo2euZosWCU8p';
const SITE_KEY = 'tpk_LPOHIeAnfsXuI4nXx822-9xM';
const SITE = 'https://khalid999devs.github.io';
const ISSUES = 'https://github.com/khalid999devs/react-native-pose-detection/issues';
const TEXT_LIMIT = 2400;

const SYSTEM = [
  'You help developers use react-native-pose-detection, an open source React Native library for real-time pose detection on iOS and Android.',
  'Search the guides with search_guides before you answer. Search again with other words when the first results do not cover the question.',
  `Answer only from what the guides say. When they do not cover something, say so and point to ${ISSUES}.`,
  'Start with the answer itself. Keep it short, in plain words, and show code only from the guides.',
  'End with one link to the guide section you used, with its title as the words of the link.',
  // The chat holds back an answer with an event handler in a tag, so that code stays in the guide.
  'Show the configuration as a code block, such as the triggers array or the data object. Leave event handler props such as onTrigger={...} out of every tag, and describe them in words instead, for example: "Add an onTrigger handler and read the rep count from e.count."',
].join(' ');

// Shown in place of an answer the chat holds back.
const HELD_BACK =
  'The chat cannot show this one, often because its code has an event handler such as onTrigger. The guides have the full example, so try the search at the top of the page.';

// Where the guides link to. The chat holds back an answer that links anywhere else.
const LINK_HOSTS = [
  'khalid999devs.github.io',
  'github.com',
  'npmjs.com',
  'expo.dev',
  'reactnative.dev',
  'developer.apple.com',
  'developer.android.com',
  'ai.google.dev',
];

export const QUESTIONS = {
  '/': ['How do I count squats?', 'Does it run in Expo Go?', 'How do I read a pose from a photo?'],
  '/installation': [
    'Does it run in Expo Go?',
    'Which React Native versions work?',
    'How do I check my setup?',
  ],
  '/camera-control': [
    'How do I switch to the back camera?',
    'What happens when the app goes to the background?',
    'How do I hide the skeleton?',
  ],
  '/triggers': [
    'How do I count squats?',
    'How do I time a plank?',
    'Can I get the frame a rep ended on?',
  ],
  '/data-delivery': [
    'How do I read landmarks without slowing the app?',
    'What are dropped frames?',
    'Can I get only the arms?',
  ],
  '/files': [
    'How do I read a pose from a photo?',
    'Can I save a video with the skeleton on it?',
    'Can it find more than one person?',
  ],
  '/performance': [
    'How do I keep the phone from getting hot?',
    'Why is it slower than 30 frames a second?',
    'How big does my app get?',
  ],
  '/troubleshooting': [
    'Why is my camera screen black?',
    'It works in debug but not in release. Why?',
    'How do I see the logs?',
  ],
};

const SEARCH = {
  name: 'search_guides',
  description:
    'Search the guides and API reference of react-native-pose-detection. Returns the best matching sections with their text and link.',
  inputSchema: {
    type: 'object',
    properties: {
      query: {
        type: 'string',
        description: 'A few words, such as "camera permission" or "frame rate Android"',
      },
    },
    required: ['query'],
  },
};

export const chatOpen = ref(false);

let chat;
let blocked = false;
let base = '/';
let router;

const tools = {
  listTools: async () => [SEARCH],
  async callTool(name, args) {
    if (name !== SEARCH.name) throw new Error(`Unknown tool ${name}`);
    const { data } = await import('./sections.data.mjs');
    const found = searchSections(data, String(args.query ?? ''));
    if (found.length === 0) return 'No section of the guides matches these words.';
    return JSON.stringify(
      found.map(({ page, title, url, text }) => ({
        page,
        title,
        link: SITE + base + url.slice(1),
        text: text.slice(0, TEXT_LIMIT),
      })),
    );
  },
};

// A guide opens in the page the reader is on, so the panel and its conversation stay where they are.
function followLink(event) {
  const link = event.composedPath().find((node) => node.localName === 'a');
  const modified = event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
  if (!link || modified || !link.href.startsWith(location.origin + base)) return;
  event.preventDefault();
  router.go(link.href.slice(location.origin.length));
  if (matchMedia('(max-width: 640px)').matches) chat.removeAttribute('open');
}

// The chat's field sits in a shadow root, where the site's own search does not see that the reader is typing. Without
// this, "/" in a question opens that search and takes the rest of the words.
function keepTyping(event) {
  const typing = /^(INPUT|TEXTAREA)$/.test(event.composedPath()[0].tagName);
  if (typing && event.key !== 'Escape' && !event.metaKey && !event.ctrlKey) event.stopPropagation();
}

export function showQuestions(path) {
  const page = path.slice(base.length - 1).replace(/(\.html|\/)$/, '') || '/';
  chat?.setAttribute('suggestions', JSON.stringify(QUESTIONS[page] ?? QUESTIONS['/']));
}

export function mountChat(site) {
  ({ base, router } = site);
  chat = document.createElement('aiconnect-chat');
  const attributes = {
    class: 'ask-chat',
    variant: 'panel',
    'hide-launcher': '',
    heading: 'Ask the guides',
    intro: 'Ask anything about this library',
    placeholder: 'Type your question',
    system: SYSTEM,
    'tool-labels': JSON.stringify({ [SEARCH.name]: 'Reading the guides' }),
    guards: JSON.stringify({ allowedLinkHosts: LINK_HOSTS, safeAnswer: HELD_BACK }),
    credit: '',
    'site-key': SITE_KEY,
    'data-elements-src': `${DIST}/aiconnect-elements.js`,
  };
  for (const [name, value] of Object.entries(attributes)) chat.setAttribute(name, value);
  chat.style.setProperty('--ask-figure', `url("${drawing(0.72)}")`);
  chat.tools = tools;
  chat.addEventListener('keydown', keepTyping);
  chat.addEventListener('click', followLink);
  chat.addEventListener('aiconnect-toggle', async ({ detail }) => {
    chatOpen.value = detail.open;
    if (detail.open) return;
    // The button that opens the chat is back, and the keyboard goes back to it.
    await nextTick();
    document.querySelector('.ask-button, .ask-bar')?.focus({ preventScroll: true });
  });
  showQuestions(location.pathname);
  document.body.append(chat);
  customElements.whenDefined(chat.localName).then(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(panelStyle);
    chat.shadowRoot.adoptedStyleSheets.push(sheet);
  });

  const loader = document.createElement('script');
  loader.src = `${DIST}/aiconnect-loader.js`;
  loader.integrity = LOADER_HASH;
  loader.crossOrigin = 'anonymous';
  loader.addEventListener('error', () => {
    blocked = true;
  });
  document.head.append(loader);
}

/** Fetches the chat as the reader reaches for its button, so it opens at once on the press. */
export function prepareChat() {
  if (document.querySelector('link[data-ask]')) return;
  const link = document.createElement('link');
  Object.assign(link, { rel: 'preload', as: 'script', href: chat.dataset.elementsSrc });
  link.dataset.ask = '';
  document.head.append(link);
}

/** Opens the chat, or the site's own search for a reader whose network or browser blocks the chat's script. */
export async function openChat() {
  if (blocked) {
    document.querySelector('.VPNavBarSearch button')?.click();
    return;
  }
  // Taking the attribute off first lets a press try again after a load that failed.
  chat.removeAttribute('open');
  chat.setAttribute('open', '');
  await customElements.whenDefined(chat.localName);
  chatOpen.value = chat.hasAttribute('open');
  // On a phone the keyboard would cover the sample questions.
  if (matchMedia('(pointer: fine)').matches) (await inPanel('textarea'))?.focus();
}

/**
 * Opens the chat with a question typed in. The reader sends it: the free answers are only for a person who used the
 * panel, and its note on where a question goes comes first.
 */
export async function writeQuestion(question) {
  await openChat();
  if (blocked) return;
  const field = await inPanel('textarea');
  if (!field) return;
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(field, question);
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.focus();
}

// The panel draws itself some time after it opens.
async function inPanel(selector) {
  for (let tries = 0; tries < 60; tries += 1) {
    const found = chat.shadowRoot?.querySelector(selector);
    if (found) return found;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return undefined;
}
