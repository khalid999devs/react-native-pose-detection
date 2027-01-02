// Ranks the guides' sections for a question. The guides are small, so a plain word count in the page is enough and
// the site needs no search server. A rare word counts more than a common one, and a word in a title more than in text.

const RESULTS = 5;

// Words a question is full of and a guide is not about.
const FILLER = new Set(
  `a an and any are as at be can could did do does for from get gets got had has have how i if in into is it its
  just like make makes me my need not of on one or our out run should so than that the their them then there this to
  too up use using want was way we what when where which who why will with without work works would you your`.split(
    /\s+/,
  ),
);

// What readers call a thing, next to what the guides call it.
const ALSO = {
  arms: ['joints', 'include'],
  background: ['lifecycle'],
  black: ['blank'],
  hide: ['overlay', 'skeleton'],
  hot: ['heat', 'thermal'],
  logs: ['log', 'logging'],
  people: ['bodies', 'maxposes'],
  person: ['bodies', 'maxposes'],
  photo: ['image'],
  plank: ['hold', 'isometric'],
  setup: ['doctor', 'verify'],
  size: ['mb'],
  slow: ['rate'],
  slower: ['rate'],
  slowing: ['rate', 'crossings'],
  versions: ['requirements', 'supported'],
  big: ['size', 'mb'],
};

const wordsOf = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
// "squats" finds "squat", and "switching" finds "switch".
const stem = (word) => (word.length > 4 ? word.replace(/(ing|ed|es|s)$/, '') : word);

const hits = (words, wanted) =>
  words.filter((word) => word === wanted || (wanted.length > 3 && word.startsWith(wanted))).length;

export function searchSections(sections, question) {
  const asked = wordsOf(question).filter((word) => word.length > 1 && !FILLER.has(word));
  const wanted = [...new Set(asked.flatMap((word) => [word, ...(ALSO[word] ?? [])]).map(stem))];
  const read = sections.map((section) => ({
    section,
    title: wordsOf(`${section.page} ${section.title}`),
    text: wordsOf(section.text),
  }));
  const weights = wanted.map((word) => {
    const holding = read.filter(({ title, text }) => hits(title, word) || hits(text, word)).length;
    return Math.log(1 + read.length / (1 + holding));
  });
  const scoreOf = ({ title, text }) =>
    wanted.reduce((score, word, index) => {
      const inText = hits(text, word);
      const inTitle = hits(title, word) > 0 ? 1.5 : 0;
      return score + weights[index] * (inTitle + (2 * inText) / (inText + 1 + text.length / 200));
    }, 0);
  return read
    .map((entry) => ({ section: entry.section, score: scoreOf(entry) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, RESULTS)
    .map(({ section }) => section);
}

/**
 * The text with the event handlers taken out of its tags, and their names after it. The chat hides an answer that has
 * one, and a model copies what it reads.
 */
export function withoutHandlers(text) {
  const names = new Set();
  let out = '';
  let from = 0;
  for (const match of text.matchAll(/\s+(on[A-Z]\w*)=\{/g)) {
    if (match.index < from) continue;
    let end = match.index + match[0].length;
    for (let open = 1; open > 0 && end < text.length; end += 1) {
      if (text[end] === '{') open += 1;
      if (text[end] === '}') open -= 1;
    }
    out += text.slice(from, match.index);
    names.add(match[1]);
    from = end;
  }
  out += text.slice(from);
  return names.size ? `The code here also passes ${[...names].join(' and ')}.\n${out}` : out;
}
