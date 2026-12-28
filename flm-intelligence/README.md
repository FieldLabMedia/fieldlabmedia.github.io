# FLM Intelligence prototype

A separate Cloudflare Worker project for Field Lab Media's public assistant and private internal AI workspace. This project is deliberately separate from the GitHub Pages site root.

## Security boundaries

- `/api/assistant` uses a public-only system prompt and a small approved public knowledge set.
- Public visitor messages are **not persisted**. The public Durable Object stores only a daily usage counter.
- `/api/ops/ask` requires the `FLM_OPS_TOKEN` secret and uses a separate Durable Object with private conversation history.
- The private route allows browser CORS only from `https://ops.fieldlabmedia.com`.
- No payment, publishing, email, social, or account-management actions are implemented.
- No credentials or private customer data belong in this repository.

The repository containing this prototype is public. The code is visible, but secrets and private conversation state must remain in Cloudflare's secret store and Durable Object storage. If source-code confidentiality is required, move this folder into a private repository before production.

## Current prototype capabilities

- Cloudflare Agents SDK Durable Objects for separate public and private agents.
- Workers AI inference through the account's `AI` binding.
- One account-wide daily request cap (default: eight AI calls total across all agents).
- Short message limits and bounded private conversation history.
- Explicit separation between public knowledge and internal operating instructions.
- Health endpoint at `/health`.

This is a foundation, not a finished autonomous team. The internal agent does not yet have GitHub, Cloudflare analytics, email, social publishing, payment, or website-editing tools. Those integrations must be added one at a time with scoped permissions and human approval.

## Setup

A GitHub Actions workflow runs a TypeScript check on pushes to this prototype branch. A successful check is required before deployment.

1. Install dependencies: `npm install`.
2. Review `wrangler.jsonc` and the model selection before enabling inference.
3. Configure the Worker secret: `npx wrangler secret put FLM_OPS_TOKEN`.
4. Configure the Worker AI binding and Durable Object migration from `wrangler.jsonc`.
5. Deploy only after reviewing usage, access controls, and the account's current free-tier limits.

**Cost safety:** Cloudflare documents that Workers AI calls made during local development still access the account and count as AI usage. Do not run AI inference tests casually. The request caps in this prototype are intentionally low; they are a guardrail, not a guarantee of zero cost. Keep this project undeployed until the model, limits, and billing behavior have been reviewed.

## API

Public:
`POST /api/assistant`
```json
{ "message": "Where can I find the MeshCore resources?" }
```

Private:
`POST /api/ops/ask`
Header: `Authorization: Bearer <FLM_OPS_TOKEN>`
```json
{ "message": "Prepare a weekly FLM priorities brief." }
```

Health:
`GET /health`
