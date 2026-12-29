const get = id => document.getElementById(id);

export async function api(path, body) {
  const response = await fetch(`/api/${path}`, body === undefined ? undefined : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload) {
    throw Object.assign(new Error(payload?.error ?? 'The server is unavailable. Try again.'), { status: response.status });
  }
  return payload;
}

function submit(formId, statusId, action) {
  const form = get(formId);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const status = get(statusId);
    const button = form.querySelector('button[type=submit]');
    button.disabled = true;
    status.textContent = 'Working…';
    try {
      status.textContent = await action(Object.fromEntries(new FormData(form)));
    } catch (error) {
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  });
}

export async function connectAccounts({ onWorker, onTeam }) {
  let account;
  let refreshSequence = 0;
  async function refresh() {
    const requestedFor = account;
    if (!requestedFor) return;
    const sequence = ++refreshSequence;
    const data = await api(requestedFor.role === 'worker' ? 'attempts' : 'team');
    if (requestedFor !== account || sequence !== refreshSequence) return;
    if (requestedFor.role === 'worker') onWorker(requestedFor, data);
    else onTeam(data);
  }

  async function view(next) {
    account = next;
    for (const node of document.querySelectorAll('[data-role]')) node.hidden = node.dataset.role !== account?.role;
    get('sign-in').hidden = !!account;
    get('sign-out').hidden = !account;
    if (account?.role === 'worker') get('worker-name').textContent = account.name;
    if (account) await refresh();
  }

  async function refreshVisible() {
    if (!account || document.hidden) return;
    if (account.role === 'supervisor' && document.querySelector('#ranking textarea:focus, #ranking button:disabled')) return;
    try {
      await refresh();
    } catch (error) {
      if (error.status === 401) {
        await view(null);
        get('login-status').textContent = error.message;
      } else {
        get(account.role === 'worker' ? 'feedback' : 'team-status').textContent = error.message;
      }
    }
  }

  submit('login-form', 'login-status', async fields => {
    await view(await api('login', fields));
    get('login-form').reset();
    return '';
  });
  submit('add-worker', 'team-status', async fields => {
    await api('team', fields);
    get('add-worker').reset();
    await refresh();
    return 'Worker account created.';
  });
  get('refresh-team').addEventListener('click', refreshVisible);
  get('sign-out').addEventListener('click', async () => {
    try {
      await api('logout', {});
      await view(null);
    } catch (error) {
      if (error.status === 401) await view(null);
      else get(account?.role === 'supervisor' ? 'team-status' : 'feedback').textContent = error.message;
    }
  });
  setInterval(refreshVisible, 15_000);
  window.addEventListener('focus', refreshVisible);

  try {
    await view(await api('me'));
  } catch (error) {
    if (error.status !== 401) get('login-status').textContent = error.message;
  }
}
