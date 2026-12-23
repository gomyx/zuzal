#!/bin/sh
# runs the example and compares it with the stored report
cd "$(dirname "$0")/.." || exit 2
( node otpgen.mjs -f sample-uris.txt --time 1700000000; node otpgen.mjs -f sample-uris.txt --time 1700000000 --digits 8
) 2>&1 | diff - tests/expected.txt && echo ok
