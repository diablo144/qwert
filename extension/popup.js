const $ = id => document.getElementById(id);
let latest;

function render(report) {
  latest = report;
  $('latest').hidden = !report;
  if (!report) return;
  const rows = [
    ['Page', report.title || '(untitled)'], ['URL', report.url], ['Captured', new Date(report.capturedAt).toLocaleString()]
  ];
  $('summary').replaceChildren(...rows.map(([label, value]) => {
    const div = document.createElement('div'); div.className = 'item';
    const name = document.createElement('span'); name.className = 'label'; name.textContent = label;
    const content = document.createElement('span'); content.className = 'value'; content.textContent = value || '—';
    div.append(name, content); return div;
  }));
  const metrics = document.createElement('div'); metrics.className = 'metrics';
  for (const [label, count] of [['Links', report.links.length], ['Scripts', report.scripts.length], ['Forms', report.forms.length]]) {
    const item = document.createElement('div'); item.className = 'metric'; item.textContent = count;
    const small = document.createElement('small'); small.textContent = label; item.append(small); metrics.append(item);
  }
  $('summary').append(metrics);
}

async function loadLatest() {
  const { reports = [] } = await chrome.storage.local.get('reports');
  render(reports[0]);
}

$('capture').addEventListener('click', async () => {
  $('status').textContent = 'Capturing current tab…';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !/^https?:/.test(tab.url || '')) throw new Error('Open a regular HTTP or HTTPS page first.');
    const [{ result: report }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    // No extra requests are sent: this stays passive and limited to the current DOM.
    const saved = await chrome.runtime.sendMessage({ type: 'SAVE_REPORT', report, response: null });
    if (!saved?.ok) throw new Error('Could not save the report locally.');
    $('status').textContent = 'Captured and saved locally.';
    await loadLatest();
  } catch (error) { $('status').textContent = error.message || 'Capture failed.'; }
});

$('export').addEventListener('click', () => {
  if (!latest) return;
  const blob = new Blob([JSON.stringify(latest, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = `reconrelay-${latest.hostname}-${latest.capturedAt.slice(0, 10)}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$('clear').addEventListener('click', async () => { await chrome.storage.local.remove('reports'); render(null); $('status').textContent = 'Local history cleared.'; });
loadLatest();
