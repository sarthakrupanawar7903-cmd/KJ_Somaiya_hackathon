import { workshops } from './workshops.js';

const get = id => document.getElementById(id);
const storageKey = 'workshop-xr-attempts-v1';
let history = [];
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
  if (Array.isArray(saved)) history = saved;
} catch {
  // Training remains usable when browser storage is unavailable.
}

let workshop = workshops[0];
let scene;
let mode, queue, current, variant, log, complete, selected, pending, hinted;
let storageAvailable = true;

function button(label, onClick) {
  const element = document.createElement('button');
  element.type = 'button';
  element.textContent = label;
  element.addEventListener('click', onClick);
  return element;
}

function text(tag, content, className) {
  const element = document.createElement(tag);
  element.textContent = content;
  if (className) element.className = className;
  return element;
}

function pressed(element, value) {
  element.setAttribute('aria-pressed', String(value));
}

function resetView() {
  scene?.reset();
  pressed(get('explode'), false);
  pressed(get('animate'), false);
}

function renderModules() {
  get('modules').replaceChildren(...workshops.map(item => {
    const tab = button(item.title, () => {
      workshop = item;
      scene?.load(workshop.id);
      resetView();
      start('practice');
      renderModules();
    });
    pressed(tab, item.id === workshop.id);
    return tab;
  }));
}

function renderParts() {
  get('parts').replaceChildren(...Object.entries(workshop.parts).map(([id, [label]]) => {
    const option = button(label, () => choosePart(id));
    pressed(option, selected === id);
    return option;
  }));
}

function choosePart(id) {
  selected = id;
  scene?.select(id);
  renderParts();
  const [label, description] = workshop.parts[id];
  get('part-info').textContent = mode === 'assessment' ? label : `${label} · ${description}`;
  if (!complete && workshop.steps[queue[current]]?.part && !pending) {
    get('submit-part').disabled = false;
  }
}

function start(nextMode, targeted = []) {
  mode = nextMode;
  queue = targeted.length ? targeted : workshop.steps.map((_, index) => index);
  variant = mode === 'assessment'
    ? history.filter(attempt => attempt.module === workshop.id).length % 2
    : 0;
  current = 0;
  log = [];
  complete = false;
  get('model-title').textContent = workshop.model;
  pressed(get('practice'), mode !== 'assessment');
  pressed(get('assessment'), mode === 'assessment');
  renderStep();
}

function renderStep() {
  selected = null;
  pending = false;
  hinted = false;
  scene?.select(null);
  renderParts();
  get('part-info').textContent = 'Select a component to inspect it.';
  get('feedback').textContent = '';
  const step = workshop.steps[queue[current]];
  const task = get('task');
  const options = document.createElement('div');
  options.className = 'options';
  task.replaceChildren(
    text('p', `${mode === 'targeted' ? 'TARGETED PRACTICE · ' : ''}TASK ${current + 1} OF ${queue.length}`, 'eyebrow'),
    text('h2', step.skill),
    text('p', step.prompt[variant]),
    options,
  );
  if (step.part) {
    const submit = button('Confirm selected part', () => answer(selected));
    submit.id = 'submit-part';
    submit.disabled = true;
    options.append(text('p', 'Select the part in the model or use the component buttons.'), submit);
  } else {
    options.append(...step.options.map((label, index) => button(label, () => answer(index))));
  }
  if (mode !== 'assessment') {
    options.append(button('Show a hint', () => {
      hinted = true;
      get('feedback').textContent = step.hint;
    }));
  }
}

function answer(value) {
  if (pending || complete) return;
  pending = true;
  const index = queue[current];
  const step = workshop.steps[index];
  const correct = value === (step.part ?? step.answers?.[variant] ?? step.answer);
  log.push({ index, skill: step.skill, correct, critical: !!step.critical, hinted });
  for (const control of get('task').querySelectorAll('button')) control.disabled = true;
  get('feedback').textContent = mode === 'assessment'
    ? 'Response recorded.'
    : correct ? 'Correct.' : `Needs practice. ${step.hint}`;
  const next = button(current + 1 === queue.length ? 'View results' : 'Next task', () => {
    current += 1;
    if (current === queue.length) finish();
    else renderStep();
  });
  get('task').querySelector('.options').append(next);
  next.focus();
}

function finish() {
  complete = true;
  get('feedback').textContent = '';
  const score = Math.round(100 * log.filter(item => item.correct).length / log.length);
  const gaps = log.filter(item => !item.correct);
  const hardStop = gaps.some(item => item.critical);
  const status = score >= 80 && !hardStop
    ? 'Ready for supervised practical assessment'
    : 'Needs targeted practice';
  const task = get('task');
  task.replaceChildren(
    text('p', mode === 'assessment' ? 'INDEPENDENT ASSESSMENT' : 'PRACTICE COMPLETE', 'eyebrow'),
    text('h2', `${score}/100`),
    text('p', mode === 'assessment' ? status : 'Review the skills below before your next attempt.'),
  );
  const results = document.createElement('ul');
  for (const item of log) {
    const outcome = item.correct ? item.hinted ? 'Correct with hint' : 'Correct' : item.critical ? 'Critical check missed' : 'Needs practice';
    results.append(text('li', `${item.skill} · ${outcome}`));
  }
  task.append(results);
  const actions = document.createElement('div');
  actions.className = 'options';
  if (gaps.length) actions.append(button('Practise missed skills', () => start('targeted', gaps.map(item => item.index))));
  actions.append(button('Start an assessment', () => start('assessment')));
  task.append(actions);

  if (mode === 'assessment') {
    history.unshift({ module: workshop.id, score, status, log, date: new Date().toISOString() });
    try {
      localStorage.setItem(storageKey, JSON.stringify(history));
    } catch {
      storageAvailable = false;
    }
    renderHistory();
  }
}

function renderHistory() {
  const contents = get('history');
  contents.replaceChildren();
  if (!storageAvailable) contents.append(text('p', 'Browser storage is unavailable. Results last until this page closes.'));
  if (!history.length) contents.append(text('p', 'Complete an independent assessment to see your results here.'));
  for (const attempt of history) {
    const title = workshops.find(item => item.id === attempt.module)?.title ?? attempt.module;
    const entry = document.createElement('details');
    entry.className = 'attempt';
    entry.append(
      text('summary', `${title} · ${attempt.score}/100 · ${new Date(attempt.date).toLocaleDateString()}`),
      text('span', attempt.status),
    );
    const evidence = document.createElement('ul');
    for (const item of attempt.log) evidence.append(text('li', `${item.skill} · ${item.correct ? 'Correct' : 'Missed'}`));
    entry.append(evidence);
    contents.append(entry);
  }
}

get('practice').addEventListener('click', () => start('practice'));
get('assessment').addEventListener('click', () => start('assessment'));
get('reset').addEventListener('click', resetView);
for (const [id, setter] of [['explode', 'setExploded'], ['animate', 'setRotating']]) {
  const control = get(id);
  control.addEventListener('click', () => {
    const enabled = control.getAttribute('aria-pressed') !== 'true';
    pressed(control, enabled);
    scene?.[setter](enabled);
  });
}

renderModules();
renderHistory();
start('practice');

try {
  const { createScene } = await import('./scene.js');
  scene = createScene(get('scene'), choosePart);
  scene.load(workshop.id);
  if (selected) scene.select(selected);
  scene.setExploded(get('explode').getAttribute('aria-pressed') === 'true');
  scene.setRotating(get('animate').getAttribute('aria-pressed') === 'true');
} catch {
  get('scene').hidden = true;
  get('scene').style.display = 'none';
  document.querySelector('.stage-controls').hidden = true;
  document.querySelector('.stage-controls').style.display = 'none';
  document.querySelector('.live').textContent = 'Component list';
  document.querySelector('.scene-help').textContent = '3D is unavailable. Use the component buttons to complete the workshop.';
}
