#!/bin/sh
# 전체 화면 테스트: sh tests/run.sh   (Playwright 필요. r3은 무거워서 따로 실행)
cd "$(dirname "$0")/.." || exit 1
for f in t t1 r2 r4 r5 r6 r7 r8 r9; do node tests/$f.js . 2>&1 | grep -v PASS | sed "s/^/$f: /" & done; wait
node tests/r3.js . | grep -v PASS | sed "s/^/r3: /"
# WTest.java는 위젯 그림용 Robolectric 테스트 (app/src/test/java/com/berich/app/ 에 두고 실행)
