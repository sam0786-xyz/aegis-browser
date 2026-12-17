#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
for run in 1 2 3 4 5; do
  for mode in Original Candidate; do
    /usr/bin/time -l src/out/Component_arm64/aegis_container_tests \
      --single-process-tests "--gtest_filter=AegisNameBenchmark.$mode" \
      >".local/measure-$mode-$run.log" 2>&1
    grep -E 'path=|maximum resident set size|PASSED' ".local/measure-$mode-$run.log"
  done
done
