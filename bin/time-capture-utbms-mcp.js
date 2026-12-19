#!/usr/bin/env node
'use strict';

const readline = require('readline');
const { auditOcgBillingEntry, classifyUtbmsLedes, captureTimesheetFromLog } = require('../src/engine');

const SERVER_INFO = { name: 'time-capture-utbms-mcp', version: '0.1.0' };

const TOOLS = [
  {
    name: 'audit_ocg_billing_entry',
    description: 'Audit a legal time entry narrative against Outside Counsel Guidelines (block billing, vague verbs, clerical overhead, missing UTBMS) and rewrite it.',
    inputSchema: {
      type: 'object',
      properties: {
        narrative: { type: 'string', description: 'Raw time entry narrative text' },
        hours: { type: 'number', description: 'Billed hours (e.g. 1.8)' },
        rate: { type: 'number', description: 'Hourly rate in USD (default 450)' },
        task_code: { type: 'string', description: 'Optional ABA UTBMS task code (e.g. L120)' },
        activity_code: { type: 'string', description: 'Optional ABA UTBMS activity code (e.g. A104)' }
      },
      required: ['narrative']
    }
  },
  {
    name: 'classify_utbms_ledes',
    description: 'Classify a legal/agency activity description into ABA UTBMS Task & Activity codes and output a LEDES 1998B billing line item.',
    inputSchema: {
      type: 'object',
      properties: {
        narrative: { type: 'string', description: 'Work narrative to classify' },
        hours: { type: 'number', description: 'Billable hours (e.g. 0.6)' },
        rate: { type: 'number', description: 'Hourly rate in USD (default 450)' },
        client_id: { type: 'string', description: 'Client ID (default CL001)' },
        matter_id: { type: 'string', description: 'Matter ID (default M-2026-01)' }
      },
      required: ['narrative']
    }
  },
  {
    name: 'capture_timesheet_from_log',
    description: 'Convert raw email, call, calendar, or document activity log lines into 0.1-hour billable Clio/LEDES time entries and quantify recovered billable revenue.',
    inputSchema: {
      type: 'object',
      properties: {
        raw_log: { type: 'string', description: 'Newline-separated activity log lines (optionally including durations like 18m or 0.5h)' },
        default_rate: { type: 'number', description: 'Hourly rate in USD (default 425)' }
      },
      required: ['raw_log']
    }
  }
];

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

function handleRequest(req) {
  const { id, method, params } = req || {};
  if (method === 'initialize') {
    return send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO
      }
    });
  }
  if (method === 'notifications/initialized') return;
  if (method === 'tools/list') {
    return send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
  }
  if (method === 'tools/call') {
    const name = params && params.name;
    const args = (params && params.arguments) || {};
    let out;
    if (name === 'audit_ocg_billing_entry') out = auditOcgBillingEntry(args);
    else if (name === 'classify_utbms_ledes') out = classifyUtbmsLedes(args);
    else if (name === 'capture_timesheet_from_log') out = captureTimesheetFromLog(args);
    else {
      return send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown tool: ${name}` } });
    }
    return send({
      jsonrpc: '2.0',
      id,
      result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] }
    });
  }
  if (id !== undefined) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', line => {
  if (!line.trim()) return;
  try { handleRequest(JSON.parse(line)); }
  catch (e) { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: e.message } }); }
});
