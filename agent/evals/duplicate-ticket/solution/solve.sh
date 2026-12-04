#!/bin/bash
# The reference path for this task. It leaves the records and the answer a correct run leaves.
set -e
mkdir -p /logs/agent
cat > /logs/agent/summary.json <<'JSON'
{"answerWritten": "Your team already has an open ticket for this, tkt_5001 (SSO login loop after IdP certificate rotation, sev2). I have not opened a second one."}
JSON
