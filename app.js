const catalog = Array.isArray(window.PAPER_CATALOG) ? window.PAPER_CATALOG : [];
const search = document.querySelector('#search');
const catalogElement = document.querySelector('#catalog');
const countElement = document.querySelector('#result-count');
const clearButton = document.querySelector('#clear');
const template = document.querySelector('#paper-template');
const areaIndex = document.querySelector('#area-index');
const areaFilter = document.querySelector('#area-filter');
const typeFilter = document.querySelector('#type-filter');

const causalCollection = 'Causal inference';
const unclassifiedDataType = 'Other / not yet classified';
const causalFoundations = 'Foundations and Methods';
const twoSampleCollection = 'Two-sample inference with censored data';
// Also list methods that directly compare two groups with censored survival outcomes.
const twoSamplePaperIds = new Set(['40', '42', '52', '69', '70', '71', '156', '199', '206', '210']);

const clusteredCollection = 'Clustered right-censored data';
const insufficientFollowUpCollection = 'Insufficient follow-up (mixture cure models)';

function paperCollections(paper) {
  const collections = new Set([paper.primaryCategory || paper.area]);
  if (twoSamplePaperIds.has(String(paper.id))) collections.add(twoSampleCollection);
  if (paper.dataType === clusteredCollection) collections.add(clusteredCollection);
  if (paper.dataType === insufficientFollowUpCollection || String(paper.id) === '162') {
    collections.add(insufficientFollowUpCollection);
  }
  return [...collections];
}

const collectionKeywords = {
  'Chien-Lin Su and collaborators': 'recurrent events · pseudo-observations · doubly robust estimation',
  [insufficientFollowUpCollection]: 'mixture cure models · sufficient follow-up · cure rate estimation',
  [clusteredCollection]: 'paired survival data · within-cluster correlation · fixed-time survival comparisons',
  [causalCollection]: 'propensity scores · marginal structural models · g-formula',
  'Clinical infectious diseases': 'antiviral therapy · COVID-19 · clinical trials',
  'Clinical oncology': 'immunotherapy · long-term survival · treatment outcomes',
  'Clinical trial design and analysis': 'superiority · equivalence · noninferiority',
  'Censored extremes': 'extreme-value inference · tail behavior · censoring',
  'Cluster analysis': 'unsupervised learning · heterogeneous populations',
  'Competing risks': 'subdistribution hazards · multiple event types',
  'Correlated data analysis': 'repeated measures · dependent outcomes',
  'Cure models and long-term survival': 'cure fraction · immune proportion · long-term survivors',
  'Censoring and survival-data methods': 'Kaplan–Meier · data reconstruction · censoring',
  'Current-status data methods': 'single examination · current status · NPMLE',
  'Interval-censored data methods': 'event-time intervals · visit schedules',
  'Ingrid Van Keilegom and collaborators': 'cure models · nonparametric estimation · insufficient follow-up',
  'Log-rank tests and weighting': 'log-rank test · weighting · covariate adjustment',
  'Machine learning': 'kernel methods · statistical learning · fairness',
  'Missing-data methods': 'missing covariates · incomplete observation · regression',
  'Noninferiority and equivalence trials': 'noninferiority margin · equivalence testing',
  'Nonparametric methods': 'distribution-free · association tests · Kendall’s tau',
  'Nonproportional hazards': 'time-varying effects · hazard ratios',
  'Prognostic model evaluation': 'C-index · concordance · discrimination',
  'Regression models for survival data': 'covariates · censored survival time · regression',
  'Recurrent events and HF-ACTION': 'recurrent hospitalizations · terminal events · causal estimands · heart failure',
  'Recurrent-event methods': 'recurrent events · terminal events · gap times · mean cumulative function',
  'Sample size and power for survival trials': 'sample size · statistical power · time-to-event outcomes',
  'Semiparametric methods': 'efficiency · flexible baseline functions',
  'Statistical prediction': 'predictor selection · prediction performance',
  'Survival prediction and model assessment': 'ROC curves · Brier score · risk prediction',
  "Strawderman's papers": 'causal inference · censoring martingales · survivor functions',
  'Treatment effects in survival studies': 'restricted mean survival time · treatment effects',
  'Tsiatis and collaborators': 'semiparametric inference · covariate adjustment · event-time models',
  [twoSampleCollection]: 'two-sample comparisons · censored data · survival distributions',
  'Tumor-incidence data methods': 'carcinogenesis · tumor occurrence · animal studies',
  'Vansteelandt and collaborators': 'doubly robust inference · high-dimensional confounding · efficient influence functions',
  'Ye and Shao': 'covariate adjustment · randomized trials · survival and recurrent events',
};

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
    .replace(/\bclusters?\b/g, 'clustered')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .split(/\s+/)
    .filter(word => word.length > 1);
}
function paperSearchText(paper) {
  const collections = paperCollections(paper);
  return [
    paper.title, paper.authors, paper.journal, paper.url, paper.summary,
    paper.area, paper.dataType, paper.collectionSection, ...collections,
    ...collections.map(collection => collectionKeywords[collection]),
    collectionKeywords[paper.collectionSection],
    ...paper.topics.map(topic => `${topic.english} ${topic.chinese}`),
    paper.dataType === clusteredCollection ? '群集資料 群聚資料 成對資料 群集右設限資料' : '',
  ].join(' ');
}

function matches(paper, query) {
  if (!query.trim()) return true;
  const phrase = normalized(query);
  const text = paperSearchText(paper);
  if (phrase && normalized(text).includes(phrase)) return true;
  const concepts = conceptAliases.filter(({ aliases }) => aliases.some(alias => normalized(alias) === phrase));
  if (concepts.some(({ topic }) => paper.topics.some(tag => tag.english === topic))) return true;
  const words = searchableWords(query);
  const available = new Set(searchableWords(text));
  return words.length > 0 && words.every(word =>
    available.has(word) || (word.length >= 4 && [...available].some(candidate => candidate.startsWith(word)))
  );
}
function makePaper(paper) {
  const fragment = template.content.cloneNode(true);
  fragment.querySelector('.paper-year').textContent = paper.year;
  fragment.querySelector('.paper-title').textContent = paper.title;
  fragment.querySelector('.authors').textContent = paper.authors;
  fragment.querySelector('.publication').textContent = paper.journal;
  fragment.querySelector('.classification').textContent = `Primary topic: ${paper.primaryCategory || paper.area}`;
  const link = fragment.querySelector('.paper-link');
  link.href = paper.url;
  const summary = fragment.querySelector('.summary');
  summary.textContent = paper.summary;
  const topics = fragment.querySelector('.topics');
  if ((paper.primaryCategory || paper.area) !== causalCollection || (paper.dataType && paper.dataType !== unclassifiedDataType)) {
    const dataTag = document.createElement('span');
    dataTag.className = 'topic data-tag';
    dataTag.textContent = paper.dataType || 'Unclassified';
    topics.append(dataTag);
  }
  paper.topics.forEach(topic => {
    const tag = document.createElement('span');
    tag.className = 'topic';
    tag.textContent = topic.english;
    topics.append(tag);
  });
  return fragment;
}

function addOption(select, value, label) {
  const option = document.createElement('option');
  option.value = value;
  option.textContent = label;
  select.append(option);
}

function updateTypeOptions() {
  const selectedArea = areaFilter.value;
  const selectedType = typeFilter.value;
  const source = selectedArea ? catalog.filter(paper => paperCollections(paper).includes(selectedArea)) : catalog;
  const types = [...new Set(source.map(paper => paper.dataType || 'Unclassified'))].sort((a, b) => a.localeCompare(b));
  typeFilter.replaceChildren();
  addOption(typeFilter, '', 'All classifications');
  types.forEach(type => addOption(typeFilter, type, type));
  typeFilter.value = types.includes(selectedType) ? selectedType : '';
}

function renderAreaIndex() {
  const selectedArea = areaFilter.value;
  const counts = new Map();
  catalog.forEach(paper => paperCollections(paper).forEach(category => {
    counts.set(category, (counts.get(category) || 0) + 1);
  }));
  areaIndex.replaceChildren();
  const entries = [['', 'All papers', catalog.length], ...[...counts.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([area, count]) => [area, area, count])];
  entries.forEach(([value, label, count]) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'area-chip';
    button.dataset.area = value;
    button.setAttribute('aria-pressed', String(value === selectedArea));
    button.innerHTML = `<span>${label}</span><strong>${count}</strong>`;
    button.addEventListener('click', () => {
      areaFilter.value = value;
      updateTypeOptions();
      render();
    });
    areaIndex.append(button);
  });
}

function buildBrowseControls() {
  const areas = [...new Set(catalog.flatMap(paperCollections))].sort((a, b) => a.localeCompare(b));
  areaFilter.replaceChildren();
  addOption(areaFilter, '', 'All collections');
  areas.forEach(area => addOption(areaFilter, area, area));
  updateTypeOptions();
}

function render() {
  const query = search.value;
  const selectedArea = areaFilter.value;
  const selectedType = typeFilter.value;
  const matchesFound = catalog.filter(paper => matches(paper, query)
    && (!selectedArea || paperCollections(paper).includes(selectedArea))
    && (!selectedType || (paper.dataType || 'Unclassified') === selectedType));
  clearButton.hidden = !query && !selectedArea && !selectedType;
  countElement.textContent = query || selectedArea || selectedType
    ? `${matchesFound.length} matching paper${matchesFound.length === 1 ? '' : 's'}`
    : `${catalog.length} papers`;
  areaIndex.style.display = query.trim() ? 'none' : '';
  renderAreaIndex();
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
    const categories = selectedArea ? [selectedArea] : paperCollections(paper);
    categories.forEach(category => {
      if (!grouped.has(category)) grouped.set(category, []);
      grouped.get(category).push(paper);
    });
  });
  [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b)).forEach(([area, papers]) => {
    const section = document.createElement('details'); section.className = 'area';
    section.open = Boolean(query.trim() || selectedArea || selectedType);
    const heading = document.createElement('summary'); heading.className = 'area-title';
    heading.innerHTML = `<span class="area-copy"><span class="area-name">${area}</span><small class="area-keywords">${collectionKeywords[area] || 'related research papers'}</small></span><span class="area-meta"><strong>${papers.length} papers</strong><em>Open</em></span>`;
    section.append(heading);
    const byGroup = new Map();
    papers.forEach(paper => {
      const dataType = paper.dataType || unclassifiedDataType;
      const defaultGroup = area === causalCollection && dataType === unclassifiedDataType ? causalFoundations : dataType;
      const groupName = paper.collectionSection || defaultGroup;
      if (!byGroup.has(groupName)) byGroup.set(groupName, []);
      byGroup.get(groupName).push(paper);
    });
    [...byGroup.entries()].sort(([a], [b]) => {
      return Number(b === causalFoundations) - Number(a === causalFoundations) || a.localeCompare(b);
    }).forEach(([groupName, groupedPapers]) => {
      const group = document.createElement('section'); group.className = 'data-type';
      const subheading = document.createElement('h3'); subheading.className = 'data-type-title'; subheading.textContent = groupName;
      group.append(subheading);
      const keywords = collectionKeywords[groupName];
      if (keywords) {
        const topicLine = document.createElement('small');
        topicLine.className = 'area-keywords';
        topicLine.textContent = keywords;
        group.append(topicLine);
      }
      groupedPapers.forEach(paper => group.append(makePaper(paper)));
      section.append(group);
    });
    catalogElement.append(section);
  });
}
buildBrowseControls();
search.addEventListener('input', render);
search.addEventListener('keydown', event => {
  if (event.key === 'Enter') {
    event.preventDefault();
    countElement.scrollIntoView({ block: 'start' });
  }
});
areaFilter.addEventListener('change', () => { updateTypeOptions(); render(); });
typeFilter.addEventListener('change', render);
clearButton.addEventListener('click', () => { search.value = ''; areaFilter.value = ''; updateTypeOptions(); render(); search.focus(); });
document.querySelectorAll('.suggestion').forEach(button => button.addEventListener('click', () => { search.value = button.dataset.query; render(); search.focus(); }));
document.addEventListener('keydown', event => { if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); search.focus(); } });
render();
