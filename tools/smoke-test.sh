#!/bin/bash
# Runs the smoke test and reports its output as an annotation, which can be read
# without signing in to GitHub, unlike the log.
echo "Testing $1"
node "$(dirname "$0")/smoke-test.mjs" "$1" screenshots 2>&1 | tee smoke-test.log
result=${PIPESTATUS[0]}

text="$(tail -c 6000 smoke-test.log | sed 's/%/%25/g' | awk '{printf "%s%%0A", $0}')"
if [ "$result" = 0 ]; then level=notice; else level=error; fi
echo "::$level title=Smoke test ($(uname -s) $(uname -m))::$1%0A$text"
exit "$result"
