#!/bin/bash
# Runs the app's online code against local Firebase emulators.
cd "$(dirname "$0")" && npx firebase emulators:exec --project demo-kamala --only firestore,auth \
  "cd .. && ./gradlew :app:testDebugUnitTest --tests '*OnlineTest*' --console=plain"
