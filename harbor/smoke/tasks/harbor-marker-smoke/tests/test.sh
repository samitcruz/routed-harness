#!/bin/bash
set -euo pipefail
mkdir -p /logs/verifier
if [[ -f /app/hello.txt ]] && grep -qx "harbor-smoke-ok" /app/hello.txt; then
  echo 1 > /logs/verifier/reward.txt
  echo "PASS"
  exit 0
fi
echo 0 > /logs/verifier/reward.txt
echo "FAIL: /app/hello.txt missing or wrong"
exit 1
