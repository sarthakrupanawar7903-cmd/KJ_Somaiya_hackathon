export const legacyWorker = { id: 'local', name: 'Local worker' };
export const assessmentVersion = workshop => workshop.id === 'quality' ? 2 : 1;

function element(tag, value) {
  const node = document.createElement(tag);
  node.textContent = value;
  return node;
}

export function renderSupervisor(container, workers, history, workshop) {
  const version = assessmentVersion(workshop);
  const rows = workers.map(worker => {
    const attempts = history.filter(attempt =>
      (attempt.workerId ?? legacyWorker.id) === worker.id &&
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
  for (const label of ['Rank', 'Worker', 'Score', 'Readiness', 'Skills to practise', 'Last assessed']) {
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
  }
  const scroll = document.createElement('div');
  scroll.className = 'table-scroll';
  scroll.tabIndex = 0;
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', 'Worker rankings');
  scroll.append(table);
  container.replaceChildren(summary, scroll);
}
