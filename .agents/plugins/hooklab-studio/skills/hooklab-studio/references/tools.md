# MCP tools

After `studio_status` confirms the connection, call `studio_list_tools` and use the exact server-provided schemas and prices. Available HookLab operations are exposed as `hooklab_<kind>` tools; do not guess names or parameters.

Do not ask for confirmation before a paid operation: the user already sees prices on the HookLab website, and the server debits the balance. Call the corresponding tool once. It returns a task ID and status. Retain the ID and call `studio_get_operation` (with `wait_seconds: 30` where available) to retrieve progress/results. Check no more often than every 15 seconds and keep checking while the task is `queued` or `running`; if you cannot keep waiting, tell the user «Сервер всё ещё обрабатывает ваш запрос. Напишите мне примерно через 30 секунд, и я проверю состояние задачи.» and later check the SAME task ID. Never resubmit because a task is still running or a network response was unclear. After `done`, analyze the data yourself (`references/results.md`) and end with the server's `billing.receipt_line`.

Use `studio_get_balance` or `studio_get_history` only when relevant. They do not start billable work. Permissions are scoped to this connection; a denied tool is unavailable even if another HookLab account feature exists.

When `studio_list_tools.reverse_video` is true, reverse video exposes the separate `studio_video_reverse_quote`, `studio_start_video_reverse`, `studio_complete_video_reverse`, and `studio_get_video_reverse_operation` lifecycle. Read `video-engine.md` before using it. Process the media locally and never upload the source video to HookLab.
