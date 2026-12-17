const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const context = {};
vm.runInNewContext(fs.readFileSync(require.resolve('../secret-scan.js'), 'utf8'), context);
const scanner = context.ReconRelaySecretScan;

test('detects known sensitive assignment names and masks values', () => {
  const results = scanner.scanText(`const cfg = { api_key: "sk_live_supersecretvalue", aws_secret_access_key: 'verySecretValue123' };`, 'https://example.test/app.js');
  assert.equal(results.length, 2);
  assert.equal(results[0].name, 'api_key');
  assert.equal(results[0].masked, '••••••••alue');
  assert.equal(JSON.stringify(results).includes('sk_live_supersecretvalue'), false);
  assert.equal(JSON.stringify(results).includes('verySecretValue123'), false);
});

test('ignores obvious placeholders and supports query-key matching', () => {
  assert.equal(scanner.scanText(`const api_key = "your_api_key_here";`, 'app.js').length, 0);
  assert.equal(scanner.isSensitiveName('AWS_ACCESS_KEY_ID'), true);
  assert.equal(scanner.isSensitiveName('normal'), false);
});
