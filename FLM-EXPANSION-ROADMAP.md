# Field Lab Media — Expansion Build Roadmap

Working branch: `flm/expansion-build`  
Production branch: `main` (not modified by this project)

## Working principles
- Preserve the current live website while developing.
- Keep all implementation work on the expansion branch until reviewed.
- Do not invent product testing, endorsements, sponsorships, audience metrics, or affiliate relationships.
- Clearly disclose affiliate, gifted, loaned, and sponsored products.
- Build for mobile first and avoid paid infrastructure unless a clear business case supports it.
- Treat safety, licensing, privacy, and current regulations as editorial requirements.

## Stage 1 — Website foundation
- [x] Inspect existing repository and identify current pages and assets.
- [x] Create an isolated expansion branch.
- [x] Add a Field Topics hub for aerial drones, tactical field technology, preparedness, and home safety.
- [x] Link the new topic hub from the homepage.
- [x] Add the new topic hub to its own navigation.
- [x] Connect the existing printable checklist PDF from the checklist landing page.
- [x] Add the Field Topics link to the existing Gear, GMRS and Meshtastic navigation.\n- [ ] Standardize the remaining page visual system.
- [ ] Review duplicate/legacy Gear file before any removal.

## Stage 2 — Lead generation
- [x] Add the previously approved MailerLite universal embed and form identifier to the checklist landing page (live form rendering still needs verification).
- [x] Connect the checklist landing page to the approved signup form; the welcome automation and PDF delivery still need an end-to-end test.
- [ ] Draft and review the welcome email sequence.
- [ ] Add relevant signup calls to action to high-intent pages.
- [ ] Test signup, consent language, delivery, and unsubscribe behavior.

## Stage 3 — Affiliate and buyer-guide infrastructure
- [ ] Organize gear into communications, portable power, antennas, mesh networking, drones, field equipment, and home safety.
- [ ] Build comparison templates with price, use case, trade-offs, source links, and testing status.
- [ ] Add new affiliate links only after the relevant program and link are confirmed.
- [ ] Add clear page-level affiliate disclosures and link tracking.

## Stage 4 — FLM-owned products
- [ ] Finalize the Emergency Communications Quick-Start Guide content.
- [ ] Build a product page and preview.
- [ ] Select a checkout and digital-delivery provider only after costs, fees, and access are checked.
- [ ] Test purchase and delivery before launch.

## Stage 5 — Reviews and credibility
- [ ] Create review and testing methodology pages.
- [ ] Prepare manufacturer inquiry and media-kit materials.
- [ ] Use a repeatable review template separating published specifications from observed results.
- [ ] Build category-specific review pages as products are actually tested.

## Stage 6 — Analytics and quality assurance
- [ ] Verify Cloudflare analytics on every page.
- [ ] Add consistent UTM conventions and conversion events where supported.
- [ ] Test all internal links, downloads, responsive layouts, and accessibility basics.
- [ ] Review metadata, disclosures, and page titles.
- [ ] Present changes for release approval; do not merge to `main` without that approval.

## New editorial areas
### Aerial drones
Civilian applications, platform comparisons, camera and sensor capabilities, batteries, maintenance, privacy, and responsible flight planning. Link to current FAA guidance and avoid unsupported regulatory claims.

### Tactical field technology
Rugged communications, navigation, lighting, power, protective equipment, organization, and interoperability. Focus on equipment literacy and lawful civilian use, not combat tactics.

### Preparedness
Practical household readiness, outages, weather, backup power, communications, water, food, first aid, evacuation planning, and budget-conscious prioritization.

### Home defense and security
Layered home safety: locks, lighting, alarms, cameras, privacy, family plans, de-escalation, and emergency response. Avoid weapon-use instruction or confrontation tactics.

## Current change log
- Added `/field-topics/` with the four new editorial pillars.
- Added homepage navigation and resource card pointing to the new hub.
- Added a direct PDF download link to `/checklist/`.\n- Added the approved MailerLite embed (`6ohY5t`, account `2877196`) to the checklist page; the signup and welcome-email workflow must still be tested live.\n- Added a homepage hero CTA linking directly to the checklist signup.
- No production deployment, DNS changes, external email, or payment activation performed.
