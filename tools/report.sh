#!/bin/bash
# Runs a command and reports the end of its output as an annotation of the
# workflow. Unlike the log, it can be read without signing in to GitHub.
#
#   bash tools/report.sh <title> <command> [arguments]
title="$1"
shift
output="$(mktemp)"

"$@" 2>&1 | tee "$output"
result=${PIPESTATUS[0]}

if [ "$result" = 0 ]; then level=notice; else level=error; fi

text="$(sed 's/\x1b\[[0-9;?]*[a-zA-Z]//g; s/%/%25/g; s/\r//g' "$output" | tail -n 60 | cut -c1-300 | awk '{printf "%s%%0A", $0}')"
echo "::$level title=$title::$text"
exit "$result"
