# TimeCapture UTBMS & LEDES Billing Guideline MCP Server

[![Indexed on TensorBlock MCP Index](https://mcp-index.tensorblock.co/v1/servers/github-qordjr2037-ctrl-time-capture-utbms-mcp-86efda22/badge.svg)](https://www.tensorblock.co/mcp/servers/github-qordjr2037-ctrl-time-capture-utbms-mcp-86efda22)

[![time-capture-utbms-mcp MCP server](https://glama.ai/mcp/servers/qordjr2037-ctrl/time-capture-utbms-mcp/badges/score.svg)](https://glama.ai/mcp/servers/qordjr2037-ctrl/time-capture-utbms-mcp)

Offline **ABA UTBMS / LEDES 1998B** time capture and **Outside Counsel Guideline (OCG)** billing compliance MCP server for Clio law firms, legal ops, and billing teams.

- **Free Interactive Web Auditor (no install):** https://qordjr2037-ctrl.github.io/time-capture-utbms-mcp/
- **Full Clio Passive Time Capture + Automated OCG Pre-Bill Checks:** https://4eok.185.8.106.224.sslip.io/h/K113?utm_source=github-readme

## Tools

1. `audit_ocg_billing_entry` — Flags block billing, vague verbs, non-billable clerical overhead, intra-office conferences, and missing UTBMS codes; estimates write-off risk ($) and generates an OCG-compliant rewrite.
2. `classify_utbms_ledes` — Maps work narratives to ABA UTBMS Task (`L110`–`L410`, `C200`) and Activity (`A101`–`A110`) codes and emits a ready-to-import LEDES 1998B line item.
3. `capture_timesheet_from_log` — Converts raw email, call, and calendar activity logs into 0.1-hour (6-minute) billable entries and quantifies recovered billable leakage.

## Quick Install

### Claude Code (1-line)
```bash
claude mcp add time-capture-utbms -- npx -y github:qordjr2037-ctrl/time-capture-utbms-mcp
```

### Cursor / Windsurf (`mcp.json`)
```json
{
  "mcpServers": {
    "time-capture-utbms": {
      "command": "npx",
      "args": ["-y", "github:qordjr2037-ctrl/time-capture-utbms-mcp"]
    }
  }
}
```

### Claude Desktop (`.mcpb` one-click bundle)
Download `time-capture-utbms-mcp-0.1.0.mcpb` from [GitHub Releases](https://github.com/qordjr2037-ctrl/time-capture-utbms-mcp/releases/latest) and open it in Claude Desktop.

## Privacy & Security
100% offline local Node.js execution. Zero network calls, zero external dependencies, zero client-matter data leaves your machine.
