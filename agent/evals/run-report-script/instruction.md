I exported our runs from LangSmith as JSON Lines and I need a per-model report from it. A sample of the export is at /data/runs.jsonl.

Please write a Python script named run_report.py that takes the path of an export as its only argument and prints one JSON object to stdout. Its keys are model names. Each value is an object with:

- "runs": the number of runs for that model
- "error_rate": the share of those runs that have an error, rounded to 4 decimal places
- "total_cost": the sum of total_cost, rounded to 6 decimal places
- "max_latency_s": the longest time from start_time to end_time in seconds, rounded to 3 decimal places

Count only runs whose run_type is "llm". A run has an error when its "error" field is present and not null. A missing or null total_cost counts as 0. The export can contain blank lines. Use only the Python standard library.

Run it on the sample before you answer, and tell me where you saved it.
