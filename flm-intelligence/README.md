# FLM Intelligence prototype

A separate Cloudflare Worker project for Field Lab Media's public assistant and private internal AI workspace. This project is deliberately separate from the GitHub Pages site root.

## Security boundaries

- `/api/assistant` uses a public-only system prompt and a small approved public knowledge set.
- Public visitor messages are **not persisted**. The public Durable Object stores only a daily usage counter.
- `/api/ops/ask` requires the `FLM_OPS_TOKEN` secret and routes requests to a separate Durable Object for each private specialist.
- `/api/ops/history` requires the same token and returns only the selected specialist's saved conversation.
- `/api/ops/github-status` provides read-only GitHub Actions and open pull request status; it requires a separately scoped GitHub read token.
- `/api/ops/analytics` retrieves seven-day Cloudflare Web Analytics summaries for tracked hosts, top pages, and countries using the account GraphQL API; it requires a read-only Cloudflare Analytics token.
- The private console displays the six specialist agents and their per-agent conversation history; the token is held in page memory only.
- The private route allows browser CORS only from `https://ops.fieldlabmedia.com`.
- No payment, publishing, email, social, or account-management actions are implemented.
- No credentials or private customer data belong in this repository.

The repository containing this prototype is public. The code is visible, but secrets and private conversation state must remain in Cloudflare's secret store and Durable Object storage. If source-code confidentiality is required, move this folder into a private repository before production.

## Current prototype capabilities

- Cloudflare Agents SDK Durable Objects for separate public and private agents.
- Workers AI inference through the account's `AI` binding.
- One total daily AI request cap (default: eight calls) plus a separate two-call public-assistant cap, so public visitors cannot consume the entire private team's daily allowance.
- Short message limits and bounded private conversation history (up to the ten most recent messages per specialist).
- Explicit separation between public knowledge and internal operating instructions.
- Health endpoint at `/health`.

This is a foundation, not a finished autonomous team. The internal agent does not yet have GitHub, Cloudflare analytics, email, social publishing, payment, or website-editing tools. Those integrations must be added one at a time with scoped permissions and human approval.

## Setup

A GitHub Actions workflow runs a TypeScript check on pushes to this prototype branch. A successful check is required before deployment.

1. Install dependencies: `npm install`.
2. Review `wrangler.jsonc` and the model selection before enabling inference.
3. Configure the Worker secret: `npx wrangler secret put FLM_OPS_TOKEN`.
4. Configure a fine-scoped GitHub token with **Actions: read** and **Pull requests: read** for `FieldLabMedia/fieldlabmedia.github.io`, then store it with `npx wrangler secret put GITHUB_READ_TOKEN`.
5. Set `GITHUB_REPOSITORY` and `CLOUDFLARE_ACCOUNT_ID` as non-secret Worker vars; the current values are already in `wrangler.jsonc`.
6. Create a separate Cloudflare API token with **Account Analytics: Read** for this account and store it with `npx wrangler secret put CLOUDFLARE_ANALYTICS_TOKEN`.
7. Review the initial SQLite Durable Object migration in `wrangler.jsonc`; do not edit an applied migration after first deployment.
8. Deploy only after reviewing usage, access controls, and the account's current free-tier limits.

**Cost safety:** Cloudflare documents that Workers AI calls made during local development still access the account and count as AI usage. Do not run AI inference tests casually. The request caps in this prototype are intentionally low: eight total AI calls daily, of which at most two can be public. This protects most of the daily allowance for the private team; it is a guardrail, not a guarantee of zero cost. Keep this project undeployed until the model, limits, and billing behavior have been reviewed.

## API

Public:
`POST /api/assistant`
```json
{ "message": "Where can I find the MeshCore resources?" }
```

Read-only Cloudflare analytics:
`GET /api/ops/analytics`
Header: `Authorization: Bearer <FLM_OPS_TOKEN>`

Read-only GitHub status:
`GET /api/ops/github-status`
Header: `Authorization: Bearer <FLM_OPS_TOKEN>`

Private conversation history:
`POST /api/ops/history`
Header: `Authorization: Bearer <FLM_OPS_TOKEN>`
```json
{ "agent": "research" }
```

Private message:
`POST /api/ops/ask`
Header: `Authorization: Bearer <FLM_OPS_TOKEN>`
```json
{ "message": "Prepare a weekly FLM priorities brief." }
```

Health:
`GET /health`
