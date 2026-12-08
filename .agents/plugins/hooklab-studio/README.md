# HookLab Studio plugin (preview)

One install bundles the HookLab Studio Skill, video reverse-engineering workflow, and the project's local video-creation Skills. It also declares the remote HookLab MCP endpoint.

## Included Skills

- `hooklab-studio` — account connection, server tools, safety and billing.
- `reverse-any-video` — local video analysis and reconstruction.
- `hyperframes`, `hyperframes-cli`, `hyperframes-registry`, `remotion-to-hyperframes` — local motion/video authoring.
- `figma`, `slideshow`, `style-sampling`, `media-use` — supporting design and media workflows.

Reverse-video is coordinated through `studio_video_reverse_quote`, `studio_start_video_reverse`, `studio_complete_video_reverse`, and `studio_get_video_reverse_operation`. The video itself stays local. The first successful reconstruction is free; later runs reserve 2 tokens and are refunded on failure, as confirmed by the server.

Skills are bundled under `skills/`; installing this package makes them available together. Their detailed files are copied from the repository's `.agents/skills/` tree.

## Connection

Plugin ships a local stdio MCP bridge (`scripts/hooklab-mcp.mjs`, Node 18+, no dependencies). It adds two tools, `studio_connect_start` and `studio_connect_status`, and forwards all other calls to `https://hooklab-hooklab.waw0.amvera.tech/api/studio/mcp`.

1. Install the plugin and tell the agent: «Подключи HookLab Studio».
2. The agent shows a one-time link (valid 10 minutes) and a short check code.
3. Open the link, compare the code with the chat and enter your `STUDIO-` key in the form on the HookLab page. The key is never sent to the agent, a URL, a shell command or a file.
4. The server verifies the key and activates the connection. The agent reports success only after the server confirms it.

How the credential reaches the agent: the bridge creates the `HLSC-` credential locally, sends the server only its SHA-256 and keeps the credential in the OS secret store (macOS Keychain, libsecret, Windows DPAPI). Without a system store it falls back to a `0600` file and says so. `HOOKLAB_STUDIO_URL` overrides the server address for testing.

Support status: Claude Code reads `.mcp.json` (`${CLAUDE_PLUGIN_ROOT}`). For Codex the bundled `mcp.json` and `agents/openai.yaml` use the same bridge with `HOOKLAB_AGENT_TYPE=codex`; this has not been verified on a released Codex build. If the plugin is not picked up, register the bridge manually, e.g. `codex mcp add hooklab --env HOOKLAB_AGENT_TYPE=codex -- node /path/to/scripts/hooklab-mcp.mjs`, and check the result with `studio_status`.

Manual/legacy path for REST clients: create a root key in Studio and exchange it at `POST /api/studio/connect`.

## Hosts and sign-in

Sign-in looks the same everywhere: a HookLab page opens, you enter only your `STUDIO-` key, a short welcome plays and the agent is connected. In Studio the connections are simply named Claude and Codex (several of one kind: Codex 2). The connection is remembered, so a new chat does not ask for a link again.

| Host | How it connects |
| --- | --- |
| Codex, Claude Code | This plugin. Say «Подключи HookLab Studio». The bridge also lists every Studio tool right away and tells the host when the list changes after connecting. |
| Claude Desktop | Register the bridge in `claude_desktop_config.json` (`mcpServers.hooklab`: `command: node`, `args: [".../scripts/hooklab-mcp.mjs"]`, `env: {"HOOKLAB_AGENT_TYPE": "claude"}`), restart, then say «Подключи HookLab Studio». Not verified on every release. |
| ChatGPT and Claude in the browser | No bridge needed. Add a custom connector with the server address `https://hooklab-hooklab.waw0.amvera.tech/api/studio/mcp`. The host starts OAuth by itself, opens the same HookLab page, you enter your `STUDIO-` key and return to the chat. |

`HOOKLAB_AGENT_TYPE` accepts `codex`, `claude_code`, `claude`, `chatgpt`; it only affects the label shown in Studio. Test the bridge with `node --test scripts/hooklab-mcp.test.mjs`.
