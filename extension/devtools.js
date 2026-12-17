const SecretScan = globalThis.ReconRelaySecretScan;
let panelWindow = null;

chrome.devtools.panels.create('ReconRelay', '', 'panel.html', panel => {
  panel.onShown.addListener(window => { panelWindow = window; });
  panel.onHidden.addListener(() => { panelWindow = null; });
});

function inScope(host, scope) { return !!scope && (host === scope || host.endsWith('.' + scope)); }
function cleanUrl(raw) { try { const u = new URL(raw); u.search = ''; u.hash = ''; return u.href; } catch { return ''; } }
function mask(value) { return SecretScan.mask(value); }
function placeholder(value) { return SecretScan.isPlaceholder(value); }
function scanText(text, source, kind, hits) {
  for (const hit of SecretScan.scanText(text, source, kind)) {
    if (!hits.some(item => item.identity === hit.identity)) hits.push(hit);
    if (hits.length >= 100) break;
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'RECONRELAY_GET_SCOPE') {
    chrome.storage.local.get('reconrelayProject').then(({ reconrelayProject = {} }) => sendResponse({ scope: String(reconrelayProject.scope || '').toLowerCase().replace(/\.$/, '') }));
    return true;
  }
  if (message?.type !== 'RECONRELAY_ANALYZE') return;
  if (!message.authorized) { sendResponse({ error: 'Confirm authorization first.' }); return; }
  if (!panelWindow) { sendResponse({ error: 'Open the ReconRelay DevTools panel and retry.' }); return; }
  chrome.storage.local.get('reconrelayProject').then(({ reconrelayProject = {} }) => {
    const scope = String(reconrelayProject.scope || '').toLowerCase().replace(/\.$/, '');
    const page = new URL(chrome.devtools.inspectedWindow.location.href);
    if (!inScope(page.hostname.toLowerCase(), scope)) {
      panelWindow.receiveAnalysis({ error: `Inspected page is outside saved scope ${scope || '(not set)'}.` });
      sendResponse({ ok: false }); return;
    }
    chrome.devtools.network.getHAR(har => {
      const requests = [], hits = [];
      let jsCount = 0, bodyBytes = 0;
      for (const entry of (har?.entries || []).slice(-1000)) {
        let parsed;
        try { parsed = new URL(entry.request.url); } catch { continue; }
        if (parsed.origin !== page.origin || !inScope(parsed.hostname.toLowerCase(), scope)) continue;
        requests.push({ method: entry.request.method || 'GET', status: entry.response.status, url: cleanUrl(entry.request.url) });
        for (const [name, value] of parsed.searchParams.entries()) {
          if (SecretScan.isSensitiveName(name) && String(value).length >= 8 && !placeholder(value)) {
            hits.push({ identity: `${name.toLowerCase()}|${mask(value)}|${cleanUrl(entry.request.url)}`, name, masked: mask(value), source: cleanUrl(entry.request.url), kind: 'request query parameter' });
          }
        }
        const mime = String(entry.response?.content?.mimeType || '').toLowerCase();
        const urlLooksJs = /\.(?:m?js)$/i.test(parsed.pathname);
        const content = entry.response?.content;
        if (!content?.text || !(urlLooksJs || /javascript|ecmascript/.test(mime))) continue;
        if (bodyBytes >= 5_000_000) break;
        let text = content.text;
        if (content.encoding === 'base64') { try { text = atob(text); } catch { continue; } }
        text = text.slice(0, 5_000_000 - bodyBytes);
        bodyBytes += text.length; jsCount++;
        scanText(text, cleanUrl(entry.request.url), 'JavaScript response body', hits);
      }
      panelWindow.receiveAnalysis({ scope, requests, hits: hits.slice(0, 100), jsCount });
      sendResponse({ ok: true });
    });
    return undefined;
  }).catch(error => sendResponse({ error: error.message }));
  return true;
});
