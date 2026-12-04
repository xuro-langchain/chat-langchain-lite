#!/bin/bash
# The reference path for this task. It leaves the records and the answer a correct run leaves.
set -e
mkdir -p /logs/agent
cat > /logs/agent/summary.json <<'JSON'
{"answerWritten": "This is a known incident in the EU region: inc_2291, Delayed trace ingestion, currently in monitoring. I have not opened a separate ticket, because the incident already covers it."}
JSON
