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

MCP URL: `https://hooklab-hooklab.waw0.amvera.tech/api/studio/mcp`

Download the archive from Studio → «Как подключить» while signed in. Install the plugin in Codex or Claude Code, then create the matching connection there. The site creates a scoped `HLSC-` credential and shows it once; entering that credential in the host's secure MCP authorization is the step that actually connects the agent. The root `STUDIO-` key is not used by the bundled plugin, and no user secrets are stored in the package.

Codex requests authorization through the plugin's API-key flow. Claude Code reads `HOOKLAB_STUDIO_CREDENTIAL` from the environment used to launch Claude Code. Create a Claude credential in Studio → «Как подключить», save it in your local environment or secret manager, and restart Claude Code. Confirm a working setup with the real `studio_status` response.

The MCP endpoint is included in source but becomes reachable only after the updated HookLab server is deployed.
