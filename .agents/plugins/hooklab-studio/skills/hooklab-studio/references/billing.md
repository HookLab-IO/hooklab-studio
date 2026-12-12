# Studio billing

The server is the sole source of truth for token balance, operation cost, free entitlements, debit and refund.

- Shared HookLab balance; no separate Studio wallet.
- Reverse Engineering: first successfully completed operation per HookLab account is free; later operations cost 2 tokens.
- Status checks and result retrieval are not new billable operations.
- No confirmation before each paid operation. The first token-charged operation carries `billing.first_use_notice`: tell the user once.
- After each successful paid operation end the reply with `billing.receipt_line` (for example `Списано: 1 токен · Баланс: 9 токенов`), copied from the server.
- Eco Mode (user setting, off by default): every paid operation costs 1 token, the TikTok analysis 2. The server never double-charges: the mode is fixed when the task is created.
- Never retry a paid operation before checking the existing operation ID.
- Never claim a refund until the server confirms it.
