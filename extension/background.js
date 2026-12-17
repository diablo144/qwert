const HISTORY_KEY = 'reports';

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === 'SAVE_REPORT' && message.report) {
    chrome.storage.local.get(HISTORY_KEY).then(({ reports = [] }) => {
      const report = { ...message.report, response: message.response || null };
      return chrome.storage.local.set({ [HISTORY_KEY]: [report, ...reports].slice(0, 20) });
    }).then(() => sendResponse({ ok: true })).catch(() => sendResponse({ ok: false }));
    return true;
  }
});
