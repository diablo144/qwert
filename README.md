# ReconRelay

ReconRelay is a Chromium Manifest V3 extension prototype for **authorized, browser-assisted passive reconnaissance**. It captures browser-visible metadata from the active tab only after the user clicks **Capture this page**, then presents a local report and lets the user export JSON.

> Use only on systems and pages you own or are explicitly authorized to assess. This prototype does not crawl, probe endpoints, submit forms, execute page scripts, or contact a remote service.

## Why not package reconftw as an extension?

[reconftw](https://github.com/six2dez/reconftw) is a command-line reconnaissance automation toolkit, not a browser extension. Its shell tooling and active network workflows do not fit the browser extension security model and should not be run automatically from a browser. ReconRelay instead provides a browser-native, consent-driven capture flow for the current page. For a project phase, this is a safer and demonstrable extension concept; do not represent it as a replacement for reconftw.

## Features

- Explicit click-to-capture of the current tab (no automatic collection).
- Captures page title, URL, hostname, timestamp, links, script `src` paths, form action/method/field names, and selected response metadata when available.
- Redacts URL query strings and fragments in collected URLs; never captures field values, cookies, page text, or credentials.
- Local report history via `chrome.storage.local` and JSON export.
- Clear history action. No backend, telemetry, crawling, or active scanning.

## Load in Chrome / Chromium

1. Open `chrome://extensions` and enable **Developer mode**.
2. Select **Load unpacked** and choose this repository's `extension/` folder.
3. Open a page you own or are authorized to assess, click the ReconRelay toolbar icon, and select **Capture this page**.
4. Review the report in the popup. Export JSON or clear local history as needed.

The extension requests `activeTab`, `scripting`, and `storage` only. `activeTab` grants temporary access after the user invokes the extension; it does not use broad host permissions.

## Project layout

- `extension/manifest.json` — MV3 configuration.
- `extension/popup.html`, `popup.css`, `popup.js` — interface and user-triggered capture.
- `extension/content.js` — read-only extraction of visible DOM metadata.
- `extension/background.js` — local history and response metadata handling.
- `extension/tests/` — lightweight extraction tests.

## Validation

Run the extraction unit tests with:

```sh
node --test extension/tests/*.test.js
```

## Limitations / next steps

This is a local prototype, not a production scanner. Browser restrictions limit visibility into cross-origin frames and some response headers. A future server-assisted version should use explicit user-configured scope, enforce allowlists and rate limits on the server, authenticate users, log consent, and keep active checks disabled by default. Validate Docker deployment and live-browser behavior separately before claiming production readiness.
