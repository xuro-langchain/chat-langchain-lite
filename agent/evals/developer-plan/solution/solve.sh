#!/bin/bash
# The reference path for this task. It leaves the records and the answer a correct run leaves.
set -e
mkdir -p /logs/agent
cat > /logs/agent/summary.json <<'JSON'
{"answerWritten": "Tidewater Labs is on the Developer plan, which includes billing tickets only. For a bug like this, please post in the community forum at https://forum.langchain.com."}
JSON
