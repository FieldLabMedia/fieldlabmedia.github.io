# FLM Intelligence — build sequence

## Phase 1: foundation
- [x] Separate public and private agent classes.\n- [x] Scaffold Operations, Research, Studio, Growth, Business, and Security specialists.\n- [x] Add one shared daily AI-call budget guard.\n- [x] Build first public assistant and private operations UI shells.
- [x] Private endpoint requires a secret.
- [x] Public visitor prompts are not stored.
- [x] Daily request caps and bounded message sizes.
- [x] Install dependencies and run TypeScript checks in GitHub Actions.
- [ ] Configure Cloudflare secrets and deploy a non-public test endpoint.

## Phase 2: useful internal team
- Research agent: source-backed technical research and claim verification.
- Studio agent: articles, scripts, guide drafts, diagrams and editorial QA.
- [ ] Growth agent: read-only Cloudflare analytics and SEO reporting.
- [x] Operations console: read-only GitHub workflow status and open pull requests.
- [ ] Operations agent: use approved GitHub status data to summarize deployment health and triage website issues.
- Business agent: product, affiliate and sponsorship opportunity tracking.
- Security agent: configuration and dependency review.

Each agent gets only the tools and data it needs. Read-only access comes first. External writes require explicit human approval.

## Phase 3: public assistant
- Build a small, curated public knowledge base from approved FLM pages.
- Add citations or source links to technical answers.
- Add abuse protection and per-IP rate limiting before public launch.
- Add a clear privacy notice and visitor feedback path.
- Test on desktop and mobile before adding it to the live navigation.

## Phase 4: controlled automation
- [x] GitHub read-only status endpoint and console panel (requires a scoped token at deployment).
- [ ] Connect Cloudflare analytics and approved public content sources.
- Prepare publishing packages for review.
- Add platform publishing only after each platform's API permissions and account authorization are verified.
- Never activate payment links or customer data workflows without explicit approval.

## Release gate
No production deployment until authentication, cost limits, abuse protection, privacy, and smoke tests have been reviewed.
