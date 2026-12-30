import { workshops } from './workshops.js';
import { caliperVariants, updateCaliper } from './caliper.js';
import { assessmentVersion, gradeAttempt, readyStatus, practiceStatus } from './grading.js';
import { renderSupervisor } from './supervisor.js';
import { api, connectAccounts } from './accounts.js';

const get = id => document.getElementById(id);
const isDemo = location.pathname !== '/staff';
let history = [];
let team = { workers: [], attempts: [], reviews: [] };
let workerId;
let workshop = workshops[0];
let scene;
let mode, queue, current, variant, log, complete, selected, pending, hinted;
let caliperState, captured, responses;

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
  const measurementIndex = workshop.steps.findIndex(step => step.type === 'measurement');
  const needsMeasurement = targeted.some(index => workshop.steps[index].type === 'disposition');
  const targetedSteps = needsMeasurement ? [...new Set([measurementIndex, ...targeted])].sort((a, b) => a - b) : targeted;
  queue = targetedSteps.length ? targetedSteps : workshop.steps.map((_, index) => index);
  variant = mode === 'assessment'
    ? history.filter(attempt => attempt.module === workshop.id &&
      attempt.workerId === workerId &&
      (attempt.version ?? 1) === assessmentVersion(workshop)).length % 2
    : 0;
  current = 0;
  log = [];
  responses = [];
  complete = false;
  captured = null;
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
  caliperState = null;
  scene?.setMeasurement(null, variant);
  const task = get('task');
  const options = document.createElement('div');
  options.className = 'options';
  task.replaceChildren(
    text('p', `${mode === 'targeted' ? 'TARGETED PRACTICE · ' : ''}TASK ${current + 1} OF ${queue.length}`, 'eyebrow'),
    text('h2', step.skill),
    text('p', step.prompt[variant] ?? step.prompt[0]),
    options,
  );
  if (step.type === 'measurement') {
    renderCaliper(options);
  } else if (step.part) {
    const submit = button('Confirm selected part', () => answer(selected));
    submit.id = 'submit-part';
    submit.disabled = true;
    options.append(text('p', 'Select the part in the model or use the component buttons.'), submit);
  } else {
    if (step.type === 'disposition') {
      const { minimum, maximum } = caliperVariants[variant];
      options.append(text('p', `Captured: ${captured.opening.toFixed(2)} mm · Allowed: ${minimum.toFixed(2)}–${maximum.toFixed(2)} mm`, 'reading'));
    }
    options.append(...step.options.map((label, index) => button(label, () => answer(index))));
  }
  if (mode !== 'assessment') {
    options.append(button('Show a hint', () => {
      hinted = true;
      get('feedback').textContent = step.hint;
    }));
  }
}

function renderCaliper(container) {
  const controls = document.createElement('div');
  controls.className = 'caliper-controls';
  const position = document.createElement('input');
  const opening = document.createElement('input');
  for (const [input, label, min, max, step, value] of [
    [position, 'Slide along the shaft', '-1.65', '1.65', '.01', '-1.65'],
    [opening, 'Open or close the jaws', '15', '45', '.1', '45'],
  ]) {
    input.type = 'range';
    Object.assign(input, { min, max, step, value });
    const wrapper = text('label', label);
    wrapper.append(input);
    controls.append(wrapper);
  }
  const reading = text('output', '', 'reading');
  const contact = text('p', '');
  contact.setAttribute('role', 'status');
  const capture = button('Capture reading', () => {
    if (!caliperState?.contact) return;
    captured = { ...caliperState };
    answer(captured);
  });
  function update() {
    const wasInContact = !!caliperState?.contact;
    caliperState = updateCaliper(variant, position.valueAsNumber, opening.valueAsNumber);
    opening.value = String(caliperState.opening);
    scene?.setMeasurement(caliperState, variant);
    reading.textContent = `${caliperState.opening.toFixed(2)} mm`;
    if (!contact.textContent || wasInContact !== caliperState.contact) {
      contact.textContent = caliperState.contact ? 'Both jaws in contact.' : 'Jaws open or clear of the shaft.';
    }
    capture.disabled = !caliperState.contact;
  }
  position.addEventListener('input', update);
  opening.addEventListener('input', update);
  controls.append(reading, contact, capture);
  container.append(controls);
  update();
}

function answer(value) {
  if (pending || complete) return;
  pending = true;
  const index = queue[current];
  const step = workshop.steps[index];
  responses.push(value);
  let correct = value === (step.part ?? step.answer);
  let evidence;
  if (step.type === 'measurement') {
    correct = value.feature === 'journal' && value.contact;
    evidence = `${value.opening.toFixed(2)} mm · ${workshop.parts[value.feature][0]}`;
  } else if (step.type === 'disposition') {
    const { minimum, maximum } = caliperVariants[variant];
    const inTolerance = captured.opening >= minimum && captured.opening <= maximum;
    correct = value === (inTolerance ? 0 : 2);
    evidence = step.options[value];
  }
  log.push({ index, skill: step.skill, correct, critical: !!step.critical, hinted, evidence });
  for (const control of get('task').querySelectorAll('button, input')) control.disabled = true;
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
    ? readyStatus
    : practiceStatus;
  const task = get('task');
  task.replaceChildren(
    text('p', mode === 'assessment' ? 'INDEPENDENT ASSESSMENT' : 'PRACTICE COMPLETE', 'eyebrow'),
    text('h2', `${score}/100`),
    text('p', mode === 'assessment' ? status : 'Review the skills below before your next attempt.'),
  );
  const results = document.createElement('ul');
  for (const item of log) {
    const outcome = item.correct ? item.hinted ? 'Correct with hint' : 'Correct' : item.critical ? 'Critical check missed' : 'Needs practice';
    results.append(text('li', `${item.skill} · ${outcome}${item.evidence ? ` · ${item.evidence}` : ''}`));
  }
  task.append(results);
  const actions = document.createElement('div');
  actions.className = 'options';
  if (gaps.length) actions.append(button('Practise missed skills', () => start('targeted', gaps.map(item => item.index))));
  actions.append(button('Start an assessment', () => start('assessment')));
  task.append(actions);

  if (mode === 'assessment') {
    if (isDemo) {
      history.unshift({ ...gradeAttempt(workshop.id, variant, responses), workerId, date: new Date().toISOString() });
      try { sessionStorage.setItem('ugdx-demo-attempts', JSON.stringify(history)); } catch {}
      renderHistory();
      task.append(text('p', 'Saved to this demo session.', 'reading'));
      return;
    }
    const submission = { id: crypto.randomUUID(), module: workshop.id, variant, responses };
    const message = text('p', '', 'reading');
    const retry = button('Retry saving assessment', () => void save());
    retry.hidden = true;
    actions.append(message, retry);
    async function save() {
      message.textContent = 'Saving assessment…';
      retry.hidden = true;
      try {
        const saved = await api('attempts', submission);
        if (saved.some(item => item.workerId === workerId)) {
          history = saved;
          renderHistory();
        }
        message.textContent = 'Assessment synced.';
      } catch (error) {
        message.textContent = error.message;
        retry.hidden = false;
      }
    }
    void save();
  }
}

function renderHistory() {
  const contents = get('history');
  contents.replaceChildren();
  const workerHistory = history;
  if (!workerHistory.length) contents.append(text('p', 'Complete an independent assessment to see your results here.'));
  for (const attempt of workerHistory) {
    const title = workshops.find(item => item.id === attempt.module)?.title ?? attempt.module;
    const entry = document.createElement('details');
    entry.className = 'attempt';
    entry.append(
      text('summary', `${title} · ${attempt.score}/100 · ${new Date(attempt.date).toLocaleDateString()}`),
      text('span', attempt.status),
    );
    const evidence = document.createElement('ul');
    for (const item of attempt.log) evidence.append(text('li', `${item.skill} · ${item.correct ? 'Correct' : 'Missed'}${item.evidence ? ` · ${item.evidence}` : ''}`));
    entry.append(evidence);
    contents.append(entry);
  }
}

function option(label, value) {
  const node = text('option', label);
  node.value = value;
  return node;
}

function updateDashboard() {
  const module = workshops.find(item => item.id === get('ranking-module').value);
  renderSupervisor(get('ranking'), team.workers, team.attempts, module, team.reviews, isDemo ? null : async (workerId, notes) => {
    await api('reviews', { workerId, module: module.id, notes });
    team = await api('team');
    updateDashboard();
  });
}

get('ranking-module').replaceChildren(...workshops.map(item => option(item.title, item.id)));
get('ranking-module').addEventListener('change', updateDashboard);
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
start('practice');
if (isDemo) {
  workerId = 'demo-visitor';
  try { history = JSON.parse(sessionStorage.getItem('ugdx-demo-attempts') || '[]'); } catch {}
  const names = ['Asha Mehta', 'Kabir Rao', 'Meera Shah', 'Rohan Das', 'Naina Joshi', 'Arjun Sen'];
  team.workers = names.map((name, i) => ({ id: `sample-${i}`, name }));
  team.attempts = workshops.flatMap((item, moduleIndex) => team.workers.flatMap((worker, i) => {
    if (i === 5 && moduleIndex % 2) return [];
    const responses = item.steps.map(step => {
      if (step.type === 'measurement') return { position: -.14, opening: 24.87 };
      if (step.type === 'disposition') return 2;
      if ((i + moduleIndex) % 4 === 2 && step.critical) return (step.answer + 1) % step.options.length;
      return step.part ?? step.answer;
    });
    return [{ ...gradeAttempt(item.id, 0, responses), workerId: worker.id, date: new Date(Date.UTC(2026, 11, 22+i)).toISOString() }];
  }));
  for (const node of document.querySelectorAll('[data-role]')) node.hidden = false;
  get('worker-management').hidden = true;
  get('refresh-team').hidden = true;
  get('progress-description').textContent = 'Results from your current demo session.';
  get('team-description').textContent = 'Sample assessment results for six fictional workers.';
  renderHistory();
  updateDashboard();
} else {
  get('sign-in').hidden = false;
  void connectAccounts({
  onWorker(account, attempts) {
    if (workerId !== account.id) {
      workerId = account.id;
      start('practice');
    }
    history = attempts;
    renderHistory();
  },
  onTeam(data) {
    team = data;
    updateDashboard();
  },
  });
}

try {
  const { createScene } = await import('./scene.js');
  scene = createScene(get('scene'), choosePart);
  scene.load(workshop.id);
  scene.setMeasurement(caliperState, variant);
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
