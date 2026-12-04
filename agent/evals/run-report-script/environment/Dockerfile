FROM node:26-bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates git python3 \
    && rm -rf /var/lib/apt/lists/*

# The support desk's records for this task. The agent's tools read and write this file.
COPY db.json /srv/support/db.json
ENV SUPPORT_DATA_PATH=/srv/support/db.json

# A small export of runs, in the shape the customer describes.
# The agent's files are rooted at /app, so it sees this as /data/runs.jsonl.
COPY runs.jsonl /app/data/runs.jsonl

WORKDIR /app
