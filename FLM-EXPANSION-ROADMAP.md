# Field Lab Media — Expansion Build Roadmap

Production branch: `main`  
Current work branch: `flm/paid-guide-draft` (internal product development; not published)

## Working principles
- Preserve the live site while changes are developed and checked.
- Do not invent product testing, endorsements, sponsorships, audience metrics, or affiliate relationships.
- Clearly disclose affiliate, gifted, loaned, and sponsored products.
- Prefer low-cost infrastructure until a clear business case supports spending.
- Treat safety, licensing, privacy, and current regulations as editorial requirements.

## Stage 1 — Website foundation
- [x] Establish the core GitHub Pages website and six primary content pages.
- [x] Add the Field Topics hub for aerial drones, tactical field technology, preparedness, and home safety.
- [x] Standardize primary navigation and connect the checklist conversion path.
- [x] Add Cloudflare Web Analytics to the six public pages.
- [x] Retain the legacy `gear/index.html.` file pending confirmation of its purpose.

## Stage 2 — Lead generation
- [x] Add the approved MailerLite form to the checklist landing page.
- [x] Confirm the form accepts a new signup on the live site.
- [x] Confirm the active group-triggered automation sends the welcome email.
- [x] Confirm the welcome email's checklist download link works.
- [ ] Verify consent wording and unsubscribe behavior.
- [ ] Improve sender-domain authentication after FLM owns a domain; current sender is a Gmail address.

## Stage 3 — Affiliate and buyer-guide infrastructure
- [x] Record current equipment inventory without implying completed testing.
- [x] Establish planned coverage categories for portable power, drones, rugged field equipment and home safety.
- [ ] Create verified product comparison pages when products, sources and test status are confirmed.
- [ ] Review existing affiliate destinations, terms, and disclosures before expanding links.
- [ ] Add consistent UTM conventions and conversion tracking where supported.

## Stage 4 — FLM-owned products
- [x] Draft the Practical GMRS Home & Field Setup Workbook manuscript on a separate development branch (internal review required; not for sale).
- [x] Draft companion product-page copy and packaging requirements on the same development branch (internal only; not published).
- [ ] Complete regulatory/technical review, original diagrams, printable worksheets and final PDF design.
- [ ] Create a public product page and preview only after the product is ready and launch is approved.
- [ ] Compare checkout and digital-delivery providers, including fees and requirements.
- [ ] Test purchase and delivery before any commercial launch. No checkout or payment activation without explicit approval.

## Stage 5 — Reviews and credibility
- [x] Publish the testing and review standards at `/review-standards/`.
- [x] Create a reusable review article template with model, setup, methods, conditions, observations, limitations, price and source links.
- [x] Create a reusable product comparison template with source attribution and testing-status fields.
- [ ] Prepare manufacturer inquiry and media-kit materials.
- [ ] Build category-specific review pages only as products are actually evaluated.

## Stage 6 — Analytics and quality assurance
- [x] Verify Cloudflare analytics is present once on each of the six original public pages.
- [ ] Verify analytics coverage on the new review-standards page.
- [ ] Test internal links, downloads, mobile layouts, accessibility basics and metadata across all pages.
- [ ] Confirm GitHub Pages deployment after each production merge.

## Editorial coverage
### Surveillance and monitoring
Lawful civilian camera and sensor systems, property awareness, environmental monitoring, thermal and low-light technology, network resilience, local recording, privacy and data protection. Avoid invasive surveillance, unlawful tracking or covert recording where prohibited.

### Aerial drones
Civilian applications, platform comparisons, camera and sensor capabilities, batteries, maintenance, privacy and responsible flight planning. Verify current FAA requirements before publication.

### Tactical field technology
Rugged communications, navigation, lighting, power, protective equipment, organization and interoperability. Focus on equipment literacy and lawful civilian use, not combat tactics.

### Preparedness
Practical household readiness, outages, weather, backup power, communications, water, food, first aid, evacuation planning and budget-conscious prioritization.

### Home defense and security
Layered home safety: locks, lighting, alarms, cameras, privacy, family plans, de-escalation and emergency response. Avoid weapon-use instruction or confrontation tactics.

## Change log
- Initial expansion merged to `main` in December 2026.
- MailerLite live signup and welcome-email delivery were tested; the checklist PDF link worked.
- Added `/review-standards/` to document how FLM distinguishes manufacturer claims, ownership, hands-on observations and commercial relationships.
- Linked the standards page from the homepage, Gear page and Field Topics hub.
- Added reusable review and product-comparison templates under `/templates/` for consistent, evidence-based future coverage.
- Started an internal GMRS workbook product package on `flm/paid-guide-draft`: manuscript and companion sales-page draft are separate from `main` and are not publicly offered.
- No new affiliate relationships, sponsorships, external emails, paid services or payment systems have been activated.


## Scout reset handoff
- [x] Establish expanded FLM positioning across the homepage and Field Topics hub: preparedness, aerial drones, surveillance and monitoring, tactical field technology, communications and portable power.
- [x] Add a dedicated surveillance and monitoring pillar with privacy, lawful-use and system-reliability boundaries.
- [x] Create `SCOUT-RESET-HANDOFF.md` as the social strategy and manufacturer-outreach source of truth.
