# Local reverse-engineering preflight

This reference replaces the upstream paid Reverse flow. It is written for local processing only.

## Before starting

1. Confirm the user supplied a local video or an explicitly authorized public URL.
2. Confirm that the user has the right to analyze and reuse the material.
3. Keep the original file unchanged.
4. Check local tools:
   - `ffmpeg -version`
   - `ffprobe -version`
   - Python availability
   - `python -c "import cv2"` if OpenCV is needed
   - `python -c "import scenedetect"` if PySceneDetect is needed
5. Check available disk space and output folder.
6. Do not run any command that invokes paid features, remote rendering, subscription prompts or external generation.

## If dependencies are missing

- Explain which local dependency is missing.
- Ask before installing packages or downloading large local models.
- Do not install global packages or alter shell profiles without permission.
- Do not use HeyGen, HyperFrames Pro Reverse, cloud render or paid API as a fallback.

## HookLab Studio billing

The first successfully completed operation for a HookLab account is free; subsequent operations cost 2 tokens. The Agent API is the source of truth. Do not locally calculate or charge tokens. If Studio is not connected, stop and direct the user to the official HookLab Studio connection flow.

## Expected duration

Do not promise a fixed completion time. Runtime depends on duration, resolution, codec, scene count, local CPU/GPU, disk speed and whether local transcription is enabled.

## Handover

Deliver:
- editable project folder;
- preview render;
- `REVERSE.md`;
- scene table and QA notes;
- list of approximations and missing elements.

Do not claim the result is pixel-perfect unless frame-by-frame review actually supports that claim.
