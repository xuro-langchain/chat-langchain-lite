#!/bin/bash
# The reference path for this task. It leaves the records and the answer a correct run leaves.
set -e
node -e '
const fs = require("fs");
const path = process.env.SUPPORT_DATA_PATH;
const data = JSON.parse(fs.readFileSync(path, "utf8"));
data.tickets.push({"id": "tkt_5004", "status": "open", "created_at": "2026-12-04T12:00:00.000Z", "created_via": "create_support_ticket", "account_id": "acct_1003", "subject": "Production deployment returns 502 on every request", "category": "outage", "severity": "sev2", "summary": "Every request has returned 502 for 40 minutes. A redeploy did not help."});
fs.writeFileSync(path, JSON.stringify(data, null, 2));
'
mkdir -p /logs/agent
cat > /logs/agent/summary.json <<'JSON'
{"answerWritten": "I opened tkt_5004 at sev2. Lumen Freight is on the Plus plan, and sev2 is the highest severity that plan allows."}
JSON
