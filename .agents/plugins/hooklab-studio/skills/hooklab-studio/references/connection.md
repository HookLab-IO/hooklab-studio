# Studio connection

Use the configured HookLab MCP URL from the installed plugin. In production it must use HTTPS. Never guess or replace the endpoint.

1. Check for an existing authorized connection with `studio_status`.
2. If absent, direct the user to Studio → «Как подключить». They download/install the plugin and choose Codex or Claude Code; the signed-in page issues a scoped `HLSC-` connection credential and shows it once.
3. Enter that credential only in the agent host's secure MCP authorization flow. Never ask for the root `STUDIO-` key for routine plugin access.
4. The plugin connects to `/api/studio/mcp`. Codex uses the plugin's API-key authorization prompt. Claude Code uses `HOOKLAB_STUDIO_CREDENTIAL` through a protected environment/secret store.
5. Confirm the connection using the real `studio_status` response, then discover current tools and schemas with `studio_list_tools`.

For a separate manual REST client only, the signed-in user may create a root Studio key and exchange it once at `POST /api/studio/connect`; keep the returned scoped credential secure. Never put either secret in a URL, source file, shell history, telemetry or log. Do not retry issuance after an unclear response until the user checks Studio connections.
