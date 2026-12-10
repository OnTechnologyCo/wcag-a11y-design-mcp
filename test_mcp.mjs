import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import readline from 'node:readline';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const proc = spawn(process.execPath, [path.join(__dirname, 'src', 'server.js')], { stdio: ['pipe', 'pipe', 'pipe'] });
const rl = readline.createInterface({ input: proc.stdout });
const pending = new Map();

rl.on('line', (line) => {
  const msg = JSON.parse(line);
  if (msg.id !== undefined && pending.has(msg.id)) {
    const resolve = pending.get(msg.id);
    pending.delete(msg.id);
    resolve(msg);
  }
});

function rpc(id, method, params = {}) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout on ${method}`)), 10000);
    pending.set(id, (res) => { clearTimeout(timer); resolve(res); });
    proc.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  });
}

try {
  const init = await rpc(1, 'initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } });
  assert.equal(init.result.serverInfo.name, 'wcag-a11y-design-mcp');

  const list = await rpc(2, 'tools/list');
  assert.equal(list.result.tools.length, 5);
  console.log('TEST 1 (MCP initialize + tools/list 5 WCAG/Design tools): PASS');

  const wcag = await rpc(3, 'tools/call', {
    name: 'check_wcag_contrast',
    arguments: { foregroundHex: '#2563EB', backgroundHex: '#FFFFFF' }
  });
  const wcagData = JSON.parse(wcag.result.content[0].text);
  assert.equal(wcagData.aaNormalText, true);
  assert.ok(wcagData.contrastRatio > 5.0);
  console.log('TEST 2 (check_wcag_contrast): PASS | ratio=', wcagData.contrastRatio, 'AA=', wcagData.aaNormalText);

  const a11y = await rpc(4, 'tools/call', {
    name: 'audit_html_accessibility',
    arguments: { html: '<body><h1>Title</h1><h3>Skipped</h3><img src="x.png"><button><svg></svg></button><div onClick="go()">Click</div></body>' }
  });
  const a11yData = JSON.parse(a11y.result.content[0].text);
  assert.ok(a11yData.findingCount >= 4);
  console.log('TEST 3 (audit_html_accessibility): PASS | findings=', a11yData.findingCount, 'score=', a11yData.score);
} finally {
  proc.kill();
}
