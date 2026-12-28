// Ranks the guides' sections for a question. The guides are small, so a plain word count in the page is enough and
// the site needs no search server. A rare word counts more than a common one, and a word in a title more than in text.

const RESULTS = 5;

const wordsOf = (text) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

const hits = (words, wanted) =>
  words.filter((word) => word === wanted || (wanted.length > 3 && word.startsWith(wanted))).length;

export function searchSections(sections, question) {
  const wanted = [...new Set(wordsOf(question))].filter((word) => word.length > 1);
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
      const inTitle = hits(title, word) > 0 ? 3 : 0;
      return score + weights[index] * (inTitle + inText / (inText + 1 + text.length / 200));
    }, 0);
  return read
    .map((entry) => ({ section: entry.section, score: scoreOf(entry) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, RESULTS)
    .map(({ section }) => section);
}
