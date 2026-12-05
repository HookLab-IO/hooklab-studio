# MCP tools

After `studio_status` confirms the connection, call `studio_list_tools` and use the exact server-provided schemas and prices. Available HookLab operations are exposed as `hooklab_<kind>` tools; do not guess names or parameters.

Before a paid operation, state the current server-reported price and get the user's confirmation unless they already authorized that exact operation. Then call the corresponding tool once. It returns a task ID and status. Retain the ID and call `studio_get_operation` to retrieve progress/results; do not resubmit because a task is still running or a network response was unclear. Stop after a terminal state and report only what the server returned.

Use `studio_get_balance` or `studio_get_history` only when relevant. They do not start billable work. Permissions are scoped to this connection; a denied tool is unavailable even if another HookLab account feature exists.

When `studio_list_tools.reverse_video` is true, reverse video exposes the separate `studio_video_reverse_quote`, `studio_start_video_reverse`, `studio_complete_video_reverse`, and `studio_get_video_reverse_operation` lifecycle. Read `video-engine.md` before using it. Process the media locally and never upload the source video to HookLab.
