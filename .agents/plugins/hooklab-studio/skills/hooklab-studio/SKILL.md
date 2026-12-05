---
name: hooklab-studio
description: Connect Claude Code or Codex to HookLab Studio, discover available HookLab tools, run authorized operations, track results and costs, and use the local video reverse-engineering workflow.
---

# HookLab Studio

Use this skill when the user asks to connect to HookLab, use HookLab tools, inspect Studio status/balance/history, or reverse-engineer a video through HookLab Studio.

## Core rules

- HookLab Studio is a bridge to HookLab services, not a separate AI model or chat.
- Routine agent access uses a scoped **connection credential** (`HLSC-`), issued from the signed-in Studio page. A root **Studio key** (`STUDIO-`) exists only for manual REST-client setup and must not be used by the bundled plugin.
- Never ask for an OpenRouter key or any provider key owned by HookLab.
- Never print a Studio key or connection credential in logs, shell output, source files, commits, telemetry or final responses.
- Store secrets only in a secure secret store supported by the host agent. If none exists, ask the user to provide the secret through the supported secure connection flow; do not write it to a plain text file.
- Never invent API endpoints, tool names, balance, prices, task progress or success states.
- Discover the actual tools and schemas from the connected Agent API before calling them.
- Every operation must be scoped to the authenticated HookLab account and this agent connection.
- Do not access the database directly.

## Connection workflow

1. Check whether HookLab Studio is already configured and authenticated.
   If the bundled `hooklab` MCP server is available, begin with `studio_status`; the plugin packages the Studio, video reverse-engineering, and local video-creation Skills together.
2. If not, guide the user to Studio → «Как подключить», download/install the plugin, then have them choose Codex or Claude Code. The account page creates a scoped connection credential and shows it once. Creating a credential alone does not mean the host agent is connected.
3. Accept that credential only in the agent host's secure MCP connection setup. Never ask for the root Studio key for routine calls.
4. Authenticate against the MCP URL configured by the installed plugin. Do not guess or replace the endpoint.
5. Store only the credential form and location explicitly supported by the host environment.
6. Verify authorization using a real status response.
7. Discover the available tools and their server-provided schemas.
8. Do not claim connection success until the server confirms it.

If the plugin is not installed or its configured MCP endpoint is unavailable, report the exact missing step. Do not simulate a connected state.

Bundling a Skill does not imply that its server-side tools or billing entitlements exist; verify discovery before claiming availability.

## Tool selection and billing

- Choose a HookLab tool only when it materially helps the user's request.
- The server is the source of truth for prices, limits, permissions and balance.
- Before a paid operation, state its server-reported price and obtain confirmation unless the user has already clearly authorized that exact operation.
- Use an idempotency key or operation ID when the API supports it.
- After timeout/network interruption, query the existing operation before attempting a new paid request.
- Poll only according to the server's documented interval/backoff. Stop after a terminal state.
- Report success only after the server returns a successful terminal status.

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
