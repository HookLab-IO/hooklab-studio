# Studio billing

The server is the sole source of truth for token balance, operation cost, free entitlements, debit and refund.

- Shared HookLab balance; no separate Studio wallet.
- Reverse Engineering: first successfully completed operation per HookLab account is free; later operations cost 2 tokens.
- Status checks and result retrieval are not new billable operations.
- Never retry a paid operation before checking the existing operation ID.
- Never claim a refund until the server confirms it.
