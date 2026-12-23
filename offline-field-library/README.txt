FIELD LAB MEDIA — OFFLINE FIELD LIBRARY STARTER
================================================

CONTENTS
- flm-offline-library.html: self-contained browser app
- templates/contacts.csv: blank contact template
- templates/radio-records.csv: blank radio/repeater template
- templates/document-index.csv: blank local file index

QUICK START
1. Download the standalone HTML app and keep it in a folder on the field computer.
2. Open it in a modern browser. No internet, account, extension, CDN, font or external script is required by the standalone file.
3. Add contacts, radio records, document/map paths and your quick plan.
4. Export a full JSON backup and save it to separate USB storage.
5. Import the JSON backup to restore app records in another browser.
6. Test with Wi-Fi and internet disconnected before relying on it.

SUGGESTED FOLDER STRUCTURE
FLM-Offline-Library/
  flm-offline-library.html
  backups/
  maps/        (your legally obtained map files)
  documents/   (manuals, plans and PDFs)
  exports/     (CSV exports)

DOCUMENT LINKS
Enter relative paths such as documents/family-plan.pdf or maps/local-topo.pdf.
The actual file must exist at that location relative to the HTML app. An index entry does not copy or embed the file.

OPTIONAL RASPBERRY PI LOCAL WEB SERVER
For a Pi with Python 3, open a terminal in the FLM-Offline-Library folder and run:
  python3 -m http.server 8080 --bind 127.0.0.1
Then open:
  http://127.0.0.1:8080/flm-offline-library.html

This binds only to the Pi itself. If later configuring a private local Wi-Fi network for other devices, understand that each browser keeps its own local records. This starter does not provide shared multi-device storage or a Wi-Fi access point.

DATA, PRIVACY AND BACKUPS
- Entries are stored in the current browser's local storage on the current device.
- The app does not encrypt, synchronize or send data to Field Lab Media.
- Browser profiles can be reset and local storage can be deleted. Export backups regularly and keep a separate copy.
- CSV exports are for spreadsheets. JSON backup/restore preserves app records and plan.
- The app does not embed the actual files listed in the document index. Copy those files separately.
- Do not store passwords, account recovery codes or other secrets in this starter.
- Protect the Pi, storage and backups against loss, theft, water, heat and physical damage.

MAPS AND RADIO DATA
- No maps are bundled. Use map data whose license permits the intended offline use and redistribution.
- PDF maps can be opened by a PDF viewer. MBTiles, PMTiles, GeoTIFF, GPX and other formats need compatible applications or a map server.
- Do not bulk scrape or republish RepeaterBook, myGMRS or other directories without permission. Enter information you are authorized to use and retain source and verification dates.
- Confirm radio service rules, licensing, repeater access and current settings before transmitting.

TEST BEFORE USE
- Boot the Pi from its battery with mains power disconnected.
- Open this app without internet.
- Open every linked map/document.
- Confirm the JSON backup can be restored.
- Print essential contacts and plans.
- Repeat tests after software, browser, storage or power changes.

This is an early starter release, not a preconfigured Pi image, encrypted records vault, offline map engine or emergency service.
Field Lab Media — https://fieldlabmedia.github.io/
