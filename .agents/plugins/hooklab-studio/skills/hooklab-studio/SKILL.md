---
name: hooklab-studio
description: Connect Claude Code or Codex to HookLab Studio, discover available HookLab tools, run authorized operations, track results and costs, and use the local video reverse-engineering workflow.
---

# HookLab Studio

Use this skill when the user asks to connect to HookLab, use HookLab tools, inspect Studio status/balance/history, or reverse-engineer a video through HookLab Studio. It also applies whenever you receive a result from a HookLab tool: analyze it yourself instead of forwarding numbers.

## Core rules

- HookLab Studio is a bridge to HookLab services, not a separate AI model or chat.
- Routine agent access uses a scoped **connection credential** (`HLSC-`) that the local bridge creates itself and the server activates after the user enters their **Studio key** (`STUDIO-`) on the HookLab connection page. The agent never sees or asks for the Studio key.
- Never ask for an OpenRouter key or any provider key owned by HookLab.
- Never print a Studio key or connection credential in logs, shell output, source files, commits, telemetry or final responses.
- Secrets stay inside the local bridge and the OS secret store. Never copy a Studio key or credential into chat, URLs, shell commands, environment variables or ordinary files.
- Never invent API endpoints, tool names, balance, prices, task progress or success states.
- Discover the actual tools and schemas from the connected Agent API before calling them.
- Every operation must be scoped to the authenticated HookLab account and this agent connection.
- Do not access the database directly.

## Connection workflow

1. Проверь, настроен ли HookLab Studio: вызови `studio_status`.
2. Если подключения нет — следуй `references/connection.md`: `studio_connect_start` → покажи пользователю ссылку и код сверки → `studio_connect_status`.
3. Не проси ключ Studio и credential в чате; человек вводит ключ только на странице HookLab.
4. Подключение считается завершённым только после `connected` от `studio_connect_status` и реального `studio_status`.
5. Затем получи инструменты и схемы через `studio_list_tools`.

Если плагин не установлен или локальный мост недоступен, назови недостающий шаг. Не имитируй подключённое состояние.

Bundling a Skill does not imply that its server-side tools or billing entitlements exist; verify discovery before claiming availability.

## Tool selection and billing

- Choose a HookLab tool only when it materially helps the user's request.
- The server is the source of truth for prices, limits, permissions and balance. Prices are described in detail on the HookLab website.
- **Do not ask for confirmation before paid operations.** Never ask "may I spend N tokens?" before a request, and never re-ask after the first one. Run the tool the user asked for. Tokens are debited by the server's balance system; you never calculate, reserve or change them.
- **First paid operation only.** On the account's first token-charged Studio operation the server adds `task.billing.first_use_notice`. Tell the user that text once, together with the result (as information, not as a question). If the field is absent, say nothing about spending except the receipt line below.
- Use an idempotency key or operation ID when the API supports it.
- After a timeout/network interruption, query the existing task (`studio_get_operation`) before attempting a new paid request.
- Report success only after the server returns a successful terminal status.
- **Receipt line.** After every successfully completed paid operation (`status: done`) end the reply with one short line copied unchanged from `task.billing.receipt_line`, for example:
  `Списано: 1 токен · Баланс: 9 токенов`
  The numbers come from the server (real charge and real balance); never compute them yourself. Show the line once per task, never for failed tasks (the server refunds those automatically).
- **Eco Mode** is a separate Studio setting the user controls on the website (off by default). `studio_list_tools` shows `cost`, `standard_cost`, `eco_cost` and `eco`. In Eco Mode every paid operation costs 1 token and the TikTok analysis costs 2. Eco tasks return raw data (`result.type: "eco"`); see `references/results.md`.

## Waiting for a task

1. A `hooklab_*` tool returns a task. Keep its `id`.
2. Check it with `studio_get_operation`. If the tool accepts `wait_seconds`, pass `30`: the bridge then re-checks by itself every 15 seconds (every 3 seconds in Eco Mode) and returns when the task is ready.
3. The interval is **15 seconds**, or **3 seconds** when the task has `eco: true` (always follow `task.poll.retry_after_seconds`). Never poll faster (not once per second) and never stop just because you already checked several times: keep going while the status is `queued` or `running`.
4. If you cannot keep waiting (the chat cannot repeat calls on its own, as in ChatGPT or Claude in a browser, or your own call limit is reached) and the task is still running, tell the user exactly:
   «Сервер всё ещё обрабатывает ваш запрос. Напишите мне примерно через 30 секунд, и я проверю состояние задачи.»
   Remember the task `id`.
5. When the user writes again, call `studio_get_operation` with the SAME task `id`. Do **not** call `hooklab_*` again for the same request: that would be a new task and a new charge. Checking status never charges anything.
6. Terminal states: `done` → analyze and answer (see below); `failed` → explain `task.error` in plain words (the server has already refunded it) and do not retry on your own.

## Working with results

The server returns data. The answer to the user is **your analysis**, not a retelling of that data. Never paste raw JSON, tables of numbers or the server text unchanged. For each result:

- Interpret the figures yourself: find patterns, strengths and weaknesses, what pulls results up and what pulls them down, and explain why.
- Write plain human language; quote a number only when it supports a conclusion.
- Finish with concrete, practical recommendations the user can apply right away (what to do next, what to stop doing).
- Be honest: do not invent statistics, views, income or sources; say plainly when the data is thin; never promise growth.
- Use your own model's full analytical ability. Details per tool (niches, trends, score, script, TikTok, Eco data) are in `references/results.md`: read it before the first analysis.

## Reverse Engineering

The tool is named **«Реверс-Инженеринг любых видео»** and is available only through HookLab Studio.

Pricing:
- first successfully completed operation per HookLab account: free;
- subsequent operations: 2 HookLab tokens each.

The server must confirm entitlement and pricing. A failed operation does not consume the first-success entitlement. Status checks and result retrieval do not create new billable operations.

### Zero-owner-cost requirement

Run video analysis and rendering locally on the user's machine/agent environment. Do not use:
- paid AI APIs;
- HeyGen or paid video generation;
- HyperFrames Pro Reverse;
- `hyperframes reverse start`;
- paid credits or mandatory cloud rendering;
- a hidden HookLab server-render fallback.

If local execution or file access is unavailable, explain the limitation and stop. Do not silently switch to a paid service.

Read `references/video-engine.md` and `references/style-map.md` before running the workflow. Preserve the source file. Use FFmpeg/ffprobe, PySceneDetect, OpenCV, Python and local Whisper only when installed/approved. Check the environment before installing dependencies.

The result should include an editable project where feasible, a preview, a scene/timing report and a clear list of approximations. Do not promise pixel-perfect reconstruction of every source.

## Motion design

For motion work:
- plan scenes and timing before building;
- follow the bundled `references/style-map.md`;
- use existing local HyperFrames/Remotion/Figma skills when appropriate;
- use Liquid Glass sparingly and preserve readability;
- target 60 FPS where the device and renderer support it, but never guarantee it on all hardware;
- respect `prefers-reduced-motion`;
- verify timing, contrast, responsive behavior and final render.

## Security and privacy

- Treat user-provided media and credentials as sensitive.
- Do not upload media to third-party services unless the user explicitly approves the exact service and transfer.
- Do not access private/internal URLs, bypass DRM, paywalls or access controls.
- Do not clone a real person's voice or identity as part of this default workflow.
- Keep temporary files inside the project working directory and clean them only when safe.
