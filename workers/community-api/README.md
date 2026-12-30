# FLM Community API

This Worker backs the public discussion area on fieldlabmedia.com.

- Worker: `flm-community-api`
- D1 database: `flm-community`
- Route: `fieldlabmedia.com/api/community/*`
- D1 binding: `DB`
- Moderation: Cloudflare Access application **FLM Community Moderation**, owner-only.
- The Worker dev subdomain is disabled; requests are intended to enter through the FLM domain route.

## Endpoints

- `GET /api/community/health`
- `GET /api/community/posts` — approved posts only; supports `q`, `type`, `category`, `limit`, `offset`.
- `GET /api/community/posts/:slug` — approved post and approved replies.
- `GET /api/community/categories`
- `GET /api/community/repeaters` — approved, owner-permission-confirmed directory entries only.
- `POST /api/community/repeaters` — submits a public source-backed listing for review.
- `POST /api/community/posts` — creates a pending post.
- `POST /api/community/posts/:slug/replies` — creates a pending reply.
- `GET /api/community/admin/pending` — owner-only moderation queue.
- `POST /api/community/admin/moderate` — owner-only approve/reject action for posts, replies and repeater listings.

## Safety and privacy

- Public posts, replies and repeater listings are pending until reviewed.
- Repeater entries show only general region, public source link and user-reported status; no frequencies, tones, access codes or exact coordinates are collected.
- Rate limiting is applied to post and reply submissions using a truncated SHA-256 digest of the client IP; raw IP addresses are not stored in D1.
- Email addresses, passwords, exact home coordinates and private mesh keys are not collected by the public form.
- Moderation paths are protected by Cloudflare Access, with the FLM owner email as the only allowed identity. The Worker also verifies the Access JWT signature, issuer, audience, expiry and owner email.
- Worker logs and traces are enabled. Avoid logging contribution bodies or personal information.

## D1 schema

See `schema.sql`. Free-plan D1 limits apply; do not enable a paid Workers plan or paid add-ons without explicit approval.
