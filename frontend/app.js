const pages = {
  overview: ['Executive Overview', 'Explore recorded funding across the Indian startup ecosystem.'],
  startups: ['Startup Ecosystem', 'Compare funded companies, industries and cities.'],
  funding: ['Funding Intelligence', 'Track deal activity by period and funding stage.'],
  industries: ['Industry Intelligence', 'Compare sector funding, market share and growth.'],
  investors: ['Investor Intelligence', 'Explore portfolios, activity and co-investment.'],
  geography: ['Geographic Intelligence', 'Compare funding and startup activity across cities.'],
  explorer: ['Startup Explorer', 'Find a startup and review its recorded funding rounds.'],
  olap: ['OLAP Analytics', 'Group, drill into and filter funding across multiple dimensions.'],
  insights: ['AI Insights', 'Browse rule-based insights from the historical dataset.'],
  forecast: ['Funding Forecast', 'Explore the linear projection from the last observed year.'],
  reports: ['Reports & Export', 'Download the executive report and the underlying summary.'],
  evaluator: ['Startup Evaluator', 'Assess venture potential and find investors using historical activity.'],
};

const theme = document.querySelector('#theme');
const themeRoot = document.documentElement;
theme.value = themeRoot.dataset.theme ?? 'system';
theme.addEventListener('change', () => {
  if (theme.value === 'system') delete themeRoot.dataset.theme;
  else themeRoot.dataset.theme = theme.value;
  try {
    if (theme.value === 'system') localStorage.removeItem('venturelens-theme');
    else localStorage.setItem('venturelens-theme', theme.value);
  } catch {
    // The selected appearance remains active for this visit.
  }
});

const main = document.querySelector('main');
const nav = document.querySelector('nav');
const cache = new Map();
const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 2,
});

function node(tag, text, className) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (className) element.className = className;
  return element;
}

function label(key) {
  return key.replaceAll('_', ' ').replace(/^./, first => first.toUpperCase());
}

function format(value, key = '') {
  if (value == null) return '—';
  if (typeof value !== 'number') return String(value);
  if (/year$/.test(key)) return String(value);
  if (/funding|amount|revenue/.test(key) && !/rounds|growth|change|count|readiness|period/.test(key)) {
    return dollars.format(value);
  }
  if (/percent|pct/.test(key)) return `${number.format(value)}%`;
  return number.format(value);
}

function data(name, extension = 'json') {
  const path = `./data/${name}.${extension}`;
  if (!cache.has(path)) {
    cache.set(path, fetch(path).then(response => {
      if (!response.ok) throw new Error(`Could not load ${name}`);
      return extension === 'json' ? response.json() : response.text();
    }).catch(error => {
      cache.delete(path);
      throw error;
    }));
  }
  return cache.get(path);
}

function card(title, ...items) {
  const section = node('section', undefined, 'card');
  if (title) section.append(node('h2', title));
  section.append(...items);
  return section;
}

function metrics(entries) {
  const grid = node('div', undefined, 'grid metrics');
  for (const [title, value] of entries) {
    grid.append(card(null, node('span', title, 'muted'), node('strong', value, 'metric')));
  }
  return grid;
}

function table(rows) {
  if (!rows?.length) return node('p', 'No records match your selection.', 'muted');
  const wrap = node('div', undefined, 'table-wrap');
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', 'Data table');
  const result = node('table');
  const columns = Object.keys(rows[0]);
  const heading = result.createTHead().insertRow();
  for (const key of columns) heading.append(node('th', label(key)));
  const body = result.createTBody();
  for (const row of rows) {
    const line = body.insertRow();
    for (const key of columns) line.append(node('td', format(row[key], key)));
  }
  wrap.append(result);
  return wrap;
}

function bars(rows, category, metric) {
  const chart = node('div', undefined, 'bars');
  if (!rows.length) return node('p', 'No chart data available.', 'muted');
  const max = Math.max(...rows.map(row => Math.abs(row[metric])), 1);
  for (const row of rows) {
    const bar = node('div');
    const caption = node('div', undefined, 'bar-label');
    caption.append(node('span', row[category]), node('strong', format(row[metric], metric)));
    const track = node('div', undefined, 'track');
    const fill = node('div', undefined, 'fill');
    fill.style.width = `${100 * Math.abs(row[metric]) / max}%`;
    track.append(fill);
    bar.append(caption, track);
    chart.append(bar);
  }
  return chart;
}

function field(title, options, selected, change) {
  const wrapper = node('label', title);
  const control = node('select');
  for (const option of options) control.append(new Option(option));
  control.value = selected;
  control.addEventListener('change', () => change(control.value));
  wrapper.append(control);
  return wrapper;
}

function details(title, content) {
  const section = node('details');
  section.append(node('summary', title), content);
  return section;
}

function queryView(payload) {
  const entries = Object.entries(payload);
  const result = node('div');
  const display = key => {
    const values = payload[key];
    const rows = Array.isArray(values) ? values : [values];
    const columns = Object.keys(rows[0] ?? {});
    const category = columns.find(column => /(_name|year|city|funding_type)$/.test(column));
    const metric = columns.find(column => /^(total_funding|funding_rounds|investments_count|startup_count)$/.test(column));
    const chart = category && metric ? card('First 12 records', bars(rows.slice(0, 12), category, metric)) : null;
    result.replaceChildren(...[chart, card(label(key), table(rows))].filter(Boolean));
  };
  result.replaceChildren();
  display(entries[0][0]);
  return [card(null, field('Dataset', entries.map(([key]) => label(key)), label(entries[0][0]),
    selected => display(entries.find(([key]) => label(key) === selected)[0]))), result];
}

async function overview() {
  const value = await data('overview');
  const grid = node('div', undefined, 'grid');
  const years = value.funding_by_year.map(row => row.funding_year);
  const trend = node('div');
  const change = year => trend.replaceChildren(bars(value.funding_by_year.filter(
    row => year === 'All years' || String(row.funding_year) === year
  ), 'funding_year', 'total_funding'));
  change('All years');
  grid.append(
    card('Funding by year', field('Year', ['All years', ...years], 'All years', change), trend),
    card('Funding by type', bars(value.funding_by_type.slice(0, 8), 'funding_type', 'total_funding')),
    card('Top industries', bars(value.top_industries.slice(0, 7), 'industry_name', 'total_funding')),
    card('Leading startup hubs', bars(value.top_cities.slice(0, 7), 'city', 'total_funding'))
  );
  return [metrics([
    ['Total funding', dollars.format(value.total_funding.total_funding)],
    ['Startups', number.format(value.total_startups.total_startups)],
    ['Investors', number.format(value.total_investors.total_investors)],
    ['Funding rounds', number.format(value.total_funding_rounds.total_funding_rounds)],
  ]), grid, card('Top funded startups', table(value.top_startups))];
}

async function explorer() {
  const { startups, history } = await data('explorer');
  const search = node('input');
  search.type = 'search';
  search.placeholder = 'Search by name';
  const searchLabel = node('label', 'Startup name');
  searchLabel.append(search);
  const filters = {};
  const result = node('div');
  const controls = node('div', undefined, 'controls');
  controls.append(searchLabel);
  for (const key of ['industry_name', 'city']) {
    const choices = [...new Set(startups.map(row => row[key]).filter(Boolean))].sort();
    const title = key === 'city' ? 'City' : 'Industry';
    controls.append(field(title, ['All', ...choices], 'All', value => {
      filters[key] = value;
      update();
    }));
  }
  function update() {
    const filtered = startups.filter(row => row.startup_name.toLowerCase().includes(search.value.trim().toLowerCase()) &&
      Object.entries(filters).every(([key, value]) => value === 'All' || row[key] === value));
    const panel = node('div');
    const names = [...new Set(filtered.map(row => row.startup_name))];
    if (names.length) {
      const show = name => panel.replaceChildren(table(history[name]));
      panel.replaceChildren(table(history[names[0]]));
      result.replaceChildren(card('Funding history', field('Startup', names, names[0], show), panel),
        card('Matching startups', table(filtered)));
    } else result.replaceChildren(card('Matching startups', table([])));
  }
  search.addEventListener('input', update);
  update();
  return [card(null, controls), result];
}

async function forecast() {
  const forecasts = await data('forecast');
  const result = node('div');
  function update(years) {
    const estimate = forecasts[years];
    if (estimate.status !== 'Success') {
      result.replaceChildren(node('p', estimate.message));
      return;
    }
    const rows = Object.values(forecasts).slice(0, Number(years)).map(row => ({
      year: row.forecast_year, projected_funding: row.forecast_funding,
    }));
    result.replaceChildren(metrics([
      ['Last observed year', String(estimate.latest_year)],
      ['Last observed funding', dollars.format(estimate.latest_funding)],
      [`Projected funding · ${estimate.forecast_year}`, dollars.format(estimate.forecast_funding)],
      ['Change from last observed year', format(estimate.projected_change_percent, 'percent')],
    ]), card('Projected funding by year', bars(rows, 'year', 'projected_funding'), table(rows)));
  }
  update('3');
  return [card(null, field('Years to project', [1, 2, 3, 4, 5], '3', update)), result];
}

async function olap() {
  const { cube, ...aggregates } = await data('olap');
  const panel = node('div');
  const operations = ['Roll-up', 'Drill-down', 'Slice', 'Dice', 'Pivot'];
  function change(mode) {
    if (mode === 'Slice' || mode === 'Dice') {
      const controls = node('div', undefined, 'controls');
      const result = node('div');
      const selected = {};
      const update = () => {
        const rows = cube.filter(row => Object.entries(selected).every(
          ([key, value]) => value === 'All' || String(row[key]) === value
        ));
        result.replaceChildren(table(rows));
      };
      const keys = ['industry_name', 'city', 'funding_year'];
      const selectDimension = key => {
        const options = [...new Set(cube.map(row => row[key]))].sort();
        return field(label(key), ['All', ...options], 'All', value => {
          selected[key] = value;
          update();
        });
      };
      if (mode === 'Slice') {
        const dimension = node('div');
        const select = key => {
          for (const active of Object.keys(selected)) delete selected[active];
          dimension.replaceChildren(selectDimension(key));
          update();
        };
        controls.append(field('Dimension', keys, keys[0], select), dimension);
        select(keys[0]);
      } else {
        controls.append(...keys.map(selectDimension));
        update();
      }
      panel.replaceChildren(card(mode, controls, result));
      return;
    }
    const prefix = { 'Roll-up': 'rollup', 'Drill-down': 'drilldown', Pivot: 'pivot' }[mode];
    const available = Object.fromEntries(Object.entries(aggregates).filter(([key]) => key.includes(prefix)));
    panel.replaceChildren(...queryView(available));
  }
  change(operations[0]);
  return [card(null, field('Operation', operations, operations[0], change)), panel];
}

async function insights() {
  const { sections, answers } = await data('insights');
  const input = node('input');
  input.name = 'question';
  input.required = true;
  input.placeholder = 'e.g. Which sectors attract funding?';
  const prompt = node('label', 'Ask about funding, startups, industries or investors');
  prompt.append(input);
  const form = node('form', undefined, 'controls');
  form.append(prompt, node('button', 'Ask'));
  const response = node('div');
  response.setAttribute('aria-live', 'polite');
  form.addEventListener('submit', event => {
    event.preventDefault();
    const question = input.value.toLowerCase();
    const topic = [
      [/funding trend|forecast|future funding|funding growth/, 'forecast'],
      [/industr|sector/, 'industry'], [/investor/, 'investor'], [/startup|company/, 'startup'],
    ].find(([pattern]) => pattern.test(question))?.[1] ?? 'overview';
    response.append(node('strong', input.value), node('p', answers[topic]));
    form.reset();
  });
  const list = Object.entries(sections).map(([key, entries]) => {
    const content = node('div');
    for (const entry of Array.isArray(entries) ? entries : [entries]) {
      content.append(node('p', typeof entry === 'object' ? Object.values(entry).join(' · ') : entry));
    }
    return details(label(key), content);
  });
  return [card('Ask VentureLens', form, response), card('Historical insights', ...list)];
}

async function reports() {
  const report = await data('report', 'txt');
  const links = node('div', undefined, 'controls');
  for (const [title, file] of [['Text', 'report.txt'], ['JSON', 'report.json'],
    ['PDF', 'report.pdf'], ['Summary CSV', 'summary.csv']]) {
    const link = node('a', title, 'button');
    link.href = `./data/${file}`;
    link.download = `venturelens-${file}`;
    links.append(link);
  }
  return [card('Download report', links), card('Report preview', node('pre', report))];
}

const custom = { overview, explorer, forecast, olap, insights, reports,
  evaluator: async () => (await import('./evaluator.js')).render({ node, card, metrics, table, bars, data }) };

for (const [key, [title]] of Object.entries(pages)) {
  const link = node('a', title);
  link.href = `#${key}`;
  nav.append(link);
}
let navigation = 0;
async function render() {
  const hash = location.hash.slice(1);
  if (hash === 'main') return;
  const key = Object.hasOwn(pages, hash) ? hash : 'overview';
  const current = ++navigation;
  const [title, description] = pages[key];
  document.title = `${title} · VentureLens`;
  for (const link of nav.children) {
    if (link.hash === `#${key}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const header = node('header');
  header.append(node('p', 'Indian startup funding', 'eyebrow'), node('h1', title), node('p', description));
  const status = node('p', 'Loading dashboard…');
  status.setAttribute('role', 'status');
  main.replaceChildren(header, status);
  main.setAttribute('aria-busy', 'true');
  try {
    const content = custom[key] ? await custom[key]() : queryView(await data(key));
    if (current === navigation) status.replaceWith(...content);
  } catch (error) {
    if (current === navigation) {
      const retry = node('button', 'Try again');
      retry.addEventListener('click', render);
      status.replaceWith(card('Unable to load this view', node('p', error.message), retry));
    }
  } finally {
    if (current === navigation) main.setAttribute('aria-busy', 'false');
  }
}
window.addEventListener('hashchange', render);
render();
