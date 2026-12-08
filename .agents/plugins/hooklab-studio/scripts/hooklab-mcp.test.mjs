// Сквозная проверка локального моста HookLab Studio на поддельном сервере HookLab.
// Запуск:  node --test scripts/hooklab-mcp.test.mjs   (Node 18+, без зависимостей)
//
// Что доказывает этот файл:
//   1. агент видит ВСЕ инструменты Studio сразу, ещё до подключения (иначе Codex, который читает список один раз
//      при старте сеанса, так и остаётся «без studio_status и studio_list_tools»);
//   2. после подтверждения ссылки мост сам сообщает хосту, что список изменился;
//   3. запрос агента доходит до сервера и ответ возвращается обратно (studio_status, hooklab_script);
//   4. подключение переживает перезапуск моста: в новом чате снова привязываться не нужно.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';

const BRIDGE = process.env.BRIDGE || join(dirname(fileURLToPath(import.meta.url)), 'hooklab-mcp.mjs');
const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

// Описания инструментов, как их отдаёт сервер (сокращённо).
const SERVER_TOOLS = [
  { name: 'studio_status', description: 'Проверить авторизацию.', inputSchema: { type: 'object', properties: {} } },
  { name: 'studio_list_tools', description: 'Список инструментов.', inputSchema: { type: 'object', properties: {} } },
  { name: 'hooklab_script', description: 'Сценарий.', inputSchema: { type: 'object', properties: { topic: { type: 'string' } } } },
];

// ------------------------------------------------------------------ поддельный сервер HookLab
async function startMockServer() {
  const state = { pending: new Map(), approved: new Set(), pairBodies: [], mcpCalls: [] };
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      const json = (status, body, headers = {}) => { res.writeHead(status, { 'Content-Type': 'application/json', ...headers }); res.end(JSON.stringify(body)); };
      const bearer = (req.headers.authorization || '').replace(/^Bearer /, '');
      const body = raw ? JSON.parse(raw) : {};
      if (req.method === 'GET' && req.url === '/api/studio/v1/catalog') return json(200, { tools: SERVER_TOOLS });
      if (req.method === 'POST' && req.url === '/api/studio/pair') {
        state.pairBodies.push(body);
        state.pending.set(body.credential_hash, true);
        return json(201, { url: 'https://hooklab.test/studio/connect#TOKEN', verify_code: 'ABC-234', expires_in: 600 });
      }
      if (req.method === 'GET' && req.url === '/api/studio/pair/status') {
        const h = sha256(bearer);
        if (state.approved.has(h)) return json(200, { status: 'connected' });
        return state.pending.has(h) ? json(200, { status: 'pending', expires_in: 500 }) : json(404, { error: { code: 'not_found' } });
      }
      if (req.method === 'POST' && req.url === '/api/studio/mcp') {
        if (!state.approved.has(sha256(bearer))) return json(401, { error: { code: 'studio_unauthorized' } }, { 'WWW-Authenticate': 'Bearer' });
        state.mcpCalls.push(body);
        if (body.method === 'tools/list') return json(200, { jsonrpc: '2.0', id: body.id, result: { tools: SERVER_TOOLS } });
        if (body.method === 'tools/call') {
          const { name, arguments: args } = body.params;
          const value = name === 'studio_status' ? { status: 'authorized', owner: { display_name: 'Аня' } } : { echo: args, tool: name };
          return json(200, { jsonrpc: '2.0', id: body.id, result: { content: [{ type: 'text', text: JSON.stringify(value) }], structuredContent: value } });
        }
        return json(200, { jsonrpc: '2.0', id: body.id, result: {} });
      }
      return json(404, { error: { code: 'not_found' } });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  state.url = `http://127.0.0.1:${server.address().port}`;
  state.approveAll = () => { for (const h of state.pending.keys()) state.approved.add(h); };
  state.revokeAll = () => state.approved.clear();
  state.close = () => new Promise((r) => server.close(r));
  return state;
}

// ------------------------------------------------------------------ запуск моста как это делает хост (stdio, JSON по строке)
function startBridge(serverUrl, home, agent = 'codex') {
  const child = spawn(process.execPath, [BRIDGE], {
    env: { ...process.env, HOOKLAB_STUDIO_URL: serverUrl, HOOKLAB_STUDIO_HOME: home, HOOKLAB_STUDIO_NO_KEYCHAIN: '1', HOOKLAB_AGENT_TYPE: agent },
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  const waiting = new Map();
  const notifications = [];
  createInterface({ input: child.stdout }).on('line', (line) => {
    const msg = JSON.parse(line);
    if (msg.id !== undefined && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
    else if (msg.method) notifications.push(msg);
  });
  let nextId = 1;
  const rpc = (method, params = {}) => new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => reject(new Error(`нет ответа на ${method}`)), 15000);
    waiting.set(id, (m) => { clearTimeout(timer); resolve(m); });
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  });
  const call = async (name, args = {}) => (await rpc('tools/call', { name, arguments: args })).result;
  const toolNames = async () => ((await rpc('tools/list')).result.tools || []).map((t) => t.name);
  return { rpc, call, toolNames, notifications, close: () => child.kill() };
}

async function withWorld(fn, agent) {
  const server = await startMockServer();
  const home = mkdtempSync(join(tmpdir(), 'hooklab-bridge-'));
  const bridge = startBridge(server.url, home, agent);
  try { await bridge.rpc('initialize', { protocolVersion: '2025-06-18' }); await fn({ server, bridge, home }); }
  finally { bridge.close(); await server.close(); rmSync(home, { recursive: true, force: true }); }
}

// ------------------------------------------------------------------ проверки
test('до подключения агент уже видит все инструменты Studio', async () => {
  await withWorld(async ({ bridge }) => {
    const names = await bridge.toolNames();
    for (const need of ['studio_connect_start', 'studio_connect_status', 'studio_status', 'studio_list_tools', 'hooklab_script']) {
      assert.ok(names.includes(need), `в списке нет ${need}: ${names.join(', ')}`);
    }
  });
});

test('вызов инструмента до подключения подсказывает, что делать', async () => {
  await withWorld(async ({ bridge }) => {
    const r = await bridge.call('studio_status');
    assert.equal(r.isError, true);
    assert.match(r.content[0].text, /studio_connect_start/);
  });
});

test('полный путь: ссылка, подтверждение, уведомление об изменении списка, запрос и ответ', async () => {
  await withWorld(async ({ server, bridge }) => {
    const init = await bridge.rpc('initialize', { protocolVersion: '2025-06-18' });
    assert.equal(init.result.capabilities.tools.listChanged, true);

    const start = (await bridge.call('studio_connect_start')).structuredContent;
    assert.equal(start.status, 'pending');
    assert.equal(start.verify_code, 'ABC-234');
    assert.match(start.url, /^https:\/\/hooklab\.test\/studio\/connect#/);

    // пока человек не ввёл ключ, мост честно говорит «ожидание»
    assert.equal((await bridge.call('studio_connect_status')).structuredContent.status, 'pending');

    server.approveAll();                                             // человек ввёл STUDIO- на странице HookLab
    const done = (await bridge.call('studio_connect_status')).structuredContent;
    assert.equal(done.status, 'connected');
    assert.ok(bridge.notifications.some((n) => n.method === 'notifications/tools/list_changed'), 'хост не уведомлён о смене списка');

    // запрос уходит на сервер, ответ возвращается агенту
    const status = (await bridge.call('studio_status')).structuredContent;
    assert.deepEqual([status.status, status.owner.display_name], ['authorized', 'Аня']);
    const script = (await bridge.call('hooklab_script', { topic: 'ниши' })).structuredContent;
    assert.deepEqual([script.tool, script.echo.topic], ['hooklab_script', 'ниши']);
  });
});

test('подключение переживает перезапуск моста (новый чат не просит ссылку)', async () => {
  const server = await startMockServer();
  const home = mkdtempSync(join(tmpdir(), 'hooklab-bridge-'));
  try {
    const first = startBridge(server.url, home);
    await first.rpc('initialize', { protocolVersion: '2025-06-18' });
    await first.call('studio_connect_start');
    server.approveAll();
    assert.equal((await first.call('studio_connect_status')).structuredContent.status, 'connected');
    first.close();

    const second = startBridge(server.url, home);                    // «новый чат»: новый процесс моста, та же папка секретов
    await second.rpc('initialize', { protocolVersion: '2025-06-18' });
    assert.equal((await second.call('studio_status')).structuredContent.status, 'authorized');
    assert.equal((await second.call('studio_connect_start')).structuredContent.status, 'connected');   // повторная ссылка не нужна
    assert.equal(server.pairBodies.length, 1);
    second.close();
  } finally { await server.close(); rmSync(home, { recursive: true, force: true }); }
});

test('отозванное подключение: агент получает понятную подсказку, а не пустую ошибку', async () => {
  await withWorld(async ({ server, bridge }) => {
    await bridge.call('studio_connect_start');
    server.approveAll();
    await bridge.call('studio_connect_status');
    server.revokeAll();
    const r = await bridge.call('studio_status');
    assert.equal(r.isError, true);
    assert.match(r.content[0].text, /studio_connect_start/);
  });
});

test('агент называется по семейству: Claude и Codex, без дат и «Другой агент»', async () => {
  await withWorld(async ({ server, bridge }) => {
    await bridge.call('studio_connect_start');
    assert.deepEqual([server.pairBodies[0].agent_type, server.pairBodies[0].name], ['claude', 'Claude']);
  }, 'claude');
  await withWorld(async ({ server, bridge }) => {
    await bridge.call('studio_connect_start');
    assert.deepEqual([server.pairBodies[0].agent_type, server.pairBodies[0].name], ['chatgpt', 'Codex']);
  }, 'chatgpt');
});
