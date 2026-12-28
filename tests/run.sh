#!/bin/sh
# 전체 화면 테스트: sh tests/run.sh   (Playwright 필요. r3은 무거워서 따로 실행)
cd "$(dirname "$0")/.." || exit 1
run() { for f in "$@"; do node tests/$f.js . 2>&1 | grep -v PASS | sed "s/^/$f: /" & done; wait; } # 한꺼번에 너무 많이 돌리면 시간 초과가 나므로 나눠서 실행
run t t1 r2 r4 r5; run r6 r7 r8 r9 r10 r11; run r12 r13 r14 r15 r16; run r17 r18 r19; run r20 r21 r22 r23; run r24; run features
node tests/r3.js . | grep -v PASS | sed "s/^/r3: /"
# WTest.java(위젯 그림), PluginTest.java(위젯 연결), InstallTest.java(앱 업데이트·옛 안드로이드), NtfTest.java(휴대폰 알림)는 Robolectric 테스트 (app/src/test/java/com/berich/app/ 에 두고 실행)
