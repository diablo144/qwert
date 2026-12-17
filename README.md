# ReconRelay

ReconRelay is a local Chromium extension plus Python service for organizing **authorized, passive reconnaissance**. The extension captures browser-visible metadata after a user click; the local service looks up public Certificate Transparency, DNS-over-HTTPS, and RDAP data for the explicitly scoped domain. Results stay in the browser profile and export as JSON.

> This is not a full active recon suite. It does not scan ports, crawl sites, probe services, exploit/test vulnerabilities, or submit forms. Those results can be imported from separate authorized tools. Use only for domains you own or are explicitly authorized to assess.

## Why not package reconftw as an extension?

[reconftw](https://github.com/six2dez/reconftw) is a command-line reconnaissance automation toolkit, not a browser extension. Its shell tooling and active network workflows do not fit the browser extension security model and should not be run automatically from a browser. ReconRelay instead provides a browser-native, consent-driven capture flow for the current page. For a project phase, this is a safer and demonstrable extension concept; do not represent it as a replacement for reconftw.

## Features

- Explicit click-to-capture of the current tab (no automatic collection).
- Captures title, URL, hostname, links, script paths, and form action/method/field names. URL query strings/fragments and form values are excluded from page capture.
- DevTools panel analyzes the current page's HAR for same-origin requests and available JavaScript response bodies. It flags key-like assignments and sensitive query parameter names, masks candidate values, and never uploads or saves scan content. False positives are expected.
- Passive domain discovery using Certificate Transparency (`crt.sh`), DNS-over-HTTPS, and public RDAP lookups, gated by a per-run authorization confirmation.
- Browser capture for current-page links, scripts, and form structure.
- Dashboard categories for the requested workflow, JSON import for separate authorized tools, local storage, export, and clear action.
- No port scanning, vulnerability testing, crawling, or remote probing. ASN/ports, technology, cloud, API, screenshot, vulnerability, and email results are import-only categories today.

## Run locally

1. Install Python 3.10 or later. No third-party Python packages are required.
2. From the repository root, run `python backend/server.py`. The service binds only to `127.0.0.1:8765`; it makes outbound requests only to the fixed public data sources documented above.
3. Open `chrome://extensions` and enable **Developer mode**.
4. Select **Load unpacked** and choose this repository's `extension/` folder.
5. Set an authorized domain scope, check the authorization confirmation, and run **Passive discovery**. You can also click **Capture current page** while viewing an in-scope page.
6. Review results, import external JSON if needed, export the project, or clear local data.
7. For JavaScript/network review, open Chrome DevTools on the in-scope page, reload it with the **Network** panel open, then select the **ReconRelay** DevTools panel. Confirm authorization and choose **Analyze loaded traffic**.

The extension uses the DevTools API to read the current tab's HAR; it does not request broad site access. The analyzer requires an exact saved scope match (domain or subdomain) and further limits analysis to the inspected page's origin.

## Import format

Select **Import JSON** in the extension. Supported project format:

```json
{
  "scope": "example.com",
  "modules": {
    "subdomains": [{"value": "www.example.com", "source": "authorized inventory"}],
    "dns": [{"title": "A record", "value": "192.0.2.10"}],
    "screenshots": [{"title": "Homepage", "url": "https://evidence.example/screenshot.png"}]
  },
  "findings": [{"category": "vulnerabilities", "title": "Example finding", "severity": "informational", "asset": "www.example.com", "source": "authorized tool"}],
  "assets": [{"type": "domain", "value": "example.com"}]
}
```

All fields are optional; at least one of `modules`, `findings`, or `assets` must be present. Imports are stored in the browser profile. Import only trusted files; imported data is displayed as text and is not executed.

## Project layout

- `extension/manifest.json` — MV3 configuration.
- `extension/popup.html`, `popup.css`, `popup.js` — interface and user-triggered capture.
- `extension/content.js` — read-only extraction of visible DOM metadata.
- `extension/background.js` — local report message handling.
- `extension/devtools.html`, `devtools.js`, `panel.html`, `panel.js` — DevTools HAR analysis UI and scope gate.
- `extension/secret-scan.js` — local secret-pattern matching with masked-only output.
- `backend/server.py` — loopback-only passive public-data collector.
- `extension/tests/` — lightweight extraction tests.

## Validation

Run the extraction unit tests with:

```sh
node --test extension/tests/*.test.js
```

## Limitations / next steps

This is a local prototype, not a production scanner. Public datasets can be incomplete, stale, or unavailable; DNS lookups are for the root domain only, and CT data may include stale names. Browser restrictions limit visibility into cross-origin frames and page resources. The local service intentionally has no active-scan modules. Port/service checks, vulnerability testing, screenshot automation, and email collection remain external/import-only. Validate the extension in Chrome and use only within written authorization.
