// The docs site, built from guides/ and published by .github/workflows/docs-site.yml. It imports
// nothing from VitePress, so no dependency is added: `npx vitepress@1.6.4 dev guides`. Links that
// leave guides/ are rewritten to GitHub, so they work in both places.

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const REPOSITORY = 'https://github.com/khalid999devs/react-native-pose-detection';
const SITE = 'https://khalid999devs.github.io/react-native-pose-detection/';
const AUTHOR = { name: 'Khalid Ahammed', url: 'https://khalidahammed.com' };
const RAW = 'https://raw.githubusercontent.com/khalid999devs/react-native-pose-detection/main/';
const IMAGE = `${SITE}cover.png`;

const BASE = '/react-native-pose-detection/';
const NAME = 'React Native Pose Detection';
// The exact package name first, because that is what people search for.
const HOME_TITLE = 'react-native-pose-detection: React Native and Expo docs';
const HOME_DESCRIPTION =
  'react-native-pose-detection adds real-time pose detection to React Native and Expo: 33 body ' +
  'landmarks, joint angles and rep counting on iOS and Android.';

/** Pages whose first paragraph is a poor search result. Not frontmatter, which GitHub renders. */
const DESCRIPTIONS = {
  'getting-started.md':
    'Add real-time pose detection to a React Native or Expo app: install, grant the camera, and see a ' +
    'tracked skeleton, then read landmarks and count reps.',
  'installation.md':
    'Install react-native-pose-detection with Expo or bare React Native: the config plugin, the model, ' +
    'camera permissions, EAS and release builds.',
  'performance.md':
    'How the frame rate follows each phone: profiles, the duty-cycle governor, heat, idle and Low Power ' +
    'Mode, the model sizes, and what each costs.',
  'triggers.md':
    'Count reps and detect positions natively: declarative angle and position conditions evaluated on ' +
    'the camera thread, one event per repetition.',
  'recipes.md':
    'What you can build with pose detection in React Native: rep counters, form checks, holds and ' +
    'jumps, with the trigger for each and its honest limits.',
  'data-delivery.md':
    'Read pose landmarks in JavaScript: a callback, batches, one frame on demand, or nothing at ' +
    'all, and what each costs per frame in React Native.',
  'troubleshooting.md':
    'Fixes for MODEL_NOT_FOUND, Expo Go, simulator crashes, no skeleton in Android release builds, ' +
    'MediaPipe pod errors and low frame rates.',
  'reference/trigger-schema.md':
    'Every trigger field in react-native-pose-detection: angle, position, visibility and velocity ' +
    'conditions, emit modes and validation rules.',
  'reference/events.md':
    'Every PoseCamera event: onPose, onTrigger, onReady, onError and the rest, with payloads, rates ' +
    'and error codes.',
  'reference/pose-camera.md':
    'Every PoseCamera prop and its default: camera, model delegate, overlay, triggers, data delivery ' +
    'and performance profile.',
  'reference/config-plugin.md':
    'The Expo config plugin options in app.json: pose model variant, camera permission text and what ' +
    'prebuild writes to each native project.',
  'comparison.md':
    'When to choose react-native-pose-detection and when not to, next to VisionCamera plugins, ExecuTorch, ' +
    'TensorFlow.js, QuickPose and PoseTracker, and common mistakes.',
  'camera-control.md':
    'Switch lenses, pause the camera, stop detection or hide the skeleton in React Native, and what the ' +
    'app lifecycle and front-camera mirroring do.',
  'updating.md':
    'Update react-native-pose-detection safely in an Expo or bare React Native app: the steps, what each ' +
    'version changes for a working app, and how to go back.',
  'files.md':
    'Get pose landmarks from a photo or a video file in React Native, or save a copy with the skeleton ' +
    'painted in: options, cost, cancelling and errors.',
  'reference/ref-methods.md':
    'Every PoseCamera ref method: switchCamera, pause, resume, stopDetection, getProfile, getState and ' +
    'snapshot, with what each promise resolves to.',
  'reference/functions.md':
    'Every function the package exports: detectOnImage, detectOnVideo, exportPose, camera permission, ' +
    'trigger validation, landmark accessors and logging.',
  'reference/types.md':
    'PoseFrame, the 33 joint names, the 12 joints with an angle, the Float32Array layout and the ' +
    'accessors that read it.',
  'reference/permissions.md':
    'Ask for the camera in React Native with useCameraPermission, and tell a refusal you can ask about ' +
    'again from one that needs Settings.',
  'reference/cli.md':
    'The fetch-model, doctor and clear-cache commands: install the pose model in a bare React Native app ' +
    'and check any install.',
};

/** Full search titles, without the site name after them, which search engines would cut off. */
const TITLES = {
  'triggers.md': 'Count reps with pose detection in React Native',
  'files.md': 'Pose detection on photos and video files in React Native',
  'performance.md': 'React Native pose detection: frame rate and performance',
  'recipes.md': 'What you can build with React Native pose detection',
  'data-delivery.md': 'Read pose landmarks from JavaScript in React Native',
  'comparison.md': 'Choosing a pose detection library for React Native',
};

/** A link out of guides/, as a GitHub URL for the same file, or null when it stays inside. */
function outside(href, relativePath) {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('#') || href.startsWith('/'))
    return null;
  const [target, anchor] = href.split('#');
  const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(relativePath), target));
  if (!resolved.startsWith('../')) return null;
  const file = path.posix.normalize(path.posix.join('guides', resolved));
  const kind = path.posix.extname(file) ? 'blob' : 'tree';
  return `${REPOSITORY}/${kind}/main/${file}${anchor ? `#${anchor}` : ''}`;
}

/** Rewrites links and images that leave guides/, by the source path VitePress passes in `env`. */
function repositoryLinks(md) {
  const rewrite = (token, attribute, env) => {
    const value = token.attrGet(attribute);
    // The only rewrite, README to index, stays in its folder, so relative links still resolve.
    const { relativePath } = env;
    if (!value || !relativePath) return;
    const url = outside(value, relativePath);
    if (!url) return;
    token.attrSet(
      attribute,
      attribute === 'src' ? url.replace(`${REPOSITORY}/blob/main/`, RAW) : url,
    );
  };
  md.core.ruler.after('inline', 'repository-links', (state) => {
    for (const block of state.tokens) {
      for (const token of block.children ?? []) {
        if (token.type === 'link_open') rewrite(token, 'href', state.env);
        if (token.type === 'image') rewrite(token, 'src', state.env);
      }
    }
  });
}

/** The first paragraph of prose after the title, as plain text: what a search result shows. */
function firstParagraph(source) {
  const body = source.replace(/^---[\s\S]*?---\n/, '');
  const lines = body.split('\n');
  const paragraph = [];
  let fenced = false;
  for (const line of lines) {
    if (line.startsWith('```')) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    const text = line.trim();
    // Headings, tables, HTML, quotes, images and list items are not prose; text opening in bold is.
    const prose = text !== '' && !/^(#|\||<|>|!\[|[-*+] |\d+\. )/.test(text);
    if (prose) paragraph.push(text);
    else if (paragraph.length > 0) break;
  }
  const plain = paragraph
    .join(' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (plain.length <= 160) return plain;
  const cut = plain.slice(0, 157);
  return `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

/** The page's own URL on the site, without `.md` or a trailing `index`. */
function pageUrl(relativePath) {
  return SITE + relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '');
}

/** Opens `llms.txt`, above the list of pages. Keep it in step with guides/comparison.md. */
const SUMMARY = `# react-native-pose-detection

> A React Native and Expo library for real-time human pose detection on iOS and Android. One
> component opens the camera, finds 33 body landmarks with MediaPipe and draws the skeleton in
> native code. It also measures joint angles, counts reps, and reads photos and video files.

- Install: \`npx expo install react-native-pose-detection\`. MIT licensed, with no account, key or paid tier.
- Needs Expo SDK 56 or later, or bare React Native 0.85 or later with the \`expo\` package. iOS 16.4 or later,
  and Android 9 or later for detection.
- Needs a development build. It does not run in Expo Go or on the web.
- It opens the camera itself, so it is not a VisionCamera plugin and cannot share the camera with one.
- The camera view follows one person. It does not record video or take pictures.

Every page below is plain Markdown.
`;

/** Every guide as Markdown beside its HTML page, and `llms.txt` listing them in sidebar order. */
function writeMarkdown({ srcDir, outDir, pages, site }) {
  const described = {};
  for (const page of pages) {
    const source = readFileSync(path.join(srcDir, page), 'utf8');
    const name = page.replace(/^README\.md$/, 'index.md');
    // Absolute links, since a tool that fetched one page has no folder to resolve them in.
    const markdown = source.replace(/\]\(([^)\s]+)\)/g, (link, href) => {
      if (outside(href, page)) return `](${outside(href, page)})`;
      if (!/^[^:#]+\.md(#|$)/.test(href)) return link;
      return `](${new URL(href, SITE + page)})`;
    });
    const file = path.join(outDir, name);
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, markdown);
    described[`/${name.replace(/\.md$/, '')}`] = DESCRIPTIONS[page] ?? firstParagraph(source);
  }
  const lists = site.themeConfig.sidebar.map(({ text, items }) => {
    const lines = items.map(
      (item) => `- [${item.text}](${SITE}${item.link.slice(1)}.md): ${described[item.link]}`,
    );
    return `## ${text}\n\n${lines.join('\n')}\n`;
  });
  writeFileSync(path.join(outDir, 'llms.txt'), [SUMMARY, ...lists].join('\n'));
}

const LANGUAGES = {
  bash: 'Terminal',
  sh: 'Terminal',
  ts: 'TypeScript',
  tsx: 'TSX',
  json: 'JSON',
  xml: 'XML',
  groovy: 'Gradle',
  kotlin: 'Kotlin',
  swift: 'Swift',
  ruby: 'Ruby',
  markdown: 'Markdown',
  text: 'Text',
};

/** Names a code block's language in full. */
function languageNames(md) {
  const { fence } = md.renderer.rules;
  md.renderer.rules.fence = (...args) =>
    fence(...args).replace(
      /(<span class="lang">)(\w+)/,
      (all, tag, id) => tag + (LANGUAGES[id] ?? id),
    );
}

/** The package as structured data, for search engines. */
function aboutPackage(description) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'SoftwareSourceCode',
    name: 'react-native-pose-detection',
    description,
    url: SITE,
    image: IMAGE,
    author: { '@type': 'Person', ...AUTHOR },
    codeRepository: REPOSITORY,
    programmingLanguage: ['TypeScript', 'Swift', 'Kotlin'],
    runtimePlatform: 'React Native',
    license: 'https://opensource.org/license/mit',
    sameAs: 'https://www.npmjs.com/package/react-native-pose-detection',
  });
}

/** The search box and its index, fetched once a page is idle. They would otherwise wait for the first press. */
function prefetchSearch({ outDir }) {
  const links = readdirSync(path.join(outDir, 'assets/chunks'))
    .filter((file) => /^(VPLocalSearchBox|@localSearchIndexroot)\./.test(file))
    .map(
      (file) => `<link rel="prefetch" as="script" crossorigin href="${BASE}assets/chunks/${file}">`,
    );
  if (links.length !== 2)
    throw new Error(`The search chunks have new names: found ${links.length} of 2`);
  for (const file of readdirSync(outDir, { recursive: true })) {
    if (!file.endsWith('.html')) continue;
    const page = path.join(outDir, file);
    writeFileSync(page, readFileSync(page, 'utf8').replace('</head>', `${links.join('')}</head>`));
  }
}

export default {
  title: NAME,
  titleTemplate: `:title · ${NAME}`,
  description: HOME_DESCRIPTION,
  lang: 'en-US',
  base: BASE,
  cleanUrls: true,
  lastUpdated: true,
  // The guides index is the home page, so the site and the GitHub folder open on the same page.
  rewrites: { 'README.md': 'index.md' },
  sitemap: { hostname: SITE },

  head: [
    [
      'meta',
      { name: 'google-site-verification', content: 'a4I3azigiyEuCmLprLB-DcH2DT_7onAR-fMiwVkEJzU' },
    ],
    ['link', { rel: 'icon', type: 'image/svg+xml', href: `${BASE}icon.svg` }],
    ['meta', { name: 'theme-color', content: '#0B1220' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:site_name', content: NAME }],
    ['meta', { property: 'og:image', content: IMAGE }],
    ['meta', { property: 'og:image:width', content: '1200' }],
    ['meta', { property: 'og:image:height', content: '630' }],
    [
      'meta',
      {
        property: 'og:image:alt',
        content: 'A phone counting squats with the skeleton drawn on the person',
      },
    ],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
    ['meta', { name: 'twitter:image', content: IMAGE }],
  ],

  markdown: {
    codeCopyButtonTitle: 'Copy the code',
    config: (md) => {
      repositoryLinks(md);
      languageNames(md);
      // theme/Home.vue is the site's first page. This one is the same index for GitHub.
      md.core.ruler.push('home', (state) => {
        if (/^(README|index)\.md$/.test(state.env.relativePath ?? '')) state.tokens = [];
      });
    },
  },

  transformPageData(pageData, { siteConfig }) {
    if (pageData.relativePath === 'index.md') {
      pageData.title = HOME_TITLE;
      pageData.titleTemplate = false;
      pageData.description = HOME_DESCRIPTION;
      pageData.frontmatter.layout = 'home';
      return;
    }
    if (TITLES[pageData.relativePath]) {
      pageData.title = TITLES[pageData.relativePath];
      pageData.titleTemplate = false;
    }
    if (pageData.frontmatter.description) return;
    if (DESCRIPTIONS[pageData.relativePath]) {
      pageData.description = DESCRIPTIONS[pageData.relativePath];
      return;
    }
    const source = readFileSync(path.join(siteConfig.srcDir, pageData.filePath), 'utf8');
    const description = firstParagraph(source);
    if (description) pageData.description = description;
  },

  transformHead({ pageData, title, description }) {
    const url = pageUrl(pageData.relativePath);
    return [
      ['link', { rel: 'canonical', href: url }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:title', content: title }],
      ['meta', { property: 'og:description', content: description }],
      ['meta', { name: 'twitter:title', content: title }],
      ['meta', { name: 'twitter:description', content: description }],
      ['link', { rel: 'alternate', type: 'text/markdown', href: SITE + pageData.relativePath }],
      ...(url === SITE
        ? [['script', { type: 'application/ld+json' }, aboutPackage(description)]]
        : []),
    ];
  },

  buildEnd(site) {
    writeMarkdown(site);
    prefetchSearch(site);
  },

  themeConfig: {
    siteTitle: NAME,
    search: { provider: 'local' },
    nav: [
      { text: 'Get started', link: '/getting-started' },
      { text: 'Reference', link: '/reference/pose-camera' },
      { component: 'NpmLink' },
    ],
    sidebar: [
      {
        text: 'Start here',
        items: [
          { text: 'Getting started', link: '/getting-started' },
          { text: 'Installation', link: '/installation' },
          { text: 'Camera control', link: '/camera-control' },
          { text: 'Triggers', link: '/triggers' },
          { text: 'Data delivery', link: '/data-delivery' },
        ],
      },
      {
        text: 'Going further',
        items: [
          { text: 'Photos and video files', link: '/files' },
          { text: 'What you can build', link: '/recipes' },
          { text: 'Compared with other libraries', link: '/comparison' },
          { text: 'Performance', link: '/performance' },
          { text: 'Troubleshooting', link: '/troubleshooting' },
          { text: 'Updating', link: '/updating' },
        ],
      },
      {
        text: 'API reference',
        items: [
          { text: 'PoseCamera props', link: '/reference/pose-camera' },
          { text: 'Events', link: '/reference/events' },
          { text: 'Ref methods', link: '/reference/ref-methods' },
          { text: 'Functions', link: '/reference/functions' },
          { text: 'Types', link: '/reference/types' },
          { text: 'Trigger schema', link: '/reference/trigger-schema' },
          { text: 'Camera permission', link: '/reference/permissions' },
          { text: 'Config plugin', link: '/reference/config-plugin' },
          { text: 'CLI', link: '/reference/cli' },
        ],
      },
    ],
    socialLinks: [{ icon: 'github', link: REPOSITORY }],
    editLink: {
      pattern: `${REPOSITORY}/edit/main/guides/:path`,
      text: 'Edit this page on GitHub',
    },
    footer: {
      message:
        '<span>MIT licensed</span><span>Developed with ' +
        '<svg class="heart" role="img" aria-label="love" viewBox="0 0 24 24" width="16" height="16"><path d="M12 20.5S3.5 15.4 3.5 9.3A4.6 4.6 0 0 1 12 6.8a4.6 4.6 0 0 1 8.5 2.5c0 6.1-8.5 11.2-8.5 11.2z"/></svg>' +
        ` by <a href="${AUTHOR.url}" target="_blank" rel="noopener">${AUTHOR.name}</a></span>`,
    },
  },
};
