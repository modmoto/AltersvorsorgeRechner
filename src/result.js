import { lineChart } from './chart.js';
import { euro } from './steps.js';

const axisEuro = (value) => (value >= 10000 ? `${Math.round(value / 1000)}k` : Math.round(value).toLocaleString('de-DE'));
const label = (choice) => `${Number(choice.monthly)} € · ${choice.payoutMode === 'plan' ? 'Plan' : 'lebenslang'} · ab ${Number(choice.retirementAge)}`;
const pointAt = (result, age) => result.series.find((p) => p.age === Math.max(age, result.series[0].age));

function headline(result) {
  if (result.breakEvenAge === null) {
    return { tone: 'bad', title: 'Eher nicht', text: 'Du bekommst dein eigenes Geld auch bis 100 nicht ganz zurück.' };
  }
  const age = Math.ceil(result.breakEvenAge);
  return {
    tone: age <= 82 ? 'good' : 'okay',
    title: `Ab ${age} bist du im Plus`,
    text: `Wirst du älter als ${age}, bekommst du mehr heraus, als du selbst eingezahlt hast.`,
  };
}

function againstEtf(result) {
  const difference = result.monthlyExtra.avd - result.monthlyExtra.etf;
  if (Math.abs(difference) < 10) return 'Ein normaler ETF brächte etwa genauso viel.';
  return difference > 0
    ? `Ein normaler ETF brächte ${euro(difference)} weniger im Monat.`
    : `Ein normaler ETF brächte ${euro(-difference)} mehr im Monat.`;
}

function taxExample(result) {
  const percent = (rate) => `${Math.round(rate * 100)} %`;
  const row = (name, rate) => `<tr><th>${name}</th><td class="nowrap">${percent(rate)}</td><td class="nowrap">${euro(rate * 100)}</td><td class="nowrap"><b>${euro(100 - rate * 100)}</b></td></tr>`;
  return `
    <div class="scroll"><table>
      <thead><tr><th>Von 100 € Auszahlung</th><th>Satz</th><th>Steuer</th><th>Dir bleiben</th></tr></thead>
      <tbody>${row('Depot', result.taxRate.avd)}${row('Normaler ETF', result.taxRate.etf)}</tbody>
    </table></div>
    <p class="hint"><b>Depot:</b> Die ganze Auszahlung zählt wie Einkommen, zusätzlich zu deiner Rente. Der Satz oben ist deiner, in der Rente.
      <b>ETF:</b> Nur der Gewinn kostet etwa 18,5 %, und 1.000 € Gewinn im Jahr sind frei. Deshalb ist der Satz auf die ganze Auszahlung kleiner.
      Beides ist ein Durchschnitt über die Auszahlzeit.</p>`;
}

function number(title, value, note) {
  return `<div class="tile"><span>${title}</span><strong>${value}</strong><small>${note}</small></div>`;
}

export function resultStep(state, input, result) {
  const { choice } = state;
  const head = headline(result);
  return `
    <div class="verdict ${head.tone}"><strong>${head.title}</strong><span>${head.text} ${againstEtf(result)}</span></div>
    <div class="tiles">
      ${number('Du zahlst', `${euro(input.monthly)}`, 'im Monat')}
      ${number('Du bekommst dazu', `+ ${euro(result.monthlyExtra.avd)}`, `Rente im Monat, im Schnitt bis ${result.planEndAge}`)}
      ${number('Deine Rente dann', euro(result.pension.netMonthly + result.monthlyExtra.avd), `statt ${euro(result.pension.netMonthly)}`)}
    </div>

    <h3>Was du jetzt vom Staat bekommst</h3>
    <div class="scroll"><table>
      <tbody>
        <tr><th>Zuschuss, geht direkt ins Depot</th><td class="nowrap">${euro(result.firstYear.subsidy)}</td></tr>
        <tr><th>Zurück auf dein Konto, <b>nur mit Steuererklärung</b></th><td class="nowrap">${euro(result.firstYear.refund)}</td></tr>
      </tbody>
    </table></div>
    <p class="hint">Beträge für das erste Jahr (2027). ${result.firstYear.refund > 0
      ? 'Für die Rückzahlung gibst du deine Einzahlungen in der Steuererklärung an (Anlage AV). Ohne Erklärung bekommst du nur den Zuschuss, und das Depot lohnt sich weniger.'
      : 'Bei dir bringt die Steuererklärung dafür nichts extra, der Zuschuss ist schon höher als die Steuerersparnis.'}</p>

    <h3>Wie viel Steuer geht ab?</h3>
    ${taxExample(result)}

    <h3>Wie alt wirst du?</h3>
    <label class="slider"><output id="age-label"></output>
      <input name="liveUntil" type="range" min="${input.retirementAge + 1}" max="100" step="1" value="${Number(state.liveUntil)}"></label>
    <div id="totals" aria-live="polite"></div>
    <div id="chart"></div>
    <p class="hint">So liest du das Bild: Die Linien zeigen, wie viel Geld du bis zu einem Alter insgesamt bekommen hast.
      Kreuzt die blaue Linie die gestrichelte, hast du dein Geld wieder. Liegt Orange über Blau, wäre ein normaler ETF besser.</p>

    <details>
      <summary>Ist das Depot nicht auch ein ETF?</summary>
      <p>Doch, meistens schon. In beiden Fällen kann derselbe ETF drinstecken. Der Unterschied ist die Verpackung:</p>
      <ul>
        <li><b>Altersvorsorgedepot:</b> ein spezieller Vertrag mit Zuschüssen vom Staat. Das Geld ist bis 65 gebunden, und bei der Auszahlung wird alles versteuert.</li>
        <li><b>Normales ETF-Depot:</b> keine Zuschüsse, du kommst jederzeit ran, und nur der Gewinn wird versteuert.</li>
      </ul>
      <p><b>Warum 1 % gegen 0,2 % Kosten?</b> 0,2 % ist ein üblicher Preis für einen normalen ETF. 1 % ist die gesetzliche Obergrenze
        für das Standarddepot. Wir rechnen also vorsichtig mit dem teuersten Fall. Angebote können billiger sein.
        Trag den Wert deines Anbieters unter „Annahmen ändern“ ein.</p>
    </details>

    <h3>Vergleich</h3>
    <div id="compare"></div>

    <div class="actions">
      <button type="button" data-action="save">Diese Auswahl merken (${label(choice)})</button>
      ${state.saved.length ? '<button type="button" data-action="forget">Gemerkte löschen</button>' : ''}
    </div>
    <p class="hint">${state.saved.length
      ? 'Du vergleichst deine gemerkten Auswahlen. Ändere etwas mit „Zurück“ und merk dir die nächste.'
      : 'Oben siehst du 10, 30 und 150 €. Merk dir eine Auswahl, um eigene zu vergleichen.'}</p>

    <details>
      <summary>Annahmen ändern (für Fortgeschrittene)</summary>
      <form class="fields">
        ${[['returnRate', 'Rendite beim Sparen (%)'], ['payoutReturnRate', 'Rendite in der Rente (%)'],
          ['avdCost', 'Kosten Altersvorsorgedepot (% pro Jahr)'], ['etfCost', 'Kosten normaler ETF (% pro Jahr)'], ['lumpShare', 'Auf einen Schlag auszahlen (%)'],
          ['annuityFactor', 'Lebenslange Rente je 10.000 € (€)']]
          .map(([name, text]) => `<label>${text}<input name="${name}" type="number" step="0.1" value="${Number(choice[name])}"></label>`).join('')}
      </form>
      <p class="hint">Wir rechnen mit ${Number(choice.returnRate)} % Rendite. Das ist nicht garantiert.</p>
    </details>`;
}

export function updateTotals(container, result, age) {
  const point = pointAt(result, age);
  container.querySelector('#age-label').textContent = `${age} Jahre`;
  const own = result.paidReal;
  const difference = point.avd - point.etf;
  container.querySelector('#totals').innerHTML = `
    <div class="tiles">
      ${number('Selbst eingezahlt', euro(own), 'in heutigem Geld')}
      ${number('Aus dem Depot bekommen', euro(point.avd), point.avd >= own ? `${euro(point.avd - own)} Plus` : `${euro(own - point.avd)} fehlen noch`)}
      ${number('Mit normalem ETF', euro(point.etf), Math.abs(difference) < 500 ? 'fast gleich' : difference > 0 ? `Depot ist ${euro(difference)} besser` : `ETF ist ${euro(-difference)} besser`)}
    </div>`;
}

export function drawResult(container, result, comparisons) {
  const points = (r, key) => r.series.map((p) => ({ x: p.age, y: p[key] }));
  lineChart(container.querySelector('#chart'), {
    label: 'Ausgezahltes Geld nach Alter: Depot, ETF, eigener Einsatz',
    formatY: euro,
    formatAxis: axisEuro,
    series: [
      { name: 'Altersvorsorgedepot', color: 'var(--depot)', points: points(result, 'avd') },
      { name: 'Normaler ETF', color: 'var(--etf)', points: points(result, 'etf') },
      { name: 'Selbst eingezahlt', color: 'var(--muted)', dashed: true, points: result.series.map((p) => ({ x: p.age, y: result.paidReal })) },
    ],
  });

  const compare = container.querySelector('#compare');
  const color = (i) => `var(--variant-${i + 1})`;
  compare.innerHTML = `<div id="compare-chart"></div>
    <div class="scroll"><table>
      <thead><tr><th>Auswahl</th><th>Mehr Rente</th><th>Im Plus ab</th><th>Mit ETF</th></tr></thead>
      <tbody>${comparisons.map((c, i) => `<tr>
        <th><i style="background:${color(i)}"></i>${label(c.choice)}</th>
        <td class="nowrap">+ ${euro(c.result.monthlyExtra.avd)}</td>
        <td>${c.result.breakEvenAge === null ? 'nie' : Math.ceil(c.result.breakEvenAge)}</td>
        <td class="nowrap">+ ${euro(c.result.monthlyExtra.etf)}</td></tr>`).join('')}</tbody>
    </table></div>`;
  lineChart(compare.querySelector('#compare-chart'), {
    label: 'Aus dem Depot ausgezahltes Geld nach Alter, je Auswahl',
    formatY: euro,
    formatAxis: axisEuro,
    series: comparisons.map((c, i) => ({ name: label(c.choice), color: color(i), points: points(c.result, 'avd') })),
  });
}
