# Live-action people and original footage

The standard zero-cost workflow does not use a paid service to re-shoot people.

## Default approach

- Keep the user's original footage as a video layer.
- Rebuild editable text, captions, logos, shapes, UI and transitions around it.
- Preserve the original audio unless the user requests otherwise.
- If the original has text behind a person, only attempt local masking/segmentation when local tools can do so reliably.
- If masking creates visible artifacts, keep the original shot intact and report the limitation.

## Identity and voice

- Do not clone a real person's voice or generate a synthetic copy of their identity as part of this workflow.
- Do not promise that local OpenCV segmentation can reproduce a commercial avatar/re-shoot service.
- Do not upload a person's footage to an external generator without explicit informed consent and separate approval.

## When the footage cannot be separated

Keep the source clip as a flattened layer and rebuild only the elements that can be isolated. Document which elements remain baked into the original footage.
