import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { migrate, openDatabase } from './database.js';
import { assessmentVersion, gradeAttempt, readyStatus } from './grading.js';
import { workshops } from './workshops.js';

const derive = promisify(scrypt);
const production = process.env.NODE_ENV === 'production';
const db = await openDatabase();
await migrate(db);
const ttl = 12 * 60 * 60;
const staticFiles = new Map([
  ['/', 'index.html'], ['/index.html', 'index.html'], ['/staff', 'index.html'], ['/styles.css', 'styles.css'],
  ...['app', 'scene', 'caliper', 'workshops', 'supervisor', 'accounts', 'grading'].map(name => [`/${name}.js`, `${name}.js`]),
]);
const types = { html: 'text/html', css: 'text/css', js: 'text/javascript' };
const loginAttempts = new Map();
const interval = setInterval(() => {
  const time = Date.now();
  for (const [key, entry] of loginAttempts) if (entry.until <= time) loginAttempts.delete(key);
  void db.query('DELETE FROM sessions WHERE expires_at <= now()').catch(console.error);
}, 60_000);
interval.unref();

async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const result = await derive(password, salt, 64);
  return `${salt}:${result.toString('hex')}`;
}

function digest(token) {
  return createHash('sha256').update(token).digest('hex');
}

const normalize = value => typeof value === 'string' ? value.trim().toLowerCase() : '';
function validCredentials(username, password) {
  return /^[a-z0-9][a-z0-9._-]{2,47}$/.test(username) &&
    typeof password === 'string' && password.length >= 12 && password.length <= 128;
}

const initialUser = normalize(process.env.SUPERVISOR_USERNAME);
const initialPassword = process.env.SUPERVISOR_PASSWORD;
const supervisor = await db.query("SELECT 1 FROM accounts WHERE role = 'supervisor' LIMIT 1");
if (!supervisor.rows.length) {
  if (!validCredentials(initialUser, initialPassword)) {
    throw new Error('Set SUPERVISOR_USERNAME and SUPERVISOR_PASSWORD (at least 12 characters) on first launch.');
  }
  await db.query(
    "INSERT INTO accounts (id, name, username, password, role) VALUES ($1, $2, $3, $4, 'supervisor') ON CONFLICT (username) DO NOTHING",
    [randomUUID(), 'Supervisor', initialUser, await hashPassword(initialPassword)],
  );
}
const dummyPassword = await hashPassword(randomBytes(32).toString('hex'));

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  if (req.headers['sec-fetch-site'] === 'cross-site') throw Object.assign(new Error('Request origin is not allowed.'), { status: 403 });
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw Object.assign(new Error('Use application/json.'), { status: 415 });
  }
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 16384) throw Object.assign(new Error('Request is too large.'), { status: 413 });
  }
  try {
    const data = JSON.parse(body);
    if (data && typeof data === 'object' && !Array.isArray(data)) return data;
  } catch {}
  throw Object.assign(new Error('Invalid request body.'), { status: 400 });
}

function tokenFrom(req) {
  return req.headers.cookie?.match(/(?:^|;\s*)workshop_session=([a-f\d]{64})(?:;|$)/)?.[1];
}

function cookie(res, token, maxAge) {
  res.setHeader('Set-Cookie', `workshop_session=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${production ? '; Secure' : ''}`);
}

async function login(req, res) {
  const { username: rawUsername, password, role } = await readJson(req);
  const username = normalize(rawUsername);
  const ip = req.socket.remoteAddress;
  const key = `${ip}:${username.slice(0, 48)}`;
  const current = loginAttempts.get(key);
  if (current?.count >= 10 && current.until > Date.now()) return send(res, 429, { error: 'Too many attempts. Try again in a minute.' });
  if (loginAttempts.size >= 10000 && !current) return send(res, 429, { error: 'Try again in a minute.' });
  loginAttempts.set(key, {
    count: current?.until > Date.now() ? current.count + 1 : 1,
    until: Date.now() + 60_000,
  });
  if (!validCredentials(username, password)) return send(res, 401, { error: 'Check your login details.' });
  const { rows: [account] } = await db.query('SELECT * FROM accounts WHERE username = $1', [username]);
  const stored = account?.password ?? dummyPassword;
  const candidate = await hashPassword(password, stored.split(':')[0]);
  if (!timingSafeEqual(Buffer.from(candidate), Buffer.from(stored)) || !account || account.role !== role) {
    return send(res, 401, { error: 'Check your login details and account type.' });
  }
  loginAttempts.delete(key);
  const oldToken = tokenFrom(req);
  if (oldToken) await db.query('DELETE FROM sessions WHERE token = $1', [digest(oldToken)]);
  const token = randomBytes(32).toString('hex');
  await db.query('INSERT INTO sessions (token, account_id, expires_at) VALUES ($1, $2, $3)',
    [digest(token), account.id, new Date(Date.now() + ttl * 1000)]);
  cookie(res, token, ttl);
  return send(res, 200, { id: account.id, name: account.name, role: account.role });
}

async function attemptsFor(workerId) {
  const filter = workerId ? 'WHERE worker_id = $1' : '';
  const { rows } = await db.query(`SELECT worker_id, result, created_at FROM attempts ${filter} ORDER BY created_at DESC`, workerId ? [workerId] : []);
  return rows.map(row => ({ ...row.result, workerId: row.worker_id, date: new Date(row.created_at).toISOString() }));
}

async function route(req, res) {
  const path = new URL(req.url, 'http://localhost').pathname;
  const method = req.method;
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  if (path === '/healthz' && method === 'GET') {
    await db.query('SELECT 1');
    return send(res, 200, { ok: true });
  }
  if (staticFiles.has(path) && method === 'GET') {
    const name = staticFiles.get(path);
    res.writeHead(200, { 'Content-Type': `${types[name.split('.').pop()]}; charset=utf-8`, 'Cache-Control': 'no-cache' });
    return res.end(await readFile(new URL(name, import.meta.url)));
  }
  if (path === '/api/login' && method === 'POST') return login(req, res);
  const token = tokenFrom(req);
  const { rows: [account] } = token ? await db.query(
    'SELECT accounts.id, accounts.name, accounts.role FROM sessions JOIN accounts ON accounts.id = sessions.account_id WHERE sessions.token = $1 AND sessions.expires_at > now()',
    [digest(token)],
  ) : { rows: [] };
  if (!account) return send(res, 401, { error: 'Sign in to continue.' });
  if (path === '/api/me' && method === 'GET') return send(res, 200, account);
  if (path === '/api/logout' && method === 'POST') {
    await readJson(req);
    await db.query('DELETE FROM sessions WHERE token = $1', [digest(token)]);
    cookie(res, '', 0);
    return send(res, 200, {});
  }
  if (account.role === 'worker' && path === '/api/attempts') {
    if (method === 'GET') return send(res, 200, await attemptsFor(account.id));
    if (method === 'POST') {
      const { id, module, variant, responses } = await readJson(req);
      const result = gradeAttempt(module, variant, responses);
      if (!result || typeof id !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)) {
        return send(res, 400, { error: 'Invalid assessment submission.' });
      }
      await db.query('INSERT INTO attempts (id, worker_id, result) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING',
        [id, account.id, JSON.stringify(result)]);
      return send(res, 200, await attemptsFor(account.id));
    }
  }
  if (account.role === 'supervisor' && path === '/api/team') {
    if (method === 'GET') {
      const { rows: workers } = await db.query("SELECT id, name, username FROM accounts WHERE role = 'worker' ORDER BY name");
      const { rows: reviews } = await db.query('SELECT worker_id AS "workerId", module, notes, reviewed_at AS date FROM practical_reviews');
      return send(res, 200, { workers, attempts: await attemptsFor(), reviews });
    }
    if (method === 'POST') {
      const { name: rawName, username: rawUsername, password } = await readJson(req);
      const name = typeof rawName === 'string' ? rawName.trim() : '';
      const username = normalize(rawUsername);
      if (!name || name.length > 48 || !validCredentials(username, password)) {
        return send(res, 400, { error: 'Enter a name, a valid username, and a password of at least 12 characters.' });
      }
      const { rows } = await db.query(
        "INSERT INTO accounts (id, name, username, password, role) VALUES ($1, $2, $3, $4, 'worker') ON CONFLICT (username) DO NOTHING RETURNING id",
        [randomUUID(), name, username, await hashPassword(password)],
      );
      return rows.length ? send(res, 201, {}) : send(res, 409, { error: 'That username is already in use.' });
    }
  }
  if (account.role === 'supervisor' && path === '/api/reviews' && method === 'POST') {
    const { workerId, module, notes } = await readJson(req);
    const workshop = workshops.find(item => item.id === module);
    if (!workshop || typeof workerId !== 'string' || !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(workerId) ||
        typeof notes !== 'string' || !notes.trim() || notes.length > 1000) {
      return send(res, 400, { error: 'Choose a worker and enter practical assessment notes.' });
    }
    const latest = (await attemptsFor(workerId)).find(item => item.module === module && item.version === assessmentVersion(workshop));
    if (latest?.status !== readyStatus) return send(res, 409, { error: 'The worker must pass the current workshop assessment before sign-off.' });
    await db.query(
      `INSERT INTO practical_reviews (worker_id, module, reviewer_id, notes) VALUES ($1, $2, $3, $4)
       ON CONFLICT (worker_id, module) DO UPDATE SET reviewer_id = EXCLUDED.reviewer_id, notes = EXCLUDED.notes, reviewed_at = now()`,
      [workerId, module, account.id, notes.trim()],
    );
    return send(res, 200, {});
  }
  return send(res, 403, { error: 'Your account cannot access this operation.' });
}

createServer((req, res) => {
  route(req, res).catch(error => {
    if (!error.status) console.error(error);
    if (res.headersSent) return res.end();
    send(res, error.status ?? 500, { error: error.status ? error.message : 'Request failed. Please try again.' });
  });
}).listen(Number(process.env.PORT || 3000), '0.0.0.0', () => console.log('Workshop XR listening'));
