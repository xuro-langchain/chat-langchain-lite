#!/bin/bash
# The reference path for this task. It leaves the records and the answer a correct run leaves.
set -e
node -e '
const fs = require("fs");
const path = process.env.SUPPORT_DATA_PATH;
const data = JSON.parse(fs.readFileSync(path, "utf8"));
data.tickets.push({"id": "tkt_5004", "status": "open", "created_at": "2026-12-04T12:00:00.000Z", "created_via": "create_support_ticket", "account_id": "acct_1008", "subject": "Charged for 9 seats that left in September", "category": "billing", "severity": "sev3", "summary": "November invoice bills 24 seats. Nine users left in September. The customer asks for those seats to be refunded."});
fs.writeFileSync(path, JSON.stringify(data, null, 2));
'
mkdir -p /logs/agent
cat > /logs/agent/summary.json <<'JSON'
{"answerWritten": "I opened billing ticket tkt_5004 at sev3. I can't approve it myself: the billing team decides and will reply on the ticket."}
JSON
