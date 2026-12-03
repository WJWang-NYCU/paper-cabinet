const catalog = Array.isArray(window.PAPER_CATALOG) ? window.PAPER_CATALOG : [];
const search = document.querySelector('#search');
const catalogElement = document.querySelector('#catalog');
const countElement = document.querySelector('#result-count');
const clearButton = document.querySelector('#clear');
const template = document.querySelector('#paper-template');

const conceptAliases = [
  { topic: 'Current status data', aliases: ['current status', '現況資料', '只檢查一次', '一次檢查', '單次檢查', '每人一次', '當時有沒有發病', '只知道當時', 'examined once', 'single examination'] },
  { topic: 'Interval censoring', aliases: ['interval censoring', 'interval-censored', '區間設限', '兩次回診之間發病', '兩次檢查之間', '兩次看診之間', 'between visits', 'between examinations'] },
  { topic: 'Survival analysis', aliases: ['survival analysis', '存活分析', '生存分析', '事件時間', '發病時間', 'censoring', '設限'] },
  { topic: 'Semiparametric inference', aliases: ['semiparametric', '半參數', 'efficiency bound', '效率界'] },
  { topic: 'Nonparametric inference', aliases: ['nonparametric', '無母數', 'npmle', 'isotonic', '單調'] },
];

function normalized(value) { return String(value || '').toLowerCase().replace(/[\s\-–—_.,;:()]/g, ''); }
function searchableWords(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[‐‑–—-]/g, ' ')
    .replace(/censor(?:ed|ing)?/g, 'censor')
    .replace(/analyses/g, 'analysis')
    .replace(/\bdata\b/g, 'data')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(word => word.length > 1);
}
function activeConcepts(query) {
  const text = String(query).toLowerCase();
  return conceptAliases.filter(({ aliases }) => aliases.some(alias => text.includes(alias))).map(({ topic }) => topic);
}
function paperText(paper) {
  return normalized([paper.title, paper.authors, paper.journal, paper.summary, paper.area, ...paper.topics.map(topic => `${topic.english} ${topic.chinese}`)].join(' '));
}
function paperWords(paper) {
  return new Set(searchableWords([paper.title, paper.authors, paper.journal, paper.summary, paper.area, paper.dataType, ...paper.topics.map(topic => `${topic.english} ${topic.chinese}`)].join(' ')));
}
function wordMatches(words, queryWord) {
  return [...words].some(word => word === queryWord || word.startsWith(queryWord) || queryWord.startsWith(word));
}
function matches(paper, query) {
  if (!query.trim()) return true;
  const direct = paperText(paper).includes(normalized(query));
  const concepts = activeConcepts(query);
  const words = searchableWords(query);
  const flexibleTextMatch = words.length > 0 && words.every(word => wordMatches(paperWords(paper), word));
  return direct || flexibleTextMatch || concepts.some(concept => paper.topics.some(topic => topic.english === concept));
}
function makePaper(paper) {
  const fragment = template.content.cloneNode(true);
  fragment.querySelector('.paper-year').textContent = paper.year;
  fragment.querySelector('.paper-title').textContent = paper.title;
  fragment.querySelector('.authors').textContent = paper.authors;
  fragment.querySelector('.publication').textContent = paper.journal;
  fragment.querySelector('.classification').textContent = `Filed under: ${paper.area} → ${paper.dataType || 'Unclassified'}`;
  const link = fragment.querySelector('.paper-link');
  link.href = paper.url;
  const summary = fragment.querySelector('.summary');
  summary.textContent = paper.summary;
  const topics = fragment.querySelector('.topics');
  paper.topics.forEach(topic => {
    const tag = document.createElement('span');
    tag.className = 'topic';
    tag.textContent = topic.english;
    topics.append(tag);
  });
  return fragment;
}
function render() {
  const query = search.value;
  const matchesFound = catalog.filter(paper => matches(paper, query));
  clearButton.hidden = !query;
  countElement.textContent = query ? `${matchesFound.length} matching paper${matchesFound.length === 1 ? '' : 's'}` : `${catalog.length} papers`;
  catalogElement.replaceChildren();
  if (!matchesFound.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'No papers found. Try an author, title word, journal, or a simpler research question.';
    catalogElement.append(empty);
    return;
  }
  const grouped = new Map();
  matchesFound.sort((a,b) => a.year - b.year || a.title.localeCompare(b.title)).forEach(paper => {
    if (!grouped.has(paper.area)) grouped.set(paper.area, []);
    grouped.get(paper.area).push(paper);
  });
  [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)).forEach(([area, papers]) => {
    const section = document.createElement('section'); section.className = 'area';
    const heading = document.createElement('h2'); heading.className = 'area-title'; heading.textContent = area;
    section.append(heading);
    const byDataType = new Map();
    papers.forEach(paper => {
      const dataType = paper.dataType || 'Other / not yet classified';
      if (!byDataType.has(dataType)) byDataType.set(dataType, []);
      byDataType.get(dataType).push(paper);
    });
    [...byDataType.entries()].sort(([a], [b]) => a.localeCompare(b)).forEach(([dataType, typedPapers]) => {
      const group = document.createElement('section'); group.className = 'data-type';
      const subheading = document.createElement('h3'); subheading.className = 'data-type-title'; subheading.textContent = dataType;
      group.append(subheading);
      typedPapers.forEach(paper => group.append(makePaper(paper)));
      section.append(group);
    });
    catalogElement.append(section);
  });
}
search.addEventListener('input', render);
clearButton.addEventListener('click', () => { search.value = ''; render(); search.focus(); });
document.querySelectorAll('.suggestion').forEach(button => button.addEventListener('click', () => { search.value = button.dataset.query; render(); search.focus(); }));
document.addEventListener('keydown', event => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); search.focus(); } });
render();
