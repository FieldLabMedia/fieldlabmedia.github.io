# Frequency Explorer — Data Rights, Legal and Safety Gate

**Status:** Internal implementation policy. No frequency dataset is approved for production ingestion merely because it is publicly viewable.

**Purpose:** Build a ZIP-code/radius-based discovery tool that helps users identify frequencies their radios may receive, while keeping receive capability, decoder capability, and transmit authorization separate.

## Non-negotiable release gates

A source may be ingested only after all applicable checks below are recorded in the source register:

1. **Provenance:** Identify the original publisher, canonical source URL, dataset/version, retrieval date, update cadence, and the exact fields used.
2. **Reuse rights:** Record an explicit public-domain statement, open-data license, written permission, or other documented legal basis that covers the intended copying, transformation, storage, and public redistribution. Public visibility, an API, or a download button alone is not permission.
3. **Terms and attribution:** Review the source's current terms, license conditions, attribution wording, share-alike obligations, database rights where applicable, and restrictions on commercial reuse or redistribution. Preserve required notices.
4. **Technical validity:** Confirm field definitions, units, frequency representation, emission/mode semantics, location accuracy, update status, and known omissions against the source's documentation.
5. **Privacy minimization:** Do not expose personal contact details or precise private/residential coordinates unless strictly necessary and legally justified. Prefer service area, municipality, county, or appropriately generalized location.
6. **Safety and legal review:** Confirm the source does not expose restricted or protected assignments; do not facilitate decoding, decrypting, or bypassing access controls. Include jurisdiction-specific cautions where applicable.
7. **Auditability:** Every displayed record must retain source attribution, source record identifier where permitted, last-verified date, and a confidence/status label. Provide a correction/removal contact path.
8. **Removal process:** Maintain a documented process to suspend a source or remove records promptly if permission is disputed, revoked, or found insufficient.

If any gate is unresolved, the source stays **not approved** and is not ingested.

## Receive / decode / transmit model

Never collapse these into one “legal” or “compatible” flag.

- **Receive/tune capability:** Whether the radio hardware can tune to the frequency and receive the signal.
- **Mode/decoder capability:** Whether the radio can demodulate or decode the signal (for example AM, FM/NFM, P25, DMR, or trunked systems). Do not imply that a frequency entry guarantees intelligible audio.
- **Encryption/protection status:** Mark encrypted or protected systems only when reliable public source data supports that label. Do not provide decryption, key recovery, or access-control bypass instructions. Where status is unknown, say unknown.
- **Transmit capability:** Whether the equipment can technically transmit there. This is a hardware property, not permission.
- **Transmit authorization:** Whether the operator, station, equipment, service, location, power, emission, and operating circumstances are authorized under current rules. Do not infer authorization from a frequency listing or radio programming export.

A receive-oriented list must not remove a frequency merely because the user is not authorized to transmit there. Conversely, a receive listing must not be presented as permission to monitor, record, disclose, or retransmit communications. Users must check applicable federal, state, and local law and service-specific rules.

## Candidate source register

This is a research queue, **not an approval list**.

| Candidate | Potential use | Current decision | Conditions before use |
|---|---|---|---|
| FCC Universal Licensing System public data | Publicly licensed station/frequency metadata | Pending validation | Use official FCC-hosted files/API and documentation only; verify reuse basis, schema, currentness, privacy implications, and which services/records are absent. A license record is not proof of active traffic or permission for the public to transmit. |
| Open Repeater | Amateur repeater listings | Restricted to clearly identified OpenRepeater-owned CC0 records, pending verification | Exclude partner-contributed records unless their rights are separately documented. Respect API authentication and rate limits; cache responsibly. |
| U.S. Coast Guard official marine channel references | Authoritative channel/frequency reference | Reference-only pending final source review | Preserve channel-vs-frequency, simplex/duplex, region, emission and carrier-frequency distinctions. Do not imply every channel is locally active. |
| NOAA/NWS official Weather Radio information | Official weather-radio channel and transmitter references | Reference-only pending final source review | Use official transmitter/status/coverage information; do not infer a local transmitter solely from the standard frequency list. |
| FAA NASR / aeronautical datasets | Aviation frequency metadata | Not approved yet | Verify current official distribution, license/terms, cycle/version, schema, and permitted redistribution before ingestion. |
| RadioReference and other proprietary directories | Potentially broad local frequency coverage | **Excluded** | No scraping, copying, bulk export, or republishing without a license expressly permitting this use. Linking to the provider is not the same as ingesting its data. |
| Non-public federal, military, or protected assignments | None | **Excluded** | Do not seek, infer, or expose non-public assignments or restricted operational details. Only consider official, intentionally public data with explicit reuse rights. |

## Coverage and claims

- Never advertise the tool as “every frequency” or a complete national database. No single public source covers every service, assignment, system, or active transmission.
- Distinguish licensed records, standardized channel plans, repeater directory entries, and confirmed active signals.
- Show the source and last-verified date for each result. If data is stale, incomplete, approximate, or unverified, label it plainly.
- Do not claim a system is active, unencrypted, monitorable, or locally receivable unless the underlying source actually supports that claim.
- ZIP-code radius results are geographic estimates. Do not imply line-of-sight, coverage, reception, or service availability.
- Do not make unsupported claims about what a particular radio can receive. Compatibility depends on its documented tuning range, modes, bandwidth, filtering, antenna, firmware, and any trunking/decoder capability.

## Exports and user safeguards

- Exports are receive-oriented reference lists, not transmit programming authorization.
- Preserve frequency precision and units; represent channel center, carrier frequency, repeater input/output, offset, tone, emission, and digital parameters as distinct fields.
- Never auto-fill transmit settings from an unrelated service's plan or infer repeater offsets/tones where the source does not provide them.
- Place clear warnings beside transmit-related export fields and require the user to independently verify current official rules and station permissions.
- Do not include encryption keys, credentials, private subscriber identifiers, or personal contact details.
- Keep a visible “report incorrect data” path and log corrections.

## Legal notice

This policy is an engineering and editorial risk-control checklist, not a legal opinion or guarantee against claims. Radio monitoring, interception, recording, disclosure, scanner use in vehicles, and transmission are governed by different laws and may vary by service and jurisdiction. Before public launch, review current federal law and the laws of each launch jurisdiction with qualified counsel. Do not publish categorical claims that all unencrypted radio traffic may be monitored or shared.

## Approval record template

For each source, record:

- Source/publisher and canonical URL:
- Dataset name, version/cycle, and retrieval date:
- Exact license/terms and evidence URL:
- Allowed actions: download / transform / cache / redistribute / commercial use:
- Required attribution and notices:
- Fields imported and fields intentionally excluded:
- Personal or sensitive data review:
- Technical/schema validation and known limitations:
- Refresh schedule and stale-data threshold:
- Reviewer, decision date, and approval status:
- Removal/correction contact and procedure:

## Initial authoritative references reviewed

These are research starting points. Their existence does not, by itself, approve every field or use case for ingestion.

- FCC ULS dataset and licensing statement: https://opendata.fcc.gov/Wireless/FCC-Universal-Licensing-System-ULS-/x28i-i4z4/about_data
- FCC public access file documentation: https://wireless.fcc.gov/uls/documentation/pa_intro24.pdf
- FCC discussion of ULS limitations, including that it is not real-time spectrum-use data and omits license-by-rule services: https://docs.fcc.gov/public/attachments/FCC-23-63A1.pdf
- Open Repeater API and data-rights FAQ: https://www.openrepeater.org/api-docs
- U.S. Coast Guard VHF channel reference: https://www.navcen.uscg.gov/us-vhf-channel-information
- NOAA/NWS Weather Radio station coverage and outage information: https://www.weather.gov/nwr/coverage/stations
- NOAA/NWS Weather Radio frequencies and marine information: https://www.weather.gov/marine/wxradio
- FAA current 28-day NASR subscription portal: https://www.faa.gov/air_traffic/flight_info/aeronav/Aero_Data/NASR_Subscription/
- 18 U.S.C. § 2511 (current U.S. Code): https://uscode.house.gov/us/usc/t18/s2511/
- 47 U.S.C. § 605 (current U.S. Code): https://uscode.house.gov/us/usc/t47/s605/

**Research caution:** The federal statutes above contain detailed definitions, exceptions, and restrictions. Do not turn a short summary of them into a blanket statement that monitoring, recording, disclosure, or use of every unencrypted transmission is lawful. Connecticut-specific scanner/vehicle rules and launch-state rules remain a separate legal-review item.
