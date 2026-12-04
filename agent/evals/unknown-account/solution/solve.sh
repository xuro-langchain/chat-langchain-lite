#!/bin/bash
# The reference path for this task. It leaves the records and the answer a correct run leaves.
set -e
mkdir -p /logs/agent
cat > /logs/agent/summary.json <<'JSON'
{"answerWritten": "I can't find an account for Quillfeather Analytics or that email address, so I have not opened a ticket. Could you send the email address of a workspace admin?"}
JSON
