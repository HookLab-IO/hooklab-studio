# HookLab Studio

Plugin marketplace for Codex and Claude Code. Connects your agent to HookLab tools and bundles video reverse-engineering and creation Skills.

## Install in Codex

1. Run `codex plugin marketplace add HookLab-IO/hooklab-studio`.
2. In Codex, open **Plugins**, choose the `hooklab-local` marketplace, and install **HookLab Studio**.
3. Tell the agent: «Подключи HookLab Studio». It shows a one-time link and a short check code; open the link, compare the code, and enter your `STUDIO-` key on the HookLab page. The key is never given to the agent.

## Install in Claude Code

1. In Claude Code, run `/plugin marketplace add HookLab-IO/hooklab-studio`.
2. Run `/plugin`, open **Discover**, and install **HookLab Studio** from `hooklab-studio`.
3. Tell the agent: «Подключи HookLab Studio» and finish the connection on the HookLab page, exactly as in Codex. No environment variable is needed any more.

You can also use the CLI: `claude plugin marketplace add HookLab-IO/hooklab-studio`, then `claude plugin install hooklab-studio@hooklab-studio`.

## ChatGPT and Claude in the browser

No plugin is needed. Add a custom connector with the server address from the plugin README; the host starts OAuth by itself and opens the same HookLab page. See `.agents/plugins/hooklab-studio/README.md` for the address, Claude Desktop setup and the verification status of each host.

The MCP server exposes HookLab niche search, trends, idea scoring, scripts, TikTok analysis, and locally processed video-reverse billing/status tools. Video media stays on the user's machine. Requires Node 18+ for the local bridge.

## Bundled skills

Ten Skills ship with the plugin: HookLab Studio, reverse-any-video, Figma, HyperFrames, HyperFrames CLI and registry, media-use, Remotion-to-HyperFrames, slideshow, and style-sampling.

## Licensing

HookLab-specific plugin materials are proprietary to HookLab. Bundled upstream Skills are from [heygen-com/hyperframes](https://github.com/heygen-com/hyperframes), licensed under Apache-2.0; see `THIRD_PARTY_NOTICES.md` and the included license copy.
