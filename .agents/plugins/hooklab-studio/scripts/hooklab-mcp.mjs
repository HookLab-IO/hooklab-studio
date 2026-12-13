#!/usr/bin/env node
// HookLab Studio — локальный MCP-мост (stdio) для Codex и Claude Code. Только стандартная библиотека Node 18+.
//
// Зачем он нужен. Ключ STUDIO- нельзя передавать в чат, адрес, shell-команду или обычный файл, а MCP-сервер на стороне
// HookLab не может сам записать credential в защищённое хранилище агента. Поэтому подключение устроено так:
//   1. Мост сам генерирует credential HLSC-… (32 случайных байта) и отправляет серверу только его SHA-256.
//   2. Сервер выдаёт одноразовую ссылку и код сверки. Агент показывает их человеку; сам credential в чат не попадает.
//   3. Человек открывает ссылку на HookLab и вводит ключ STUDIO- в защищённую форму. Сервер проверяет ключ
//      и активирует подключение с этим хешем. Ключ STUDIO- мост и агент не видят вообще.
//   4. Мост опрашивает сервер; «подключено» он сообщает только после ответа сервера и реального studio_status.
//   5. Список инструментов виден сразу (публичный каталог), а после подключения хост получает notifications/tools/list_changed.
// Опрос задач. Мост сам следит за тем, чтобы состояние ОДНОЙ задачи запрашивалось не чаще раза в 15 секунд (POLL_MS), даже если
// агент вызывает studio_get_operation чаще. Параметр wait_seconds (0–45) позволяет подождать готовности одним вызовом: мост сам
// повторяет проверки раз в 15 секунд и возвращается, когда задача готова. Проверка статуса НИЧЕГО не списывает и задачу не перезапускает.
// Credential хранится в системном хранилище секретов (macOS Keychain, libsecret, Windows DPAPI); если его нет —
// в файле с правами 0600 (мост честно сообщает, какой способ использован). В stdout, stderr и логи credential не попадает.

import { createHash, randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, rmSync, existsSync, chmodSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';

const BASE = (process.env.HOOKLAB_STUDIO_URL || 'https://hooklabs.site').replace(/\/+$/, '');
const MCP_URL = `${BASE}/api/studio/mcp`;
// Какой это хост, задаёт конфиг плагина (HOOKLAB_AGENT_TYPE): Codex или Claude Code. ChatGPT и Claude (веб) подключаются по OAuth, мост им не нужен.
const AGENT_TYPES = ['codex', 'claude_code', 'claude', 'chatgpt'];
const AGENT_TYPE = AGENT_TYPES.includes(process.env.HOOKLAB_AGENT_TYPE) ? process.env.HOOKLAB_AGENT_TYPE : 'other';
const AGENT_LABEL = { codex: 'Codex', chatgpt: 'ChatGPT', claude_code: 'Claude Code', claude: 'Claude', other: 'Агент' }[AGENT_TYPE];
const SERVICE = 'hooklab-studio';
const FILE_DIR = process.env.HOOKLAB_STUDIO_HOME || join(homedir(), '.config', 'hooklab-studio');
const CRED_RE = /^HLSC-[A-Za-z0-9_-]{43}$/;
const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex');
const log = (...a) => process.stderr.write(`[hooklab-studio] ${a.join(' ')}\n`);   // сюда никогда не попадают секреты

// ------------------------------------------------------------------ хранилище секретов
function run(cmd, args, input) {
  const r = spawnSync(cmd, args, { input, encoding: 'utf8', timeout: 8000, windowsHide: true });
  return r.error || r.status !== 0 ? null : (r.stdout || '');
}
const backends = {
  keychain: platform() === 'darwin' && {
    // security принимает пароль только аргументом -w: он на миллисекунды виден процессам этого же пользователя
    get: (slot) => run('security', ['find-generic-password', '-a', slot, '-s', SERVICE, '-w'])?.trim() || null,
    set: (slot, v) => run('security', ['add-generic-password', '-U', '-a', slot, '-s', SERVICE, '-w', v]) !== null,
    del: (slot) => { run('security', ['delete-generic-password', '-a', slot, '-s', SERVICE]); },
  },
  libsecret: platform() === 'linux' && {
    get: (slot) => run('secret-tool', ['lookup', 'service', SERVICE, 'slot', slot])?.trim() || null,
    set: (slot, v) => run('secret-tool', ['store', `--label=HookLab Studio (${slot})`, 'service', SERVICE, 'slot', slot], v) !== null,   // секрет — через stdin
    del: (slot) => { run('secret-tool', ['clear', 'service', SERVICE, 'slot', slot]); },
  },
  dpapi: platform() === 'win32' && {
    // DPAPI привязывает файл к учётной записи Windows; секрет передаётся через stdin
    get: (slot) => {
      const f = join(FILE_DIR, `${slot}.dpapi`); if (!existsSync(f)) return null;
      return run('powershell', ['-NoProfile', '-Command', `$s = Get-Content -Raw '${f}' | ConvertTo-SecureString; [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($s))`])?.trim() || null;
    },
    set: (slot, v) => { mkdirSync(FILE_DIR, { recursive: true }); return run('powershell', ['-NoProfile', '-Command', `$i = [Console]::In.ReadToEnd().Trim(); ConvertTo-SecureString $i -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -NoNewline '${join(FILE_DIR, `${slot}.dpapi`)}'`], v) !== null; },
    del: (slot) => { rmSync(join(FILE_DIR, `${slot}.dpapi`), { force: true }); },
  },
};
const fileBackend = {
  get: (slot) => { try { return readFileSync(join(FILE_DIR, slot), 'utf8').trim() || null; } catch { return null; } },
  set: (slot, v) => { try { mkdirSync(FILE_DIR, { recursive: true, mode: 0o700 }); const f = join(FILE_DIR, slot); writeFileSync(f, v, { mode: 0o600 }); try { chmodSync(f, 0o600); } catch { /* Windows */ } return true; } catch { return false; } },
  del: (slot) => { try { rmSync(join(FILE_DIR, slot), { force: true }); } catch { /* уже нет */ } },
};
const secure = Object.entries(backends).filter(([, b]) => b).map(([name, b]) => [name, b]);
const secrets = {
  // для проверки и тестов можно принудительно отключить системное хранилище
  get(slot) { for (const [, b] of (process.env.HOOKLAB_STUDIO_NO_KEYCHAIN ? [] : secure)) { const v = b.get(slot); if (v) return v; } return fileBackend.get(slot); },
  set(slot, v) {
    if (!process.env.HOOKLAB_STUDIO_NO_KEYCHAIN) for (const [name, b] of secure) if (b.set(slot, v)) { fileBackend.del(slot); return name; }
    return fileBackend.set(slot, v) ? 'file' : null;
  },
  del(slot) { for (const [, b] of secure) b.del(slot); fileBackend.del(slot); },
};

// ------------------------------------------------------------------ HTTP к серверу HookLab
async function http(path, { method = 'GET', body, bearer } = {}) {
  try {
    const res = await fetch(`${BASE}${path}`, {
      method, signal: AbortSignal.timeout(20000),
      headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), Accept: 'application/json', ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, data: {}, network: true };
  }
}
async function remoteRpc(credential, rpc) {
  try {
    const res = await fetch(MCP_URL, {
      method: 'POST', signal: AbortSignal.timeout(60000),
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${credential}` },
      body: JSON.stringify(rpc),
    });
    if (res.status === 401 || res.status === 403) return { unauthorized: true };
    if (res.status === 202) return { accepted: true };
    return { json: await res.json() };
  } catch { return { network: true }; }
}

// ------------------------------------------------------------------ каталог инструментов
// Хосты (Codex, Claude Code, Claude Desktop) читают список инструментов один раз при старте сеанса. Если до подключения
// отдавать только studio_connect_*, то после подключения в этом же сеансе studio_status и остальные так и не появятся.
// Поэтому мост берёт у сервера публичный каталог (без авторизации, только описания) и показывает его сразу;
// вызовы до подключения получают подсказку «вызови studio_connect_start». Копия каталога лежит на диске — на случай,
// если сервер при старте недоступен. Секретов в каталоге нет.
const CATALOG_FILE = join(FILE_DIR, 'catalog.json');
let catalog = null;
async function loadCatalog() {
  if (catalog) return catalog;
  const res = await http('/api/studio/v1/catalog');
  if (res.ok && Array.isArray(res.data.tools)) {
    catalog = res.data.tools;
    try { mkdirSync(FILE_DIR, { recursive: true, mode: 0o700 }); writeFileSync(CATALOG_FILE, JSON.stringify(catalog)); } catch { /* кеш необязателен */ }
  } else {
    try { const cached = JSON.parse(readFileSync(CATALOG_FILE, 'utf8')); if (Array.isArray(cached)) catalog = cached; } catch { /* кеша нет */ }
  }
  return catalog || [];            // пустой результат не запоминаем: следующий вызов попробует ещё раз
}

// ------------------------------------------------------------------ подключение
let pending = null;      // { credential, verify_code, expires_at } — на время ожидания ссылки; копия лежит в хранилище, чтобы пережить перезапуск моста

function loadPending() {
  if (pending) return pending;
  const raw = secrets.get('pending'); if (!raw) return null;
  try { const p = JSON.parse(raw); if (CRED_RE.test(p.credential) && p.expires_at > Date.now()) return (pending = p); } catch { /* повреждено */ }
  secrets.del('pending'); return null;
}
const text = (value, isError = false) => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }], ...(typeof value === 'object' ? { structuredContent: value } : {}), ...(isError ? { isError: true } : {}) });

async function checkAuthorized(credential) {
  const r = await remoteRpc(credential, { jsonrpc: '2.0', id: 'status', method: 'tools/call', params: { name: 'studio_status', arguments: {} } });
  return Boolean(r.json && r.json.result && r.json.result.structuredContent && r.json.result.structuredContent.status === 'authorized');
}

async function connectStart() {
  const cred = secrets.get('credential');
  if (cred && CRED_RE.test(cred) && await checkAuthorized(cred)) {
    return text({ status: 'connected', message: 'HookLab Studio уже подключён. Новая ссылка не нужна.' });
  }
  const credential = `HLSC-${randomBytes(32).toString('base64url')}`;
  const res = await http('/api/studio/pair', { method: 'POST', body: { agent_type: AGENT_TYPE, name: AGENT_LABEL, credential_hash: sha256(credential) } });
  if (!res.ok) {
    if (res.network) return text({ status: 'error', message: 'Не удалось связаться с HookLab. Проверьте интернет и повторите.' }, true);
    return text({ status: 'error', message: (res.data.error && res.data.error.message) || 'HookLab не создал ссылку подключения.' }, true);
  }
  pending = { credential, verify_code: res.data.verify_code, expires_at: Date.now() + res.data.expires_in * 1000 };
  if (!secrets.set('pending', JSON.stringify(pending))) { pending = null; return text({ status: 'error', message: 'Не удалось сохранить credential локально. Подключение отменено.' }, true); }
  return text({
    status: 'pending', url: res.data.url, verify_code: res.data.verify_code, expires_in_seconds: res.data.expires_in,
    message: 'Покажи пользователю ссылку и код сверки. Пусть откроет ссылку и введёт свой ключ Studio ТОЛЬКО в форму на этой странице: ключ нельзя присылать в чат. Затем вызови studio_connect_status.',
  });
}

async function connectStatus(args) {
  const wait = Math.max(0, Math.min(Number(args && args.wait_seconds) || 0, 25));
  const deadline = Date.now() + wait * 1000;
  for (;;) {
    const p = loadPending();
    if (!p) {
      const cred = secrets.get('credential');
      if (cred && await checkAuthorized(cred)) return text({ status: 'connected', message: 'Сервер подтвердил подключение.' });
      return text({ status: 'not_connected', message: 'Подключения нет. Вызови studio_connect_start.' });
    }
    const res = await http('/api/studio/pair/status', { bearer: p.credential });
    if (res.network) return text({ status: 'error', message: 'Нет связи с HookLab. Повтори проверку.' }, true);
    const st = res.ok ? res.data.status : (res.status === 404 ? 'expired' : 'error');
    if (st === 'connected') {
      if (!secrets.set('credential', p.credential)) return text({ status: 'error', message: 'Сервер подтвердил подключение, но credential не удалось сохранить локально.' }, true);
      pending = null; secrets.del('pending');
      if (!await checkAuthorized(p.credential)) return text({ status: 'error', message: 'Сервер не подтвердил рабочее подключение. Начни заново: studio_connect_start.' }, true);
      notifyToolsChanged();        // хост перечитает список (с правами этого подключения)
      return text({ status: 'connected', message: 'Сервер подтвердил подключение. Вызови studio_status и studio_list_tools. Если инструментов Studio нет в списке, начни новый чат или перезапусти приложение — подключение сохранено и повторная привязка не нужна.' });
    }
    if (st === 'expired' || st === 'cancelled' || st === 'revoked') {
      pending = null; secrets.del('pending');
      return text({ status: st, message: 'Ссылка больше не действует. Вызови studio_connect_start, чтобы получить новую.' });
    }
    if (Date.now() >= deadline) return text({ status: 'pending', verify_code: p.verify_code, message: 'Пользователь ещё не подтвердил подключение на странице HookLab.' });
    await new Promise((r) => setTimeout(r, 2000));
  }
}

// ------------------------------------------------------------------ опрос задач: не чаще раза в POLL_MS на задачу
const POLL_OVERRIDE = process.env.HOOKLAB_POLL_MS !== undefined;                                                          // переменная нужна только тестам
const POLL_MS = POLL_OVERRIDE ? Math.max(0, Number(process.env.HOOKLAB_POLL_MS) || 0) : 15000;                           // обычный интервал, он же потолок
const MIN_POLL_MS = 1000;                    // быстрее раза в секунду не опрашиваем никогда, что бы ни подсказал сервер
const pollMsOf = new Map();                  // task_id -> интервал, который сервер назвал для этой задачи (Eco Mode: 3 с)
/** Интервал для задачи: подсказка сервера (task.poll.retry_after_seconds), но не медленнее обычных 15 с и не быстрее 1 с. */
const intervalFor = (key) => (POLL_OVERRIDE || !pollMsOf.has(key)) ? POLL_MS : Math.min(POLL_MS, Math.max(MIN_POLL_MS, pollMsOf.get(key)));
const MAX_WAIT_S = 45;                       // дольше хост ждать ответ инструмента не обязан
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lastCheck = new Map();                 // task_id -> когда в последний раз спрашивали сервер, пока задача выполнялась
const taskOf = (r) => r && r.json && r.json.result && r.json.result.structuredContent && r.json.result.structuredContent.task;
const isRunning = (task) => Boolean(task) && (task.status === 'queued' || task.status === 'running');

/** studio_get_operation: проверка существующей задачи с соблюдением интервала. Новую задачу не создаёт, токены не трогает. */
async function getOperation(connected, rpc, args) {
  const { wait_seconds: waitRaw, ...serverArgs } = args;                     // wait_seconds — параметр моста, серверу его не отдаём
  const forwarded = { ...rpc, params: { ...rpc.params, arguments: serverArgs } };
  const deadline = Date.now() + Math.max(0, Math.min(Number(waitRaw) || 0, MAX_WAIT_S)) * 1000;
  const key = String(serverArgs.task_id || '');
  for (;;) {
    const prev = lastCheck.get(key);
    if (prev) { const gap = prev + intervalFor(key) - Date.now(); if (gap > 0) await sleep(gap); }   // агент торопится: подождём остаток интервала
    const r = await remoteRpc(connected, forwarded);
    const task = taskOf(r);
    const running = isRunning(task);
    const hint = task && task.poll && Number(task.poll.retry_after_seconds);   // сервер знает режим задачи: в Eco просит 3 с
    if (running && hint > 0) { pollMsOf.set(key, hint * 1000); if (pollMsOf.size > 200) pollMsOf.delete(pollMsOf.keys().next().value); }
    if (running) { lastCheck.set(key, Date.now()); if (lastCheck.size > 200) lastCheck.delete(lastCheck.keys().next().value); }
    else { lastCheck.delete(key); pollMsOf.delete(key); }                    // готова, ошибка или нет связи: следующая проверка без задержки
    if (!running || Date.now() + intervalFor(key) > deadline) return r;      // следующая проверка не уложится в ожидание: отдаём как есть (там подсказка poll)
  }
}

const LOCAL_TOOLS = [
  { name: 'studio_connect_start', description: 'Начать подключение HookLab Studio: выдаёт одноразовую ссылку и код сверки. Ключ STUDIO- в чат не передаётся — человек вводит его только на странице HookLab.', inputSchema: { type: 'object', properties: {} } },
  { name: 'studio_connect_status', description: 'Проверить, подтвердил ли сервер HookLab подключение. wait_seconds (0–25) — подождать подтверждения без лишних вызовов.', inputSchema: { type: 'object', properties: { wait_seconds: { type: 'integer', minimum: 0, maximum: 25 } } } },
];

// ------------------------------------------------------------------ MCP по stdio (JSON-RPC, одно сообщение на строку)
const send = (msg) => process.stdout.write(`${JSON.stringify(msg)}\n`);
const reply = (id, result) => send({ jsonrpc: '2.0', id, result });
const notifyToolsChanged = () => send({ jsonrpc: '2.0', method: 'notifications/tools/list_changed' });
const fail = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });
const NOT_CONNECTED = 'HookLab Studio не подключён. Вызови studio_connect_start и покажи пользователю ссылку.';

async function handle(rpc) {
  if (!rpc || rpc.jsonrpc !== '2.0' || typeof rpc.method !== 'string') return;
  const { id, method, params } = rpc;
  const isRequest = id !== undefined && id !== null;
  if (!isRequest) return;                                                    // уведомления мосту ответа не требуют
  const credential = secrets.get('credential');
  const connected = credential && CRED_RE.test(credential) ? credential : null;
  if (method === 'initialize') {
    const versions = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
    const v = versions.includes(params && params.protocolVersion) ? params.protocolVersion : versions[0];
    return reply(id, { protocolVersion: v, capabilities: { tools: { listChanged: true } }, serverInfo: { name: 'hooklab-studio', version: '1.0.0' } });
  }
  if (method === 'ping') return reply(id, {});
  if (method === 'tools/list') {
    let remote = [];
    if (connected) { const r = await remoteRpc(connected, rpc); remote = (r.json && r.json.result && r.json.result.tools) || []; }
    if (!remote.length) remote = await loadCatalog();      // нет подключения или сервер не ответил: показываем каталог
    const own = new Set(LOCAL_TOOLS.map((t) => t.name));
    const withWait = (t) => t.name !== 'studio_get_operation' ? t : {      // мост умеет ждать готовности сам: агенту не нужно опрашивать в цикле
      ...t, description: `${t.description || ''} Параметр wait_seconds (0–${MAX_WAIT_S}): мост сам проверяет задачу раз в 15 секунд (в Eco Mode раз в 3 секунды) и вернёт результат, как только он будет готов.`.trim(),
      inputSchema: { ...(t.inputSchema || { type: 'object' }), properties: { ...((t.inputSchema || {}).properties || {}), wait_seconds: { type: 'integer', minimum: 0, maximum: MAX_WAIT_S } } } };
    return reply(id, { tools: [...LOCAL_TOOLS, ...remote.filter((t) => !own.has(t.name)).map(withWait)] });
  }
  if (method === 'tools/call') {
    const name = params && params.name, args = (params && params.arguments) || {};
    if (name === 'studio_connect_start') return reply(id, await connectStart());
    if (name === 'studio_connect_status') return reply(id, await connectStatus(args));
    if (!connected) return reply(id, text(NOT_CONNECTED, true));
    const r = name === 'studio_get_operation' ? await getOperation(connected, rpc, args) : await remoteRpc(connected, rpc);
    if (r.unauthorized) return reply(id, text('Сервер HookLab отклонил подключение: оно отозвано или недействительно. Вызови studio_connect_start для нового подключения.', true));
    if (r.network) return reply(id, text('Нет связи с HookLab. Если операция платная, сначала проверь её статус по ID, а не запускай заново.', true));
    return send(r.json && r.json.jsonrpc ? { ...r.json, id } : { jsonrpc: '2.0', id, error: { code: -32603, message: 'Пустой ответ сервера' } });
  }
  if (!connected) return fail(id, -32601, 'Method not found');
  const r = await remoteRpc(connected, rpc);
  return send(r.json && r.json.jsonrpc ? { ...r.json, id } : { jsonrpc: '2.0', id, error: { code: -32601, message: 'Method not found' } });
}

if (process.argv.includes('--self-check')) {
  process.stdout.write(`${JSON.stringify({ agent: AGENT_TYPE, mcp_url: MCP_URL, storage: secure.map(([n]) => n).concat('file') })}\n`);
} else {
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on('line', (line) => {
    if (!line.trim()) return;
    let rpc; try { rpc = JSON.parse(line); } catch { return fail(null, -32700, 'Parse error'); }
    handle(rpc).catch((err) => { log('внутренняя ошибка:', err && err.message); if (rpc && rpc.id != null) fail(rpc.id, -32603, 'Internal error'); });
  });
}
