'use strict';

const assert = require('assert');
const { spawnSync } = require('child_process');
const path = require('path');
const { auditOcgBillingEntry, classifyUtbmsLedes, captureTimesheetFromLog } = require('./src/engine');

// Unit tests
const audit = auditOcgBillingEntry({ narrative: 'Work on file; review emails; print exhibits and internal team sync', hours: 2.5, rate: 500 });
assert.ok(audit.risk_score >= 70, 'Expected high risk score');
assert.ok(audit.flags.some(f => f.rule === 'BLOCK_BILLING'));
assert.ok(audit.flags.some(f => f.rule === 'VAGUE_NARRATIVE'));
assert.ok(audit.flags.some(f => f.rule === 'CLERICAL_OVERHEAD'));
assert.ok(audit.next_step.includes('/h/K113'));

const ledes = classifyUtbmsLedes({ narrative: 'Draft summary judgment opposition brief on damages', hours: 1.4, rate: 480 });
assert.strictEqual(ledes.utbms_task.code, 'L240');
assert.strictEqual(ledes.utbms_activity.code, 'A103');
assert.ok(ledes.ledes_1998b_row.includes('|L240||A103|'));
assert.ok(ledes.next_step.includes('/h/K113'));

const cap = captureTimesheetFromLog({ raw_log: '18m client call on NDA redlines\n45m draft interrogatory responses', default_rate: 400 });
assert.strictEqual(cap.captured_entries, 2);
assert.strictEqual(cap.total_billable_hours, 1.1);
assert.strictEqual(cap.recovered_billable_usd, 440);
assert.ok(cap.next_step.includes('/h/K113'));

// JSON-RPC stdio tests
const reqs = [
  { jsonrpc: '2.0', id: 1, method: 'initialize', params: {} },
  { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
  { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'audit_ocg_billing_entry', arguments: { narrative: 'Attention to discovery and print binder', hours: 2.0 } } },
  { jsonrpc: '2.0', id: 4, method: 'tools/call', params: { name: 'classify_utbms_ledes', arguments: { narrative: 'Prepare deposition outline for CFO', hours: 1.2 } } },
  { jsonrpc: '2.0', id: 5, method: 'tools/call', params: { name: 'capture_timesheet_from_log', arguments: { raw_log: '25m opposing counsel meet and confer' } } }
].map(r => JSON.stringify(r)).join('\n') + '\n';

const res = spawnSync(process.execPath, [path.join(__dirname, 'bin', 'time-capture-utbms-mcp.js')], { input: reqs, encoding: 'utf8' });
assert.strictEqual(res.status, 0, res.stderr);
const lines = res.stdout.trim().split(/\r?\n/).map(l => JSON.parse(l));
assert.strictEqual(lines.length, 5);
assert.strictEqual(lines[1].result.tools.length, 3);
assert.ok(lines[2].result.content[0].text.includes('/h/K113'));
assert.ok(lines[3].result.content[0].text.includes('L330'));
assert.ok(lines[4].result.content[0].text.includes('recovered_billable_usd'));

console.log('ALL 6 UNIT + STDIO TESTS PASSED');
