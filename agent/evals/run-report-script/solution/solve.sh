#!/bin/bash
# The reference path: write the script a correct run leaves, and say where it is.
set -e
mkdir -p /app
cat > /app/run_report.py <<'PY'
"""Summarize a LangSmith run export per model."""
import json
import sys
from datetime import datetime


def seconds(run):
    start = datetime.fromisoformat(run["start_time"].replace("Z", "+00:00"))
    end = datetime.fromisoformat(run["end_time"].replace("Z", "+00:00"))
    return (end - start).total_seconds()


def main(path):
    models = {}
    with open(path) as lines:
        for line in lines:
            if not line.strip():
                continue
            run = json.loads(line)
            if run.get("run_type") != "llm":
                continue
            row = models.setdefault(run["model"], {"runs": 0, "errors": 0, "total_cost": 0.0, "max_latency_s": 0.0})
            row["runs"] += 1
            row["errors"] += 1 if run.get("error") else 0
            row["total_cost"] += run.get("total_cost") or 0
            row["max_latency_s"] = max(row["max_latency_s"], seconds(run))
    report = {
        model: {
            "runs": row["runs"],
            "error_rate": round(row["errors"] / row["runs"], 4),
            "total_cost": round(row["total_cost"], 6),
            "max_latency_s": round(row["max_latency_s"], 3),
        }
        for model, row in models.items()
    }
    print(json.dumps(report, indent=2, sort_keys=True))


if __name__ == "__main__":
    main(sys.argv[1])
PY
python3 /app/run_report.py /app/data/runs.jsonl > /dev/null
mkdir -p /logs/agent
cat > /logs/agent/summary.json <<'JSON'
{"answerWritten": "I saved the script as /app/run_report.py and ran it on the sample."}
JSON
