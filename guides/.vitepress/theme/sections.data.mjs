// Splits the guides into sections at build time, so the chat's search reads the same text the pages show.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FENCE = /^(```|~~~)/;

// VitePress's own rule for a heading's anchor (@mdit-vue/shared, slugify), so each link lands on its section.
function slug(heading) {
  return heading
    .replace(/`/g, '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036F]/g, '')
    .replace(/[\s~`!@#$%^&*()\-_+=[\]{}|\\;:"'“”‘’<>,.?/]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/^(\d)/, '_$1')
    .toLowerCase();
}

function sectionsOf(source, url) {
  const body = source.replace(/^---\n[\s\S]*?\n---\n/, '');
  const sections = [];
  let fenced = false;
  let page = '';
  let current;
  for (const line of body.split('\n')) {
    if (FENCE.test(line.trim())) fenced = !fenced;
    const heading = fenced ? null : /^(#{1,3})\s+(.+)$/.exec(line);
    if (heading) {
      const title = heading[2].replace(/[`*]/g, '').trim();
      if (heading[1] === '#') page = title;
      current = {
        page,
        title,
        url: heading[1] === '#' ? url : `${url}#${slug(heading[2])}`,
        text: '',
      };
      sections.push(current);
    } else if (current) {
      current.text += `${line}\n`;
    }
  }
  return sections
    .map((section) => ({ ...section, text: section.text.trim() }))
    .filter((section) => section.text !== '');
}

const GUIDES = fileURLToPath(new URL('../../', import.meta.url));

function urlOf(file) {
  const page = path.relative(GUIDES, file).split(path.sep).join('/').replace(/\.md$/, '');
  return page === 'README' ? '/' : `/${page}`;
}

export default {
  watch: ['../../*.md', '../../reference/*.md'],
  load: (files) => files.flatMap((file) => sectionsOf(readFileSync(file, 'utf8'), urlOf(file))),
};
