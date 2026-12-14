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
  { name: 'studio_get_operation', description: 'Статус задачи.', inputSchema: { type: 'object', properties: { task_id: { type: 'string' } } } },
  { name: 'studio_status', description: 'Проверить авторизацию.', inputSchema: { type: 'object', properties: {} } },
  { name: 'studio_list_tools', description: 'Список инструментов.', inputSchema: { type: 'object', properties: {} } },
  { name: 'hooklab_script', description: 'Сценарий.', inputSchema: { type: 'object', properties: { topic: { type: 'string' } } } },
];

// ------------------------------------------------------------------ поддельный сервер HookLab
async function startMockServer() {
  const state = { pending: new Map(), approved: new Set(), pairBodies: [], mcpCalls: [], opChecks: [], opRunningFor: 2, created: 0 };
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
          if (name === 'studio_get_operation') {                                   // задача «выполняется» первые opRunningFor проверок
            state.opChecks.push({ at: Date.now(), args });
            const done = state.opChecks.length > state.opRunningFor;
            const task = { id: args.task_id, status: done ? 'done' : 'running', ...(done ? { billing: { receipt_line: 'Списано: 1 токен · Баланс: 9 токенов' } } : { poll: { retry_after_seconds: 15, do_not_resubmit: true } }) };
            return json(200, { jsonrpc: '2.0', id: body.id, result: { content: [{ type: 'text', text: JSON.stringify({ task }) }], structuredContent: { task } } });
          }
          if (name.startsWith('hooklab_')) state.created += 1;                     // сколько раз реально запускали платную задачу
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
function startBridge(serverUrl, home, agent = 'codex', extraEnv = {}) {
  const child = spawn(process.execPath, [BRIDGE], {
    env: { ...process.env, HOOKLAB_STUDIO_URL: serverUrl, HOOKLAB_STUDIO_HOME: home, HOOKLAB_STUDIO_NO_KEYCHAIN: '1', HOOKLAB_AGENT_TYPE: agent, ...extraEnv },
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

async function withWorld(fn, agent, extraEnv = {}) {
  const server = await startMockServer();
  const home = mkdtempSync(join(tmpdir(), 'hooklab-bridge-'));
  const bridge = startBridge(server.url, home, agent, extraEnv);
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

test('четыре разных агента: имя берётся из типа подключения (ChatGPT, Claude, Codex, Claude Code)', async () => {
  for (const [agent, name] of [['claude', 'Claude'], ['chatgpt', 'ChatGPT'], ['codex', 'Codex'], ['claude_code', 'Claude Code']]) {
    await withWorld(async ({ server, bridge }) => {
      await bridge.call('studio_connect_start');
      assert.deepEqual([server.pairBodies[0].agent_type, server.pairBodies[0].name], [agent, name]);
    }, agent);
  }
});

// ------------------------------------------------------------------ опрос задач: не чаще раза в интервал, без повторного запуска
// В тесте интервал сокращён до 300 мс (HOOKLAB_POLL_MS), в бою он 15 секунд.
async function connected(bridge, server) {
  await bridge.call('studio_connect_start'); server.approveAll(); await bridge.call('studio_connect_status', { wait_seconds: 5 });
}
const TASK = 'a'.repeat(32);

test('агент торопится: проверки одной задачи идут не чаще интервала и не создают новую задачу', async () => {
  await withWorld(async ({ server, bridge }) => {
    await connected(bridge, server);
    const created = server.created;
    const statuses = [];
    for (let i = 0; i < 3; i++) {                                              // три подряд вызова без пауз, как у «нетерпеливого» агента
      const r = await bridge.call('studio_get_operation', { task_id: TASK });
      statuses.push(r.structuredContent.task.status);
    }
    assert.deepEqual(statuses, ['running', 'running', 'done']);
    const gaps = server.opChecks.slice(1).map((c, i) => c.at - server.opChecks[i].at);
    assert.equal(gaps.length, 2);
    for (const gap of gaps) assert.ok(gap >= 250, `интервал между проверками ${gap} мс меньше 300`);
    assert.equal(server.created, created, 'проверка статуса не должна запускать платную задачу заново');
  }, 'codex', { HOOKLAB_POLL_MS: '300' });
});

test('wait_seconds: один вызов ждёт готовности сам, проверяя раз в интервал; параметр серверу не уходит', async () => {
  await withWorld(async ({ server, bridge }) => {
    await connected(bridge, server);
    const r = await bridge.call('studio_get_operation', { task_id: TASK, wait_seconds: 5 });
    assert.equal(r.structuredContent.task.status, 'done');
    assert.equal(server.opChecks.length, 3);                                   // 2 раза «выполняется» + готово: всё в одном вызове
    assert.ok(server.opChecks.every((c) => c.args.wait_seconds === undefined), 'wait_seconds относится к мосту, серверу его отдавать нельзя');
    assert.match(r.structuredContent.task.billing.receipt_line, /^Списано: 1 токен · Баланс: \d+ токенов$/);
  }, 'codex', { HOOKLAB_POLL_MS: '300' });
});

test('готовая задача проверяется сразу, без искусственной паузы', async () => {
  await withWorld(async ({ server, bridge }) => {
    await connected(bridge, server);
    server.opRunningFor = 0;
    const t0 = Date.now();
    const r = await bridge.call('studio_get_operation', { task_id: TASK });
    assert.equal(r.structuredContent.task.status, 'done');
    assert.ok(Date.now() - t0 < 250, 'Eco-результат готов сразу, ждать интервал незачем');
  }, 'codex', { HOOKLAB_POLL_MS: '300' });
});

test('в списке инструментов у studio_get_operation есть wait_seconds', async () => {
  await withWorld(async ({ bridge }) => {
    const tools = (await bridge.rpc('tools/list')).result.tools;
    const op = tools.find((t) => t.name === 'studio_get_operation');
    assert.equal(op.inputSchema.properties.wait_seconds.maximum, 45);
    assert.match(op.description, /15 секунд/);
  });
});
