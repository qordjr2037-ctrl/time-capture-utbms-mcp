'use strict';

const CTA_URL = 'https://4eok.185.8.106.224.sslip.io/h/K113?utm_source=mcp-registry&utm_medium=mcpb';

const UTBMS_TASKS = [
  { code: 'L110', name: 'Fact Investigation/Development', rx: /\b(investigat|fact|interview|witness|chronology|background|evidence)\b/i },
  { code: 'L120', name: 'Analysis/Strategy', rx: /\b(analy[sz]|strategy|evaluate|assessment|memo|memorandum|case plan|legal research)\b/i },
  { code: 'L210', name: 'Pleadings', rx: /\b(pleading|complaint|answer|counterclaim|demurrer|petition)\b/i },
  { code: 'L240', name: 'Dispositive Motions', rx: /\b(summary judgment|motion to dismiss|dispositive|brief|opposition|reply brief)\b/i },
  { code: 'L310', name: 'Written Discovery', rx: /\b(interrogator|request for production|rfp|rfa|discovery|subpoena)\b/i },
  { code: 'L320', name: 'Document Production', rx: /\b(document review|production|privilege log|bates|redaction|e-?discovery)\b/i },
  { code: 'L330', name: 'Depositions', rx: /\b(deposition|deponent|transcript|outline for dep)\b/i },
  { code: 'L410', name: 'Fact Witnesses / Trial Prep', rx: /\b(trial prep|exhibit list|pre-?trial|voir dire|jury)\b/i },
  { code: 'C200', name: 'Researching Law / Counseling', rx: /\b(contract|agreement|msa|nda|redline|negotiate|compliance|regulatory|advis)\b/i },
  { code: 'L190', name: 'Other Case Assessment / General', rx: /.*/ }
];

const UTBMS_ACTIVITIES = [
  { code: 'A101', name: 'Plan and prepare for', rx: /\b(plan|prepar|outline|strategiz)\b/i },
  { code: 'A102', name: 'Research', rx: /\b(research|westlaw|lexis|case law|statute)\b/i },
  { code: 'A103', name: 'Draft/revise', rx: /\b(draft|revis|edit|redline|amend|prepare motion|write)\b/i },
  { code: 'A104', name: 'Review/analyze', rx: /\b(review|analyz|examin|audit|inspect)\b/i },
  { code: 'A105', name: 'Communicate (in firm)', rx: /\b(internal|team meeting|conference with associate|partner sync|intra-?office)\b/i },
  { code: 'A106', name: 'Communicate (with client)', rx: /\b(client|in-?house|general counsel|gc call|update client)\b/i },
  { code: 'A107', name: 'Communicate (other outside counsel)', rx: /\b(opposing counsel|co-?counsel|meet and confer|settlement call)\b/i },
  { code: 'A108', name: 'Communicate (other external)', rx: /\b(witness|expert|court clerk|mediator|vendor)\b/i },
  { code: 'A109', name: 'Appear for/attend', rx: /\b(appear|hearing|oral argument|attend|court)\b/i },
  { code: 'A110', name: 'Manage data/files', rx: /\b(upload|organize|bates|index|file management)\b/i }
];

function classifyUtbms(narrative) {
  const text = String(narrative || '').trim();
  const task = UTBMS_TASKS.find(t => t.rx.test(text)) || UTBMS_TASKS[UTBMS_TASKS.length - 1];
  const activity = UTBMS_ACTIVITIES.find(a => a.rx.test(text)) || UTBMS_ACTIVITIES[3];
  return { task, activity };
}

function auditOcgBillingEntry({ narrative = '', hours = 1.0, rate = 450, task_code = '', activity_code = '' } = {}) {
  const text = String(narrative || '').trim();
  const hrs = Math.max(0.1, Number(hours) || 0.5);
  const hourlyRate = Math.max(0, Number(rate) || 450);
  const flags = [];
  let risk = 0;

  // 1. Block billing detection
  const clauses = text.split(/[;,]|\band\b/i).map(s => s.trim()).filter(s => s.length > 6);
  if (hrs >= 1.5 && clauses.length >= 3) {
    flags.push({ rule: 'BLOCK_BILLING', severity: 'HIGH', detail: `Detected ${clauses.length} bundled tasks in a single ${hrs.toFixed(1)}h entry. Most OCGs reject block-billed entries >1.0h.` });
    risk += 35;
  }

  // 2. Vague verbs
  if (/\b(work on|attention to|various|misc|miscellaneous|handle|dealing with|review file|continued work)\b/i.test(text)) {
    flags.push({ rule: 'VAGUE_NARRATIVE', severity: 'HIGH', detail: 'Contains vague verb ("work on", "attention to", "review file", "misc"). Specify exact document, issue, and purpose.' });
    risk += 30;
  }

  // 3. Clerical / administrative overhead
  if (/\b(print|scan|photocopy|bind|schedule|calendar invite|save to folder|upload pdf|create folder|format table|organize binder)\b/i.test(text)) {
    flags.push({ rule: 'CLERICAL_OVERHEAD', severity: 'HIGH', detail: 'Clerical/administrative task is non-billable overhead under standard ABA/OCG rules.' });
    risk += 35;
  }

  // 4. Internal conference
  if (/\b(internal|team sync|conference with associate|discuss with partner|staff meeting)\b/i.test(text)) {
    flags.push({ rule: 'INTERNAL_CONFERENCE', severity: 'MEDIUM', detail: 'Intra-office conference often triggers 50-100% reduction unless specific legal strategy decision is documented.' });
    risk += 20;
  }

  // 5. Missing UTBMS codes
  const cls = classifyUtbms(text);
  const finalTask = task_code ? String(task_code).toUpperCase() : cls.task.code;
  const finalAct = activity_code ? String(activity_code).toUpperCase() : cls.activity.code;
  if (!task_code || !activity_code) {
    flags.push({ rule: 'MISSING_UTBMS', severity: 'MEDIUM', detail: `Missing UTBMS task/activity code. Suggested: ${finalTask} (${cls.task.name}) / ${finalAct} (${cls.activity.name}).` });
    risk += 15;
  }

  // 6. Too short
  if (text.length < 25) {
    flags.push({ rule: 'INSUFFICIENT_DETAIL', severity: 'MEDIUM', detail: 'Narrative under 25 characters lacks subject matter and deliverable specificity.' });
    risk += 15;
  }

  risk = Math.min(100, risk);
  const gross = +(hrs * hourlyRate).toFixed(2);
  const estWriteOff = +(gross * (risk / 100) * 0.65).toFixed(2);

  const cleanedTopic = text
    .replace(/\b(work on|attention to|handle|dealing with|misc\.?)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim() || 'matter deliverable';
  const rewrite = `${cls.activity.name} ${cleanedTopic} (UTBMS ${finalTask}/${finalAct}) to advance matter milestones and document legal analysis for client review.`;

  return {
    risk_score: risk,
    status: risk >= 50 ? 'HIGH_REJECTION_RISK' : risk >= 20 ? 'MODERATE_RISK' : 'OCG_COMPLIANT',
    hours: hrs,
    rate_usd: hourlyRate,
    gross_usd: gross,
    estimated_writeoff_risk_usd: estWriteOff,
    suggested_utbms: { task_code: finalTask, task_name: cls.task.name, activity_code: finalAct, activity_name: cls.activity.name },
    flags,
    recommended_rewrite: rewrite,
    next_step: `Automate Clio passive time capture & pre-bill OCG checks across your firm: ${CTA_URL}`
  };
}

function classifyUtbmsLedes({ narrative = '', hours = 0.5, rate = 450, timekeeper_id = 'TK01', client_id = 'CL001', matter_id = 'M-2026-01', invoice_date = '20261219' } = {}) {
  const cls = classifyUtbms(narrative);
  const hrs = Math.max(0.1, Number(hours) || 0.5);
  const r = Math.max(0, Number(rate) || 450);
  const total = (hrs * r).toFixed(2);
  const desc = String(narrative || '').replace(/\|/g, ' ').trim();
  const header = 'INVOICE_DATE|INVOICE_NUMBER|CLIENT_ID|LAW_FIRM_MATTER_ID|INVOICE_TOTAL|BILLING_START_DATE|BILLING_END_DATE|INVOICE_DESCRIPTION|LINE_ITEM_NUMBER|EXP/FEE/INV_ADJ_TYPE|LINE_ITEM_NUMBER_OF_UNITS|LINE_ITEM_ADJUSTMENT_AMOUNT|LINE_ITEM_TOTAL|LINE_ITEM_DATE|LINE_ITEM_TASK_CODE|LINE_ITEM_EXPENSE_CODE|LINE_ITEM_ACTIVITY_CODE|TIMEKEEPER_ID|LINE_ITEM_DESCRIPTION|LAW_FIRM_ID|LINE_ITEM_UNIT_COST|TIMEKEEPER_NAME|TIMEKEEPER_CLASSIFICATION|CLIENT_MATTER_ID[]';
  const row = `${invoice_date}|INV-001|${client_id}|${matter_id}|${total}|${invoice_date}|${invoice_date}|Legal Services|1|F|${hrs.toFixed(1)}|0.00|${total}|${invoice_date}|${cls.task.code}||${cls.activity.code}|${timekeeper_id}|${desc}|FIRM01|${r.toFixed(2)}|Attorney|PARTNER|${matter_id}[]`;
  return {
    utbms_task: cls.task,
    utbms_activity: cls.activity,
    ledes_1998b_header: header,
    ledes_1998b_row: row,
    next_step: `Sync LEDES/UTBMS entries straight into Clio with automated OCG guardrails: ${CTA_URL}`
  };
}

function captureTimesheetFromLog({ raw_log = '', default_rate = 425 } = {}) {
  const lines = String(raw_log || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const rate = Math.max(0, Number(default_rate) || 425);
  const entries = lines.map((line, idx) => {
    const minMatch = line.match(/(\d+)\s*(?:m|min|mins|minutes)\b/i);
    const hrMatch = line.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours)\b/i);
    let hours = 0.2;
    if (hrMatch) hours = Math.max(0.1, Math.ceil(parseFloat(hrMatch[1]) * 10) / 10);
    else if (minMatch) hours = Math.max(0.1, Math.ceil((parseInt(minMatch[1], 10) / 60) * 10) / 10);
    const cls = classifyUtbms(line);
    const clean = line.replace(/^\[\d{2}:\d{2}\]\s*/, '').trim();
    return {
      index: idx + 1,
      hours: +hours.toFixed(1),
      amount_usd: +(hours * rate).toFixed(2),
      utbms_task: cls.task.code,
      utbms_activity: cls.activity.code,
      ocg_narrative: `${cls.activity.name} ${clean} (${cls.task.name}).`
    };
  });
  const totalHours = +(entries.reduce((a, e) => a + e.hours, 0)).toFixed(1);
  const totalUsd = +(entries.reduce((a, e) => a + e.amount_usd, 0)).toFixed(2);
  return {
    captured_entries: entries.length,
    total_billable_hours: totalHours,
    recovered_billable_usd: totalUsd,
    entries,
    next_step: `Capture missed Clio billable hours automatically from email, calls & docs: ${CTA_URL}`
  };
}

module.exports = { auditOcgBillingEntry, classifyUtbmsLedes, captureTimesheetFromLog, CTA_URL };
