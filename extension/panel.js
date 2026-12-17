const $ = id => document.getElementById(id);
let scope = '';
function cleanScope(value) { return String(value || '').toLowerCase().replace(/\.$/, ''); }
function showScope() { $('scope').textContent = scope ? `Saved scope: ${scope}` : 'No saved scope — set it in the extension popup first.'; }

chrome.runtime.sendMessage({ type: 'RECONRELAY_GET_SCOPE' }, response => {
  scope = cleanScope(response?.scope); showScope();
});
$('scan').addEventListener('click', () => {
  if (!$('consent').checked) { $('status').textContent = 'Confirm that you are authorized to review this scope.'; return; }
  if (!scope) { $('status').textContent = 'Set and save the target scope in the ReconRelay popup first.'; return; }
  $('status').textContent = 'Reading the current DevTools HAR…';
  chrome.runtime.sendMessage({ type: 'RECONRELAY_ANALYZE', authorized: true }, response => {
    if (response?.error) $('status').textContent = response.error;
  });
});
window.receiveAnalysis = data => {
  if (data.error) { $('status').textContent = data.error; return; }
  $('req-count').textContent = data.requests.length;
  $('js-count').textContent = data.jsCount;
  $('finding-count').textContent = data.hits.length;
  const findings = $('findings');
  if (!data.hits.length) findings.textContent = 'No matching secret-like assignments found in the scanned material.';
  else findings.replaceChildren(...data.hits.map(hit => {
    const row = document.createElement('div'); row.className = 'finding';
    const badge = document.createElement('span'); badge.className = 'badge'; badge.textContent = hit.name;
    const masked = document.createElement('span'); masked.className = 'mask'; masked.textContent = hit.masked;
    const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = `${hit.kind} · ${hit.source}`;
    row.append(badge, masked, meta); return row;
  }));
  const network = $('network');
  if (!data.requests.length) network.textContent = 'No same-origin requests found in the available HAR.';
  else network.replaceChildren(...data.requests.slice(0, 250).map(item => {
    const row = document.createElement('div'); row.className = 'request';
    const method = document.createElement('b'); method.textContent = item.method;
    const status = document.createElement('span'); status.textContent = ` · ${item.status || '—'} · `;
    const url = document.createElement('span'); url.textContent = item.url;
    row.append(method, status, url); return row;
  }));
  $('status').textContent = `Finished: ${data.requests.length} same-origin requests reviewed, ${data.jsCount} script bodies available, ${data.hits.length} masked potential matches. Nothing was uploaded or saved.`;
};
