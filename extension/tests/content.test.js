const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

function extract() {
  const elements = {
    'a[href]': [
      { innerText: 'Safe link', getAttribute: () => '', href: 'https://example.test/path?token=secret#section' },
      { innerText: 'Email', getAttribute: () => '', href: 'mailto:test@example.test' }
    ],
    'script[src]': [{ src: 'https://example.test/app.js?v=2' }]
  };
  const form = { action: 'https://example.test/login?next=secret', method: 'post', elements: [{ name: 'username', type: 'text', value: 'never read' }, { name: 'password', type: 'password', value: 'secret' }] };
  const document = { title: 'Demo', querySelectorAll: selector => elements[selector] || [], forms: [form] };
  const location = { href: 'https://example.test/?session=secret', hostname: 'example.test' };
  const source = fs.readFileSync(require.resolve('../content.js'), 'utf8');
  return vm.runInNewContext(source, { document, location, URL, Date });
}

test('captures metadata while stripping queries/fragments and omitting values', () => {
  const report = extract();
  assert.equal(report.url, 'https://example.test/');
  assert.equal(report.links.length, 1);
  assert.equal(report.links[0].url, 'https://example.test/path');
  assert.equal(report.scripts[0], 'https://example.test/app.js');
  assert.equal(report.forms[0].action, 'https://example.test/login');
  assert.deepEqual(JSON.parse(JSON.stringify(report.forms[0].fields)), [{ name: 'username', type: 'text' }, { name: 'password', type: 'password' }]);
  assert.equal(JSON.stringify(report).includes('secret'), false);
  assert.equal(JSON.stringify(report).includes('never read'), false);
});
