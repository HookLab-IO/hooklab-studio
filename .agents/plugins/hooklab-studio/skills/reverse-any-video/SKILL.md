---
name: reverse-any-video
description: Analyze a user-provided video locally and rebuild its scenes, editable graphics, typography and motion as an editable project without paid APIs, cloud rendering or owner-side compute costs.
---

# Reverse a video locally

Use this skill only for video files the user has the right to analyze and use. The default workflow is local and must not create paid service usage or server-side compute costs for HookLab.

Read `references/start.md` before setup, then `references/animated.md`, `references/people.md` and `references/match.md` as relevant. For HookLab Studio billing and access, follow the bundled `hooklab-studio` skill and its `references/video-engine.md`.

## Non-negotiable constraints

- This feature is available only through HookLab Studio.
- First successfully completed operation per HookLab account is free; later operations cost 2 HookLab tokens. The server decides entitlement and charges.
- Do not call paid AI APIs, HeyGen, HyperFrames Pro Reverse, `hyperframes reverse start`, paid cloud render or paid credits.
- Do not run heavy video rendering on HookLab servers. Process on the user's local machine/agent environment.
- Do not upload source video to a third party without explicit consent.
- Do not overwrite or delete the original.
- Do not claim pixel-perfect recovery of hidden project layers or assets.

## Local workflow

1. If HookLab MCP is connected, call `studio_video_reverse_quote`. If the server reports a nonzero price, tell the user and obtain consent before starting.
2. Generate a unique 8–64 character `idempotency_key`, call `studio_start_video_reverse` once, and retain both that key and its operation ID. On an unclear response, retry with the same key or query `studio_get_video_reverse_operation`; do not start a second operation.
3. Check local access to the source file and inspect `ffmpeg`, `ffprobe`, Python and required local libraries.
4. Probe the video: dimensions, duration, frame rate, timebase, codecs and audio tracks.
5. Detect scene changes with PySceneDetect and verify cuts visually; extract representative frames/contact sheets locally.
6. Analyze text, graphics, motion, color, camera movement and audio locally.
7. Build a scene table and reconstruction plan, then rebuild editable overlays and motion with HTML/CSS/SVG/GSAP or a suitable local project framework.
8. Keep complex live-action footage as the original video layer when a clean reconstruction is not feasible. Do not use a paid person re-shoot service.
9. Render locally and compare representative frames, timing, duration and audio sync.
10. Call `studio_complete_video_reverse` with `success=true` only when the deliverable is ready; use `success=false` after a failed run so the server returns any reserved tokens.
11. Deliver the editable project, preview and `REVERSE.md` with approximations and QA notes.

If HookLab MCP is unavailable, follow the local workflow only when the user explicitly requested a local, non-billed reconstruction. Never claim an operation was billed or counted without a real server response.

## Frame rate

Preserve the source frame rate for accurate comparison. For new motion graphics, 60 FPS may be used as a target if the local renderer and device support it. Never fabricate a 60 FPS guarantee.

## User communication

Before a large reconstruction, show a concise storyboard/plan unless the user explicitly asked for autonomous execution. Be clear about which elements can be recreated as editable layers and which must remain original footage or approximations.

If local dependencies are missing, report exactly what is missing. Do not install system packages or large models without permission. Do not fall back to paid cloud tools.
