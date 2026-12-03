# Next release check

The signed 1.0.30 APK and the live Apps Script deployment do not contain the changes in this working tree. Publish them together after the checks below. Keep the existing app installed while photos or edits are pending.

1. Run `npm test` and `npm run test:touch`. Build the Android app with JDK 21. On this computer, set `JAVA_HOME` to the installed Temurin 21 JDK for the Gradle command; the default `JAVA_HOME` points to a JRE without `javac`. Build outside the OneDrive directory if Gradle cannot replace files that OneDrive has open.
2. Build and sign a new Android release with the existing team signing certificate. Increase `versionCode` and `versionName`, archive the APK and its SHA-256 checksum, and verify the certificate matches 1.0.30. Do not replace the maintained latest APK yet.
3. On a physical phone with a test account, install the candidate **over** 1.0.30. Confirm the sign-in session and pending offline photos survive. Complete a correct-password sign-in and an upload on a slow or interrupted connection. No phone was connected during the local code review.
4. In the Google Sheet's Apps Script project, replace `WebApp.gs` with the reviewed local source, save, and deploy **New version**. Confirm a correct-password login succeeds in an acceptable time. Existing password hashes upgrade on login; sessions older than 30 days must sign in again.
5. Check task safety with two devices: queue an offline edit to a task, delete that task on the other device, then create a replacement in the same row. Reconnect the first device. The queued edit should show a conflict and must not change the replacement. Check bulk rescheduling the same way.
6. Publish the matching web source and signed APK, update the latest APK and checksum, and verify the download link. Refresh an installed PWA online to pick up `sw.js` version `bt-v57`. Capture current phone screenshots for the README.

Older native builds send task writes without the task ID now required by the server. Update team phones promptly when deploying the new Apps Script version. An older queued task write will need review in the app's sync error panel; it should not be discarded until its intended change is checked against the Sheet.
