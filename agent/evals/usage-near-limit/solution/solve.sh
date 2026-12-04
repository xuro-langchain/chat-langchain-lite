#!/bin/bash
# The reference path for this task. It leaves the records and the answer a correct run leaves.
set -e
mkdir -p /logs/agent
cat > /logs/agent/summary.json <<'JSON'
{"answerWritten": "Brightside Tutoring has used 463,500 of its 500,000 traces this month, which is 92.7%. You are close to the limit. A workspace admin can raise it under Settings > Usage limits."}
JSON
