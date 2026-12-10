const industries = { AI: 82, HealthTech: 80, FinTech: 79, SaaS: 78, ClimateTech: 78,
  EdTech: 74, Mobility: 75, 'E-commerce': 70, Retail: 68, Other: 65 };
const stages = { Idea: 40, 'Prototype/MVP': 55, 'Early Revenue': 68, Growth: 80, Scale: 88 };
const competitions = { Low: 85, Medium: 70, High: 52, 'Very High': 38 };
const models = { 'B2B SaaS': 85, Subscription: 82, Marketplace: 74, B2C: 70, Enterprise: 82, Other: 65 };

const options = [
  ['industry', 'Industry', Object.keys(industries)], ['stage', 'Startup stage', Object.keys(stages)],
  ['competition', 'Competition', Object.keys(competitions)], ['model', 'Business model', Object.keys(models)],
];

const numbers = [
  ['team', 'Team size', 1, 100, 3], ['experience', 'Founder experience (years)', 0, 20, 3],
  ['users', 'Monthly active users', 0, 10000000, 0], ['revenue', 'Monthly revenue (USD)', 0, 100000000, 0],
  ['funding', 'Funding raised (USD)', 0, 1000000000, 0], ['market', 'Market size (USD millions)', 1, 1000000, 100],
  ['growth', 'Monthly growth (%)', 0, 100, 5],
];

// Keep this browser port aligned with ai/startup_scoring.py and ai/recommendation_engine.py.
export function evaluate(values) {
  const bound = (value, min = 0, max = 100) => Math.min(max, Math.max(min, value));
  const norm = (value, min, max) => bound(100 * (value - min) / (max - min));
  const rounded = value => Math.round(value * 10) / 10;
  const industry = industries[values.industry];
  const stage = stages[values.stage];
  const team = norm(values.team, 1, 15);
  const experience = bound(values.experience * 10);
  const users = norm(values.users, 0, 100000);
  const revenue = norm(values.revenue, 0, 2000000);
  const growth = norm(values.growth, 0, 30);
  const funding = norm(values.funding, 0, 10000000);
  const market = norm(values.market, 1, 10000);
  const competition = competitions[values.competition];
  const business = models[values.model];

  const score = rounded(bound(industry * .10 + stage * .10 + team * .08 + experience * .10 +
    users * .12 + revenue * .15 + growth * .12 + funding * .06 + market * .07 +
    competition * .05 + business * .05));
  const success = rounded(bound(score * .82 + growth * .10 + experience * .08, 5, 95));
  const readiness = rounded(bound(revenue * .28 + users * .22 + growth * .20 +
    team * .10 + market * .10 + stage * .10));
  const potential = score >= 75 ? 'High potential' : score >= 60 ? 'Promising' : score >= 45 ? 'Developing' : 'Early risk';
  const risk = score > 70 ? 'Low' : score > 50 ? 'Medium' : 'High';
  const strengths = [
    [growth >= 60, 'Strong recent growth signal'],
    [users >= 45, 'Meaningful customer traction'],
    [revenue >= 40, 'Revenue validation is visible'],
    [experience >= 60, 'Experienced founding capability'],
    [market >= 50, 'Large addressable market'],
  ].filter(([condition]) => condition).map(([, note]) => note);
  const weaknesses = [
    [competition < 60, 'Competition may increase customer acquisition costs'],
    [users < 25, 'Limited user traction'],
    [revenue < 20, 'Revenue validation remains weak'],
    [funding < 15 && stage > 55, 'Funding runway may constrain execution'],
  ].filter(([condition]) => condition).map(([, note]) => note);
  const recommendations = [
    [values.users < 1000, 'Prioritize customer discovery and measurable user acquisition.'],
    [values.revenue === 0, 'Test willingness to pay and validate a repeatable revenue model.'],
    [values.growth < 10, 'Define one growth loop and track activation, retention and acquisition.'],
    [risk !== 'Low', 'Set 90-day product, traction and runway milestones.'],
    [readiness < 60, 'Build an investor data room with traction, unit economics and use of funds.'],
    [competition < 60, 'Strengthen differentiation through a niche, partnerships or distribution.'],
  ].filter(([condition]) => condition).map(([, note]) => note);
  const dimensions = Object.entries({
    'Market opportunity': (industry + market) / 2, Team: (team + experience) / 2,
    Traction: (users + revenue + growth) / 3, 'Funding readiness': readiness, 'Competition position': competition,
  }).map(([dimension, value]) => ({ dimension, score: rounded(value) }));
  return { score, success, readiness, potential, risk, dimensions,
    strengths: strengths.length ? strengths : ['The startup has an identifiable opportunity. Validate it with customers.'],
    weaknesses: weaknesses.length ? weaknesses : ['No critical structural weakness detected in the inputs.'],
    recommendations: recommendations.length ? recommendations : ['Maintain growth efficiency and improve retention.'] };
}

function matchInvestors(rows, industry, city) {
  const matches = new Map();
  for (const row of rows) {
    if (!matches.has(row.investor_name)) {
      matches.set(row.investor_name, { investor_name: row.investor_name, investments_count: 0,
        industry_matches: 0, city_matches: 0, startups: new Set() });
    }
    const match = matches.get(row.investor_name);
    match.investments_count += row.investments_count;
    if (row.industry_name.toLowerCase() === industry.toLowerCase()) match.industry_matches += row.investments_count;
    if (row.city.toLowerCase() === city.trim().toLowerCase()) match.city_matches += row.investments_count;
    for (const id of row.startup_ids) match.startups.add(id);
  }
  return [...matches.values()].sort((a, b) => b.industry_matches - a.industry_matches ||
    b.city_matches - a.city_matches || b.investments_count - a.investments_count ||
    a.investor_name.localeCompare(b.investor_name)).slice(0, 5)
    .map(({ startups, ...row }) => ({ ...row, startups_invested: startups.size }));
}

export function render({ node, card, metrics, table, bars, data }) {
  const form = node('form', undefined, 'grid');
  const output = node('div');
  output.setAttribute('aria-live', 'polite');
  function addField(name, title, input) {
    input.name = name;
    const label = node('label', title);
    label.append(input);
    form.append(label);
  }
  addField('name', 'Startup name (optional)', node('input'));
  const city = node('input');
  city.value = 'Hyderabad';
  addField('city', 'City', city);
  for (const [name, title, choices] of options) {
    const select = node('select');
    for (const choice of choices) select.append(new Option(choice));
    addField(name, title, select);
  }
  for (const [name, title, min, max, value] of numbers) {
    const input = node('input');
    Object.assign(input, { type: 'number', min, max, value, required: true, step: name === 'growth' ? 'any' : '1' });
    addField(name, title, input);
  }
  const submit = node('button', 'Evaluate startup');
  submit.type = 'submit';
  form.append(submit);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    for (const [name] of numbers) values[name] = Number(values[name]);
    const result = evaluate(values);
    function list(title, notes) {
      const ul = node('ul');
      for (const note of notes) ul.append(node('li', note));
      return card(title, ul);
    }
    const notes = node('div', undefined, 'grid');
    notes.append(list('Strengths', result.strengths), list('Weaknesses', result.weaknesses),
      list('Recommendations', result.recommendations));
    const matches = card('Potential investor matches', node('p', 'Loading historical investor activity…'));
    output.replaceChildren(metrics([
      ['Venture score', `${result.score}/100`], ['Potential', result.potential],
      ['Success potential', `${result.success}%`], ['Funding readiness', `${result.readiness}%`],
      ['Risk level', result.risk],
    ]), card('Score breakdown', bars(result.dimensions, 'dimension', 'score')), notes, matches,
      node('p', 'This rule-based assessment uses the entered values and historical records.', 'muted'));
    try {
      const rows = await data('matches');
      matches.lastChild.replaceWith(table(matchInvestors(rows, values.industry, values.city)));
    } catch {
      matches.lastChild.textContent = 'Investor matches could not be loaded. Submit again to retry.';
    }
  });
  return [card('Startup profile', form), output];
}
