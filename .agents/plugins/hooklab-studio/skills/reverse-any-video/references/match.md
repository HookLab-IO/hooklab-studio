# Matching timing, typography and motion locally

The goal is a faithful, editable approximation, not an unsupported promise of exact source-project recovery.

## Timing

- Preserve the source FPS and timebase for frame-accurate work.
- Record every cut and the first/last frame of major elements.
- Use frame numbers as the primary reference; convert to seconds only for the target renderer.
- Check entrances, exits, wipes, flashes and dissolves around the exact frames where they occur.

## Typography

- Measure text bounding boxes from source frames.
- Match size, line-height, tracking, weight and alignment.
- Prefer fonts bundled with the project or legally available fonts.
- If the exact font is unavailable, use a visually similar substitute and record it in `REVERSE.md`.

## Color and surfaces

- Sample representative areas across several frames.
- Recreate gradients, borders, glass-like surfaces and shadows with editable CSS/SVG layers.
- Keep contrast and readability.
- Avoid excessive blur/glow that makes the output heavier and less legible.

## Motion recipes

- Directional reveal: animate a clip-path or mask.
- Gradient text: use background clipping with a transparent text fill.
- Glass-like text: use a translucent fill, restrained highlights and a subtle edge; use displacement only if the local renderer supports it smoothly.
- Motion blur: apply only during fast movement and verify it does not reduce readability.
- Ghost trail: use a small number of lower-opacity duplicates; avoid heavy stacks.
- Glow: use restrained shadows and animate opacity/radius rather than running a permanent blur.
- Wipes: use masks/clip-path with measured start/end frames.
- Grain: use a subtle deterministic texture only if it materially contributes to the source look.

## QA

- Compare representative frames side by side.
- Use SSIM/PSNR or pixel diff as supporting metrics, not as the only quality criterion.
- Check source and output duration, FPS, aspect ratio and audio synchronization.
- Inspect fast motion and scene boundaries manually.
- Document any mismatch that cannot be resolved locally.
