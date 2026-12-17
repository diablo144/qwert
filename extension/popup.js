const $ = id => document.getElementById(id);
const MODULES = [
  ['domain', 'Domain information', 'Domain, registrar, WHOIS'],
  ['subdomains', 'Subdomain enumeration', 'Hostnames from authorized sources'],
  ['dns', 'DNS enumeration', 'DNS records and resolution data'],
  ['network', 'IP / ASN / ports', 'Address, ASN, service results'],
  ['technology', 'Technology fingerprinting', 'Detected frameworks and platforms'],
  ['http', 'HTTP analysis', 'Headers and response observations'],
  ['cloud', 'Cloud enumeration', 'Cloud assets and exposure inventory'],
  ['javascript', 'JavaScript discovery', 'Script paths and references'],
  ['api', 'API discovery', 'Known routes and API references'],
  ['screenshots', 'Screenshot collection', 'Screenshot evidence references'],
  ['vulnerabilities', 'Vulnerability findings', 'Imported findings only; no testing'],
  ['emails', 'Email enumeration', 'Addresses from authorized sources'],
  ['browser', 'Browser page capture', 'Links, scripts, form structure']
];
let project = { scope: '', findings: [], modules: {} };
const esc = value => String(value ?? '').slice(0, 2000);

function render() {
  $('scope').value = project.scope || '';
  const workflow = $('workflow-list');
  workflow.replaceChildren(...MODULES.map(([key, name, description]) => {
    const count = (project.modules[key] || []).length;
    const item = document.createElement('div'); item.className = `module ${count ? 'ready' : ''}`;
    const dot = document.createElement('i'); dot.className = 'dot';
    const text = document.createElement('div');
    const strong = document.createElement('strong'); strong.textContent = name;
    const small = document.createElement('small'); small.textContent = count ? `${count} item${count === 1 ? '' : 's'} imported` : description;
    text.append(strong, small); item.append(dot, text); return item;
  }));
  const all = [...project.findings];
  for (const [category, entries] of Object.entries(project.modules)) {
    if (Array.isArray(entries)) for (const entry of entries) all.push({ category, ...(typeof entry === 'string' ? { title: entry } : entry) });
  }
  $('result-count').textContent = `${all.length} result${all.length === 1 ? '' : 's'} · ${project.scope || 'No scope label set'}`;
  const list = $('results-list');
  if (!all.length) { list.innerHTML = '<div class="empty">Import a results JSON file or capture the active page.</div>'; return; }
  list.replaceChildren(...all.slice(0, 300).map(item => {
    const row = document.createElement('div'); row.className = 'result';
    const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = esc(item.category || item.module || 'result');
    const title = document.createElement('span'); title.className = 'result-title'; title.textContent = esc(item.title || item.value || item.asset || item.url || 'Imported item');
    row.append(tag, title);
    if (item.severity) { const severity = document.createElement('span'); severity.className = 'result-severity'; severity.textContent = esc(item.severity); row.append(severity); }
    const detailText = [item.asset, item.url, item.source, item.details].filter(Boolean).join(' · ');
    if (detailText) { const detail = document.createElement('div'); detail.className = 'result-detail'; detail.textContent = esc(detailText); row.append(detail); }
    return row;
  }));
}
async function load() { const data = await chrome.storage.local.get('reconrelayProject'); project = data.reconrelayProject || project; render(); }
async function save() { await chrome.storage.local.set({ reconrelayProject: project }); render(); }

$('save-scope').addEventListener('click', async () => {
  const value = $('scope').value.trim();
  if (value && !/^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(value)) { $('status').textContent = 'Enter a domain name as a project scope label.'; return; }
  project.scope = value; await save(); $('status').textContent = 'Scope label saved locally.';
});

$('import-file').addEventListener('change', async event => {
  const file = event.target.files[0]; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Expected a JSON object.');
    if (data.scope && !project.scope) project.scope = esc(data.scope);
    if (data.modules && typeof data.modules === 'object') {
      for (const [key, value] of Object.entries(data.modules)) {
        const safeKey = key.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 40);
        const items = Array.isArray(value) ? value : [value];
        project.modules[safeKey] = [...(project.modules[safeKey] || []), ...items.slice(0, 1000)].slice(-3000);
      }
    }
    if (Array.isArray(data.findings)) project.findings = [...project.findings, ...data.findings.slice(0, 3000)].slice(-5000);
    if (Array.isArray(data.assets)) project.findings = [...project.findings, ...data.assets.slice(0, 3000).map(asset => ({ category: 'asset', ...asset }))].slice(-5000);
    if (!data.modules && !data.findings && !data.assets) throw new Error('No modules, findings, or assets arrays found.');
    await save(); $('status').textContent = `Imported results from ${file.name}.`;
  } catch (error) { $('status').textContent = `Import failed: ${error.message}`; }
  event.target.value = '';
});

$('discover').addEventListener('click', async () => {
  const domain = $('scope').value.trim().toLowerCase().replace(/\\.$/, '');
  if (!domain) { $('status').textContent = 'Set and save an authorized domain scope first.'; return; }
  if (!$('authorized').checked) { $('status').textContent = 'Confirm authorization before discovery.'; return; }
  $('status').textContent = 'Querying passive public datasets…';
  try {
    const response = await fetch('http://127.0.0.1:8765/api/discover', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ domain, authorized: true })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Collector request failed.');
    project.scope = domain;
    for (const [key, items] of Object.entries(data.modules || {})) {
      project.modules[key] = [...(project.modules[key] || []), ...items].slice(-3000);
    }
    project.findings = [...project.findings, ...(data.findings || [])].slice(-5000);
    await save();
    $('status').textContent = `Passive discovery finished. ${data.errors?.length ? data.errors.join('; ') : 'Results saved locally.'}`;
  } catch (error) { $('status').textContent = `Collector unavailable or failed: ${error.message}. Start backend/server.py and try again.`; }
});

$('capture').addEventListener('click', async () => {
  $('status').textContent = 'Reading active page…';
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !/^https?:/.test(tab.url || '')) throw new Error('Open a regular HTTP or HTTPS page first.');
    const [{ result }] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
    project.modules.browser = [...(project.modules.browser || []), result].slice(-100);
    await save(); $('status').textContent = 'Page metadata captured locally. No extra requests sent.';
  } catch (error) { $('status').textContent = error.message || 'Capture failed.'; }
});
$('export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify({ schemaVersion: 1, exportedAt: new Date().toISOString(), ...project }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url;
  a.download = `reconrelay-${(project.scope || 'project').replace(/[^a-z0-9.-]/gi, '-')}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
});
$('clear').addEventListener('click', async () => { project = { scope: '', findings: [], modules: {} }; await chrome.storage.local.remove(['reconrelayProject', 'reports']); await save(); $('status').textContent = 'Project data cleared from local storage.'; });
load();
