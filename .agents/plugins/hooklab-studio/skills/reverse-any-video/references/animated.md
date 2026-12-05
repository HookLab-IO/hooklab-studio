# Animated, illustrated and 3D source videos

A finished animation usually does not contain its original layers, rig, geometry, textures or project timeline. Reconstruct only what can be inferred from visible frames.

## Editable vs. preserved elements

**Usually editable:**
- titles, captions and labels;
- flat shapes and simple diagrams;
- simple gradients, glows, wipes and masks;
- basic camera moves over a still plate;
- UI elements and simple vector graphics.

**Usually preserved as source footage or approximated:**
- complex character animation;
- fluid simulations, particles and smoke;
- intricate 3D scenes;
- morphing illustrations;
- detailed painted textures.

## Workflow

1. Detect and verify scene cuts.
2. Extract frame sequences around entrances, exits and transitions.
3. Separate what can be redrawn from what must remain a source-video layer.
4. Create an editable storyboard and timing sheet.
5. Rebuild simple graphics locally with SVG/CSS/GSAP or a local 3D tool.
6. Keep difficult animation as original footage rather than invoking a paid video generator.
7. Compare local preview frames and document approximations.

Never call HyperFrames Pro Reverse, HeyGen, paid generation APIs or cloud rendering in this workflow.
