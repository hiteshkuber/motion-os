# Motion OS

Android phone and Wear OS prototype for Galaxy Watch8. Both builds use the same package and signing key. Install the phone APK on the phone and the watch APK on the watch. A phone install alone doesn't install the watch app. For development, pair each device using Android Studio's wireless debugging and run its respective module. Build both together with JDK 21, Android SDK 35 and ./gradlew assembleDebug.

## Train without your phone

1. Open Motion OS on the watch. Allow heart rate and activity access. Tap Start Gym and check for Tracking. Logger only means Health Services could not start.
2. Tap Log exercise and scroll to an exercise. Weight changes in 0.5 kg steps. Hold a button to change by ten steps. Enter reps and sets, then tap Log sets. Use zero for bodyweight. Repeat last set adds one copy.
3. Tap Stop Gym and Finish & save. Check Last workout. Reopen the phone app after reconnecting to see History. The paired devices use Google Play services' Wearable Data Layer. No cloud account or app server is required by Motion OS.

## Train from the phone

Open the watch app first and leave the gym link enabled. Start Gym on the phone. Wait for Tracking before relying on sensor data. Log sets from either device. Watch sets merge into the phone log. Phone edits and phone-only sets stay on the phone. Stop from either device. If disconnected, stop directly on the watch too. The watch cannot receive a phone command until it reconnects. Tap Disconnect on the idle watch to shut down the link.

## Prototype limits

Use one session at a time. Starting independent sessions on both devices while offline can create separate histories. Watch history displays the latest workout locally. The phone stores full history in the app's WebView local storage. Data is local to the apps and paired-device sync storage. Clearing app data can lose records. No Samsung Health export. Heart rate is a live reading and peak, calories are estimates, and availability depends on the device. No medical use. Verify start, sensor updates, stop and offline sync on hardware before relying on these builds.
