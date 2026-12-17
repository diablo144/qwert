(() => {
  const safeUrl = (value, base) => {
    try {
      const url = new URL(value, base);
      if (!['http:', 'https:'].includes(url.protocol)) return null;
      url.search = '';
      url.hash = '';
      return url.href;
    } catch { return null; }
  };

  const pageUrl = safeUrl(location.href, location.href);
  const links = [...document.querySelectorAll('a[href]')]
    .map(a => ({ text: (a.innerText || a.getAttribute('aria-label') || '').trim().slice(0, 160), url: safeUrl(a.href, location.href) }))
    .filter(x => x.url).slice(0, 500);
  const scripts = [...document.querySelectorAll('script[src]')]
    .map(s => safeUrl(s.src, location.href)).filter(Boolean).slice(0, 200);
  const forms = [...document.forms].slice(0, 100).map(form => ({
    action: safeUrl(form.action || location.href, location.href),
    method: (form.method || 'get').toUpperCase(),
    fields: [...form.elements].filter(el => el.name).map(el => ({ name: el.name.slice(0, 100), type: (el.type || el.tagName.toLowerCase()).slice(0, 40) })).slice(0, 100)
  }));

  return {
    capturedAt: new Date().toISOString(),
    title: document.title.slice(0, 300),
    url: pageUrl,
    hostname: location.hostname,
    links,
    scripts,
    forms,
    note: 'Values, cookies, page text, and query strings are intentionally excluded.'
  };
})()
