import './style.css';
import { lineChart } from './chart.js';
import { explanation } from './explanation.js';
import { simulate } from './model.js';
import { defaultVariant, load, MAX_VARIANTS, save, toInput } from './state.js';

const NAMES = ['A', 'B', 'C', 'D'];
const color = (index) => `var(--variant-${index + 1})`;
const euro = (value) => `${Math.round(value).toLocaleString('de-DE')} €`;
const axisEuro = (value) => (value >= 10000 ? `${Math.round(value / 1000)}k` : Math.round(value).toLocaleString('de-DE'));
const decimal = (value) => value.toLocaleString('de-DE', { maximumFractionDigits: 2 });
const age = (value) => (value === null ? 'nie bis 100' : `${Math.ceil(value)} Jahren`);

const state = load();
let mode = 'euro';

const personForm = document.querySelector('#person');
const variantList = document.querySelector('#variants');
const results = document.querySelector('#results');
const addButton = document.querySelector('#add');
document.querySelector('#explain').innerHTML = explanation;

for (const field of personForm.elements) field.value = state.person[field.name];

personForm.addEventListener('input', (event) => {
  state.person[event.target.name] = event.target.value;
  update();
});
personForm.addEventListener('submit', (event) => event.preventDefault());

addButton.addEventListener('click', () => {
  const last = state.variants.at(-1) ?? defaultVariant;
  state.variants.push({ ...last, id: Math.max(0, ...state.variants.map((v) => v.id)) + 1 });
  renderVariants();
  update();
});

function numberField(label, name, value, min, max, step) {
  return `<label>${label}<input name="${name}" type="number" min="${min}" max="${max}" step="${step}" value="${Number(value)}"></label>`;
}

function option(value, selected, text) {
  return `<option value="${value}" ${value === selected ? 'selected' : ''}>${text}</option>`;
}

function renderVariants() {
  const open = [...variantList.querySelectorAll('details')].map((d) => d.open);
  variantList.replaceChildren(...state.variants.map((variant, index) => {
    const form = document.createElement('form');
    form.className = 'card variant';
    form.style.borderTopColor = color(index);
    form.innerHTML = `
      <div class="section-head">
        <h3>Variante ${NAMES[index]}</h3>
        ${state.variants.length > 1 ? '<button type="button" class="remove">Entfernen</button>' : ''}
      </div>
      <label>Du zahlst pro Monat: <output>${Number(variant.monthly)} €</output>
        <input name="monthly" type="range" min="10" max="150" step="5" value="${Number(variant.monthly)}"></label>
      <div class="presets">${[10, 30, 150].map((v) => `<button type="button" data-monthly="${v}">${v} €</button>`).join('')}</div>
      <div class="fields">
        ${numberField('Rente ab Alter', 'retirementAge', variant.retirementAge, 65, 70, 1)}
        <label>Auszahlung<select name="payoutMode">
          ${option('plan', variant.payoutMode, 'Auszahlplan')}
          ${option('annuity', variant.payoutMode, 'Lebenslange Rente')}
        </select></label>
        ${numberField(variant.payoutMode === 'plan' ? 'Plan läuft bis Alter' : 'ETF aufbrauchen bis Alter', 'planEndAge', variant.planEndAge, 85, 100, 1)}
        ${numberField('Einmalauszahlung (%)', 'lumpShare', variant.lumpShare, 0, 30, 5)}
      </div>
      <details><summary>Rendite und Kosten</summary><div class="fields">
        ${numberField('Rendite beim Sparen (%)', 'returnRate', variant.returnRate, 0, 12, 0.5)}
        ${numberField('Rendite in der Rente (%)', 'payoutReturnRate', variant.payoutReturnRate, 0, 10, 0.5)}
        ${numberField('Kosten Depot (% pro Jahr)', 'avdCost', variant.avdCost, 0, 3, 0.1)}
        ${numberField('Kosten ETF (% pro Jahr)', 'etfCost', variant.etfCost, 0, 3, 0.1)}
        ${variant.payoutMode === 'annuity' ? numberField('Rente je 10.000 € (€/Monat)', 'annuityFactor', variant.annuityFactor, 15, 60, 1) : ''}
      </div></details>`;
    form.querySelector('details').open = open[index] ?? false;
    form.addEventListener('submit', (event) => event.preventDefault());
    form.addEventListener('input', (event) => {
      const { name, value } = event.target;
      variant[name] = name === 'payoutMode' ? value : Number(value);
      if (name === 'monthly') form.querySelector('output').textContent = `${value} €`;
      update();
    });
    form.addEventListener('change', (event) => {
      if (event.target.name === 'payoutMode') renderVariants();
    });
    form.addEventListener('click', (event) => {
      if (event.target.dataset.monthly) {
        variant.monthly = Number(event.target.dataset.monthly);
        renderVariants();
        update();
      } else if (event.target.classList.contains('remove')) {
        state.variants.splice(index, 1);
        variantList.replaceChildren();
        renderVariants();
        update();
      }
    });
    return form;
  }));
  addButton.hidden = state.variants.length >= MAX_VARIANTS;
}

function tile(label, value, note = '') {
  return `<div class="tile"><span>${label}</span><strong>${value}</strong><small>${note}</small></div>`;
}

function verdict(result, input) {
  const parts = [];
  parts.push(result.breakEvenAge === null
    ? 'Dein eigenes Geld bekommst du bis 100 <b>nicht</b> zurück.'
    : `Dein eigenes Geld hast du mit <b>${age(result.breakEvenAge)}</b> wieder.`);
  const last = result.series.at(-1);
  if (last.avd <= last.etf) {
    parts.push('Am Ende bringt der normale ETF <b>mehr</b>.');
  } else if (input.payoutMode === 'annuity') {
    parts.push(`Das Depot liegt ab <b>${result.avdBeatsEtfAge} Jahren</b> vor dem ETF.`);
  } else {
    parts.push('Das Depot bringt <b>mehr</b> als der normale ETF.');
  }
  return parts.join(' ');
}

function table(runs) {
  const rows = [
    ['Einzahlung pro Monat', (r) => euro(r.input.monthly)],
    ['Selbst eingezahlt (nominal)', (r) => euro(r.sums.own)],
    ['Zulagen vom Staat', (r) => euro(r.sums.subsidy)],
    ['Steuererstattung', (r) => euro(r.sums.refund)],
    ['Kapital zum Rentenstart: Depot', (r) => euro(r.capital.avd)],
    ['Kapital zum Rentenstart: ETF', (r) => euro(r.capital.etf)],
    ['Einmalauszahlung netto', (r) => euro(r.lumpNet)],
    ['Zusatzrente netto im Schnitt: Depot', (r) => `${euro(r.monthlyExtra.avd)}/Monat`],
    ['Zusatzrente netto im Schnitt: ETF', (r) => `${euro(r.monthlyExtra.etf)}/Monat`],
    ['Eigenes Geld zurück mit', (r) => age(r.breakEvenAge)],
  ];
  return `<div class="scroll"><table>
    <thead><tr><th></th>${runs.map((r) => `<th><i style="background:${color(r.index)}"></i>${NAMES[r.index]}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(([label, value]) => `<tr><th>${label}</th>${runs.map((r) => `<td>${value(r)}</td>`).join('')}</tr>`).join('')}</tbody>
  </table></div>`;
}

function update() {
  save(state);
  const runs = state.variants.map((variant, index) => {
    const input = toInput(state.person, variant);
    return { index, input, ...simulate(input) };
  });
  const failed = runs.find((r) => r.error);
  if (failed) {
    results.innerHTML = `<p class="card">${failed.error}</p>`;
    return;
  }
  render(runs);
}

function render(runs) {
  const first = runs[0];
  results.innerHTML = `
    <section class="card">
      <h2>Deine gesetzliche Rente (grob)</h2>
      <div class="tiles">
        ${tile('Netto pro Monat', euro(first.pension.netMonthly), `in heutiger Kaufkraft, ab ${first.retirementYear}`)}
        ${tile('Brutto pro Monat', euro(first.pension.grossMonthly), `${decimal(first.pension.points)} Rentenpunkte`)}
        ${tile('Geschätztes Brutto-Gehalt', euro(first.salary.gross / 12), 'pro Monat, heute')}
        ${tile('Lücke zum Netto-Gehalt', euro(Math.max(0, first.input.netMonthly - first.pension.netMonthly)), 'pro Monat')}
      </div>
    </section>
    ${runs.length > 1 ? `
    <section class="card">
      <div class="section-head">
        <h2>Varianten im Vergleich</h2>
        <div class="toggle" role="group" aria-label="Darstellung">
          <button type="button" data-mode="euro" aria-pressed="${mode === 'euro'}">in Euro</button>
          <button type="button" data-mode="ratio" aria-pressed="${mode === 'ratio'}">je eingezahltem Euro</button>
        </div>
      </div>
      <p>${mode === 'euro' ? 'Netto aus dem Depot insgesamt ausgezahlt, bis zum jeweiligen Alter.' : 'Wie oft du deinen Einsatz zurückbekommen hast. Ab 1,0 bist du im Plus.'}</p>
      <div id="compare"></div>
      ${table(runs)}
    </section>` : ''}
    ${runs.map((r) => `
    <section class="card variant" style="border-top-color:${color(r.index)}">
      <h2>Variante ${NAMES[r.index]}: ${r.input.monthly} € im Monat, Rente ab ${r.input.retirementAge}</h2>
      <p class="verdict">${verdict(r, r.input)}</p>
      <div class="tiles">
        ${tile('Rente + Depot', euro(r.pension.netMonthly + r.monthlyExtra.avd), `+${euro(r.monthlyExtra.avd)} netto im Monat, im Schnitt bis ${r.planEndAge}`)}
        ${tile('Rente + ETF', euro(r.pension.netMonthly + r.monthlyExtra.etf), `+${euro(r.monthlyExtra.etf)} netto im Monat, im Schnitt bis ${r.planEndAge}`)}
        ${tile('Vom Staat', euro(r.sums.subsidy + r.sums.refund), 'Zulagen und Steuer, gesamt')}
      </div>
      <h3>Bis zu diesem Alter insgesamt netto ausgezahlt</h3>
      <div class="chart" data-index="${r.index}"></div>
    </section>`).join('')}`;
  drawCharts(runs);
}

function drawCharts(runs) {
  const compare = results.querySelector('#compare');
  if (compare) {
    const ratio = mode === 'ratio';
    lineChart(compare, {
      label: 'Auszahlungen der Varianten nach Alter',
      formatY: ratio ? (v) => `${decimal(v)}-fach` : euro,
      formatAxis: ratio ? decimal : axisEuro,
      series: [
        ...runs.map((r) => ({
          name: `Variante ${NAMES[r.index]}`,
          color: color(r.index),
          points: r.series.map((p) => ({ x: p.age, y: ratio ? p.avd / r.paidReal : p.avd })),
        })),
        ...(ratio ? [{
          name: 'Einsatz zurück',
          color: 'var(--muted)',
          dashed: true,
          points: runs[0].series.map((p) => ({ x: p.age, y: 1 })),
        }] : []),
      ],
    });
  }
  for (const container of results.querySelectorAll('.chart')) {
    const run = runs[Number(container.dataset.index)];
    lineChart(container, {
      label: `Variante ${NAMES[run.index]}: Depot, ETF und eigener Einsatz nach Alter`,
      formatY: euro,
      formatAxis: axisEuro,
      series: [
        { name: 'Altersvorsorgedepot', color: 'var(--depot)', points: run.series.map((p) => ({ x: p.age, y: p.avd })) },
        { name: 'Normaler ETF', color: 'var(--etf)', points: run.series.map((p) => ({ x: p.age, y: p.etf })) },
        { name: 'Selbst eingezahlt', color: 'var(--muted)', dashed: true, points: run.series.map((p) => ({ x: p.age, y: run.paidReal })) },
      ],
    });
  }
}

results.addEventListener('click', (event) => {
  if (!event.target.dataset.mode) return;
  mode = event.target.dataset.mode;
  update();
});

let width = window.innerWidth;
window.addEventListener('resize', () => {
  if (window.innerWidth === width) return;
  width = window.innerWidth;
  update();
});

renderVariants();
update();
