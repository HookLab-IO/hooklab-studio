# HookLab Studio

Plugin marketplace for Codex and Claude Code. Connects your agent to HookLab tools and bundles video reverse-engineering and creation Skills.

## Install in Codex

1. Run `codex plugin marketplace add HookLab-IO/hooklab-studio`.
2. In Codex, open **Plugins**, choose the `hooklab-local` marketplace, and install **HookLab Studio**.
3. Sign in to HookLab, open Studio → **Как подключить**, and create a Codex credential. Enter it in the plugin authorization prompt.

The MCP server exposes HookLab niche search, trends, idea scoring, scripts, TikTok analysis, and locally processed video-reverse billing/status tools. Video media stays on the user's machine.

## Install in Claude Code

1. In Claude Code, run `/plugin marketplace add HookLab-IO/hooklab-studio`.
2. Run `/plugin`, open **Discover**, and install **HookLab Studio** from `hooklab-studio`.
3. Set `HOOKLAB_STUDIO_CREDENTIAL` in the environment used to launch Claude Code, then restart Claude Code. Create a Claude credential in HookLab Studio → **Как подключить**; the plugin reads it from that environment variable.

You can also use the CLI: `claude plugin marketplace add HookLab-IO/hooklab-studio`, then `claude plugin install hooklab-studio@hooklab-studio`.

## Bundled skills

Ten Skills ship with the plugin: HookLab Studio, reverse-any-video, Figma, HyperFrames, HyperFrames CLI and registry, media-use, Remotion-to-HyperFrames, slideshow, and style-sampling.

## Licensing

HookLab-specific plugin materials are proprietary to HookLab. Bundled upstream Skills are from [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes), licensed under Apache-2.0; see `THIRD_PARTY_NOTICES.md` and the included license copy.
