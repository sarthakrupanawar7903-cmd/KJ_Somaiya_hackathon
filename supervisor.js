import { assessmentVersion } from './grading.js';

function element(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

export function renderSupervisor(container, workers, history, workshop, reviews, onReview) {
  const version = assessmentVersion(workshop);
  const rows = workers.map(worker => {
    const attempts = history.filter(attempt =>
      attempt.workerId === worker.id &&
      attempt.module === workshop.id && (attempt.version ?? 1) === version);
    const latest = attempts.reduce((current, attempt) =>
      !current || attempt.date > current.date ? attempt : current, undefined);
    return { worker, latest };
  });
  const ready = row => row.latest &&
    row.latest.score >= 80 && !row.latest.log.some(result => result.critical && !result.correct);
  const ranked = rows.filter(row => row.latest).sort((a, b) =>
    Number(ready(b)) - Number(ready(a)) ||
    b.latest.score - a.latest.score ||
    a.worker.name.localeCompare(b.worker.name));
  ranked.forEach((row, index) => {
    const previous = ranked[index - 1];
    row.rank = previous && ready(previous) === ready(row) && previous.latest.score === row.latest.score
      ? previous.rank : index + 1;
  });

  const summary = element('p', `${ranked.length} of ${workers.length} assessed · ${ranked.filter(ready).length} ready for supervised assessment`);
  const table = document.createElement('table');
  table.append(element('caption', `${workshop.title} · Assessment version ${version}`));
  const header = table.createTHead().insertRow();
  for (const label of ['Rank', 'Worker', 'Score', 'Readiness', 'Skills to practise', 'Last assessed', 'Practical assessment']) {
    const heading = element('th', label);
    heading.scope = 'col';
    header.append(heading);
  }
  const body = table.createTBody();
  for (const row of [...ranked, ...rows.filter(item => !item.latest)]) {
    const { worker, latest, rank } = row;
    const teamRow = body.insertRow();
    const values = [
      rank ?? '—',
      worker.name,
      latest ? `${latest.score}/100` : '—',
      latest?.status ?? 'Assessment pending',
      latest?.log.filter(result => !result.correct).map(result => result.skill).join(', ') || '—',
      latest ? new Date(latest.date).toLocaleDateString() : '—',
    ];
    for (const value of values) teamRow.insertCell().textContent = value;
    const reviewCell = teamRow.insertCell();
    const review = reviews.find(item => item.workerId === worker.id && item.module === workshop.id);
    if (review) {
      const details = document.createElement('details');
      details.append(element('summary', 'Signed off'), element('p', review.notes),
        element('p', new Date(review.date).toLocaleDateString()));
      reviewCell.append(details);
    } else if (ready(row) && onReview) {
      const details = document.createElement('details');
      const form = document.createElement('form');
      form.className = 'account-form';
      const label = element('label', 'Observed practical performance');
      const input = document.createElement('textarea');
      input.maxLength = 1000;
      input.required = true;
      label.append(input);
      const submit = element('button', 'Record sign-off');
      const message = element('p', '');
      message.setAttribute('role', 'status');
      form.append(label, submit, message);
      form.addEventListener('submit', async event => {
        event.preventDefault();
        submit.disabled = true;
        try {
          await onReview(worker.id, input.value);
        } catch (error) {
          message.textContent = error.message;
          submit.disabled = false;
        }
      });
      details.append(element('summary', 'Record practical sign-off'), form);
      reviewCell.append(details);
    } else {
      reviewCell.textContent = '—';
    }
  }
  const scroll = document.createElement('div');
  scroll.className = 'table-scroll';
  scroll.tabIndex = 0;
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', 'Worker rankings');
  scroll.append(table);
  container.replaceChildren(summary, scroll);
}
