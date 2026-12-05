# HookLab Studio local Video Engine

Use the bundled `video-engine-spec.md` as the workflow specification. It describes intended local behavior; verify server-side tools and billing state from the connected MCP server before reporting that an operation is available.

## Required defaults

- Local processing only.
- No paid API, HeyGen, Pro-only reverse feature, cloud render or paid credits.
- Keep the source unchanged.
- Preserve source FPS for comparison.
- 60 FPS is a target only for new motion projects when locally supported.
- First successful Studio operation is free; subsequent operations cost 2 tokens, confirmed by Agent API.

## Local tool checks

Use only installed/approved tools:
- FFmpeg/ffprobe;
- PySceneDetect;
- OpenCV;
- Python;
- local Whisper if requested and installed;
- local HTML/CSS/SVG/GSAP or local project renderer.

Do not install packages or download models without permission.
