# FLM Intelligence — private release checklist

This prototype must not be deployed to a public hostname until every gate below is complete.

## 1. Private source repository

- [ ] Create a new GitHub repository named `flm-intelligence` with **Private** visibility.
- [ ] Copy the `flm-intelligence/` project from the prototype branch into the new private repository.
- [ ] Confirm the new repository is private and only the owner has access.
- [ ] Move the CI workflow into the private repository.
- [ ] Remove the prototype branch and close the public draft PR after the private copy is verified.

The current prototype branch is in the public website repository. It contains no credentials or private conversation data, but its agent prompts and source code are visible. Keep it undeployed.

## 2. Cloudflare private access

- [ ] Enable Cloudflare Zero Trust / Access in the account.
- [ ] Confirm the selected Zero Trust plan and any billing requirement before proceeding; do not accept a paid plan.
- [ ] Create a self-hosted Access application for `ops.fieldlabmedia.com`.
- [ ] Add an allow policy for the owner's approved email address only.
- [ ] Require Access authentication before the Worker receives requests.
- [ ] Keep the application private; do not add a public bypass policy.

The account currently has no Access applications and Access is not enabled. There is no `ops.fieldlabmedia.com` DNS record and no Worker deployed.

## 3. Worker secrets and read-only integrations

Set secrets only through Wrangler or the Cloudflare dashboard. Never commit them to Git.

- `FLM_OPS_TOKEN`: long random private API token.
- `GITHUB_READ_TOKEN`: fine-grained GitHub token scoped only to `FieldLabMedia/fieldlabmedia.github.io`, with Actions: read and Pull requests: read.
- `CLOUDFLARE_ANALYTICS_TOKEN`: Cloudflare API token with Account Analytics: Read only.

Non-secret identifiers are already in `wrangler.jsonc`:
- `GITHUB_REPOSITORY`
- `CLOUDFLARE_ACCOUNT_ID`

## 4. Cost and data controls

- [ ] Confirm the current Cloudflare Workers and Workers AI plan/limits before deployment.
- [ ] Keep the eight-call total daily AI cap and two-call public cap until actual usage is reviewed.
- [ ] Keep public and private agent knowledge separate.
- [ ] Confirm private conversation history is only accessible behind Access and the API token.
- [ ] Do not connect publishing, payment, email, or account-write actions without separate explicit approval.
- [ ] Do not enable PayPal checkout.

## 5. Release validation

- [x] TypeScript check passes in GitHub Actions.
- [x] Wrangler bundle/configuration dry run passes in GitHub Actions.
- [x] Static website smoke test passes.
- [ ] Verify Access login from a private browser session.
- [ ] Verify unauthenticated requests are rejected.
- [ ] Verify the GitHub and Cloudflare analytics panels work with read-only tokens.
- [ ] Verify agent history persists per specialist and cannot be read without authentication.
- [ ] Verify no paid resources were enabled unexpectedly.

Only after these checks should the private console be attached to its production hostname.
