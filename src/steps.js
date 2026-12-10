import { yearlySubsidy } from './subsidy.js';
import { START_YEAR } from './rules.js';

export const euro = (value) => `${Math.round(value).toLocaleString('de-DE')} €`;

function field(label, name, value, attributes) {
  return `<label>${label}<input name="${name}" value="${String(value).replace(/"/g, '&quot;')}" ${attributes}></label>`;
}

function card(name, value, selected, title, text) {
  return `<button type="button" class="choice" data-name="${name}" data-value="${value}" aria-pressed="${selected}">
    <strong>${title}</strong><span>${text}</span></button>`;
}

export const titles = ['Über dich', 'Deine Rente', 'Einzahlen', 'Auszahlen', 'Ergebnis'];

export function missingAnswer({ person }) {
  const year = Number(person.careerStartYear);
  if (!(year >= Number(person.birthYear) + 14 && year <= 2054)) return 'Bitte gib an, in welchem Jahr du angefangen hast zu arbeiten.';
  if (!person.hasChildren) return 'Bitte wähle aus, ob du Kinder hast.';
  if (person.hasChildren === 'yes' && !/\d{4}/.test(person.children)) return 'Bitte gib die Geburtsjahre deiner Kinder an.';
  return null;
}

export function aboutStep({ person }) {
  const selected = (value, expected) => (value === expected ? 'selected' : '');
  return `
    <h2>Erzähl kurz von dir</h2>
    <form class="fields">
      ${field('In welchem Jahr bist du geboren?', 'birthYear', person.birthYear, 'type="number" min="1958" max="2009"')}
      ${field('Was bekommst du netto im Monat? (€)', 'netMonthly', person.netMonthly, 'type="number" min="500" max="15000" step="50"')}
      ${field('In welchem Jahr hast du angefangen zu arbeiten?', 'careerStartYear', person.careerStartYear,
        `type="number" required min="1973" max="2054" placeholder="z. B. ${Number(person.birthYear) + 22}"`)}
      <label>Hast du Kinder?<select name="hasChildren" required>
        <option value="" disabled ${selected(person.hasChildren, '')}>Bitte wählen</option>
        <option value="no" ${selected(person.hasChildren, 'no')}>Nein</option>
        <option value="yes" ${selected(person.hasChildren, 'yes')}>Ja</option>
      </select></label>
      <label id="children-field" ${person.hasChildren === 'yes' ? '' : 'hidden'}>Geburtsjahre deiner Kinder
        <input name="children" type="text" inputmode="numeric" placeholder="z. B. 2019, 2023" value="${String(person.children).replace(/"/g, '&quot;')}"></label>
      <label>Steuer<select name="married">
        <option value="false">Allein oder beide verdienen</option>
        <option value="true" ${selected(person.married, 'true')}>Verheiratet, nur ich verdiene</option>
      </select></label>
    </form>`;
}

export function pensionStep({ person }, result) {
  const net = result.pension.netMonthly;
  const wanted = Number(person.netMonthly) || 0;
  const share = Math.min(100, Math.round(net / wanted * 100));
  return `
    <h2>Das bekommst du später ungefähr vom Staat</h2>
    <p class="big">${euro(net)} <small>im Monat, ab ${result.retirementYear}</small></p>
    <div class="bar" role="img" aria-label="${share} Prozent deines heutigen Nettos"><span style="width:${share}%"></span></div>
    <p>Heute hast du <b>${euro(wanted)}</b>. Es fehlen dir also etwa <b>${euro(Math.max(0, wanted - net))}</b> jeden Monat.</p>
    <p class="hint">Der Betrag ist schon so umgerechnet, wie er sich heute anfühlen würde. Steuern und Krankenversicherung sind abgezogen. Es ist eine grobe Schätzung.</p>`;
}

export function savingStep({ person, choice }, input) {
  const children = input.childBirthYears.filter((born) => START_YEAR >= born && START_YEAR - born < input.childUntilAge).length;
  const gift = (monthly) => yearlySubsidy({ own: monthly * 12, eligibleChildren: children }).total;
  const option = (monthly, title) => card('monthly', monthly, Number(choice.monthly) === monthly, `${monthly} € im Monat`,
    `${title}<br>Der Staat gibt <b>${euro(gift(monthly))}</b> im Jahr dazu`);
  return `
    <h2>Wie viel willst du zurücklegen?</h2>
    <p>Ab 2027 kannst du in ein <b>Altersvorsorgedepot</b> einzahlen. Das Geld wird angelegt, und der Staat legt etwas obendrauf.</p>
    <div class="choices">
      ${option(10, 'Das Minimum')}
      ${option(30, 'Am meisten Zuschuss pro Euro')}
      ${option(150, 'Der höchste Zuschuss')}
    </div>
    <label class="slider">Oder selbst wählen: <output>${Number(choice.monthly)} € im Monat</output>
      <input name="monthly" type="range" min="10" max="150" step="5" value="${Number(choice.monthly)}"></label>
    <p class="hint">Du kannst später jederzeit weniger zahlen oder pausieren.</p>`;
}

export function payoutStep({ choice }) {
  return `
    <h2>Wie willst du das Geld zurückbekommen?</h2>
    <p>Bis zur Rente ist das Geld weggeschlossen. Dann hast du diese Wahl:</p>
    <div class="choices">
      ${card('payoutMode', 'plan', choice.payoutMode === 'plan', 'Auszahlplan bis 85',
        'Mehr Geld pro Monat. Mit 85 ist der Topf leer. Stirbst du früher, erben andere den Rest (ohne Zuschüsse).')}
      ${card('payoutMode', 'annuity', choice.payoutMode === 'annuity', 'Rente bis zum Tod',
        'Weniger Geld pro Monat, dafür hört es nie auf. Zu vererben bleibt meist nichts.')}
    </div>
    <label class="slider">Wann willst du in Rente? <output>mit ${Number(choice.retirementAge)}</output>
      <input name="retirementAge" type="range" min="65" max="70" step="1" value="${Number(choice.retirementAge)}"></label>`;
}
