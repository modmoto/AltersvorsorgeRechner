import './style.css';
import { explanation } from './explanation.js';
import { simulate } from './model.js';
import { drawResult, resultStep, updateTotals } from './result.js';
import { load, MAX_SAVED, save, toInput } from './state.js';
import { aboutStep, missingAnswer, payoutStep, pensionStep, savingStep, titles } from './steps.js';

const state = load();
const container = document.querySelector('#step');
const progress = document.querySelector('#progress');
const back = document.querySelector('#back');
const next = document.querySelector('#next');
const faq = document.querySelector('#faq');
faq.innerHTML = explanation;

let current;
let showMissing = false;

const compute = (choice = state.choice) => {
  const input = toInput(state.person, choice);
  return { input, result: simulate(input) };
};

function comparisons() {
  const choices = state.saved.length
    ? [...state.saved, state.choice]
    : [10, 30, 150].map((monthly) => ({ ...state.choice, monthly }));
  const unique = [...new Map(choices.map((c) => [JSON.stringify(c), c])).values()];
  return unique.map((choice) => ({ choice, result: compute(choice).result }));
}

function draw() {
  if (state.step !== 4 || current.result.error) return;
  updateTotals(container, current.result, Math.max(Number(state.liveUntil), current.input.retirementAge + 1));
  drawResult(container, current.result, comparisons());
}

function render() {
  current = compute();
  const { input, result } = current;
  const missing = missingAnswer(state);
  if (result.error || missing) state.step = 0;
  const problem = result.error ?? (showMissing ? missing : null);
  save(state);

  progress.innerHTML = titles.map((title, i) => `<li ${i === state.step ? 'aria-current="step"' : ''}>
    <button type="button" data-step="${i}"><b>${i + 1}</b><span>${title}</span></button></li>`).join('');
  const open = [...container.querySelectorAll('details')].map((d) => d.open);
  const views = [
    () => aboutStep(state) + (problem ? `<p class="error" role="alert">${problem}</p>` : ''),
    () => pensionStep(state, result),
    () => savingStep(state, input),
    () => payoutStep(state),
    () => resultStep(state, input, result),
  ];
  container.innerHTML = `<section class="card">${views[state.step]()}</section>`;
  container.querySelectorAll('details').forEach((d, i) => { d.open = open[i] ?? false; });

  back.hidden = state.step === 0;
  next.hidden = state.step === titles.length - 1;
  next.textContent = state.step === 3 ? 'Ergebnis zeigen' : 'Weiter';
  draw();
}

function go(step) {
  state.step = Math.min(titles.length - 1, Math.max(0, step));
  container.innerHTML = '';
  render();
  window.scrollTo({ top: 0 });
}

function assign(name, value) {
  if (name === 'liveUntil') state.liveUntil = Number(value);
  else if (name in state.person) state.person[name] = value;
  else state.choice[name] = name === 'payoutMode' ? value : Number(value);
}

function goIfComplete(step) {
  showMissing = true;
  if (!missingAnswer(state) && !compute().result.error) go(step);
  else render();
}

back.addEventListener('click', () => go(state.step - 1));
next.addEventListener('click', () => goIfComplete(state.step + 1));
progress.addEventListener('click', (event) => {
  const button = event.target.closest('[data-step]');
  if (button) goIfComplete(Number(button.dataset.step));
});

container.addEventListener('submit', (event) => event.preventDefault());

container.addEventListener('input', (event) => {
  const { name, value } = event.target;
  assign(name, value);
  save(state);
  const output = event.target.closest('label')?.querySelector('output');
  if (name === 'monthly') output.textContent = `${value} € im Monat`;
  if (name === 'retirementAge') output.textContent = `mit ${value}`;
  if (name === 'hasChildren') container.querySelector('#children-field').hidden = value !== 'yes';
  if (name === 'liveUntil') updateTotals(container, current.result, Number(value));
});

container.addEventListener('change', (event) => {
  if (['monthly', 'retirementAge'].includes(event.target.name) || (state.step === 4 && event.target.name !== 'liveUntil')) render();
});

container.addEventListener('click', (event) => {
  const choice = event.target.closest('.choice');
  if (choice) {
    assign(choice.dataset.name, choice.dataset.value);
    render();
    return;
  }
  const action = event.target.closest('[data-action]')?.dataset.action;
  if (action === 'save') {
    const key = JSON.stringify(state.choice);
    if (!state.saved.some((c) => JSON.stringify(c) === key)) {
      state.saved = [...state.saved, { ...state.choice }].slice(-MAX_SAVED);
    }
    render();
  }
  if (action === 'forget') {
    state.saved = [];
    render();
  }
});

let width = window.innerWidth;
window.addEventListener('resize', () => {
  if (window.innerWidth === width) return;
  width = window.innerWidth;
  draw();
});

render();
