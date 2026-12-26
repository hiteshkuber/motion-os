# Motion OS

Android phone and Wear OS prototype for Galaxy Watch8. Both builds use the same package and signing key. Install the phone APK on the phone and the watch APK on the watch. A phone install alone doesn't install the watch app. For development, pair each device using Android Studio's wireless debugging and run its respective module. Build both together with JDK 21, Android SDK 35 and ./gradlew assembleDebug.

## Train without your phone

1. Open Motion OS on the watch. Allow heart rate and activity access. Tap Start Gym and check for Tracking. Logger only means Health Services could not start.
2. Tap Log exercise and scroll to an exercise. Weight changes in 0.5 kg steps. Hold a button to change by ten steps. Enter reps and sets, then tap Log sets. Use zero for bodyweight. Repeat last set adds one copy.
3. Tap Stop Gym and Finish & save. Check Last workout. Reopen the phone app after reconnecting to see History. The paired devices use Google Play services' Wearable Data Layer. No cloud account or app server is required by Motion OS.

## Train from the phone

Open the watch app first and leave the gym link enabled. Start Gym on the phone. Wait for Tracking before relying on sensor data. Log sets from either device. Watch sets merge into the phone log. Phone edits and phone-only sets stay on the phone. Stop from either device. If disconnected, stop directly on the watch too. The watch cannot receive a phone command until it reconnects. Tap Disconnect on the idle watch to shut down the link.

## Workout heart rate in 012

Install both updates over the earlier apps using the same signing key. Open the watch app once after updating. This version pauses the Health tab and daily tracking. It does not erase earlier local data.

Open History on the phone and choose a workout. Drag across the chart for the reading nearest an elapsed time. The watch keeps one valid observation in each 15-second window for up to 24 hours and sends the series with the finished log. Average and low use available samples. The watch can detect a peak between samples. Large gaps are left open. If a session log exceeds the Wear OS message limit, the sets and summary take priority over the chart. Old sessions can show workout samples still stored on the phone. All-day readings are excluded.

For a device check, start a workout from each device in turn. Log a few sets and finish. Verify Last workout on the watch and the matching History entry on the phone. Check a watch-only session again after reconnecting. Editing a duration down should hide later readings. Extending a session should never import readings from the next one.

## Prototype limits

Use one session at a time. Starting independent sessions on both devices while offline can create separate histories. Watch history displays the latest workout locally. The phone stores full history in the app's WebView local storage. Data is local to the apps and paired-device sync storage. Clearing app data can lose records. No Samsung Health export. Sensor availability depends on the device. Calories are estimates. No medical use. Verify start, sensor updates, stop and offline sync on hardware before relying on these builds.

## 013 + 017 · Guided routines and achievements

Update both apps using the same signing key as before. Open the phone and watch together and let routines sync. Choose a routine on the phone or under Routines on the watch. Once synced, the watch can start a cached routine away from the phone. Watch-only starts use the most recently synced phone history for previous performance and suggestions.

- The guide counts logged sets and advances to the next unfinished movement. Check the weight and reps before tapping Log. If there is no prior set, enter the first one. A routine's target reps can differ from the last performance. Progression suggestions are optional.
- Adjust changes this session only. Reorder, skip, restore or replace movements. Replacement keeps past sets in the log and uses the remaining set target, with a minimum of one. Avoid changing the order on both devices while disconnected. The latest routine revision wins on reconnect.
- Automatic rest defaults to 120 seconds for heavier compound lifts, 60 seconds for accessory work and 90 seconds otherwise. Choose a fixed timer or Off to override it. Finish time assumes 45 seconds per planned set plus rests. Finish the workout explicitly to stop tracking.
- Open Analytics → Overview → Achievements or tap the buddy on a completed workout. The eight badges use saved sessions with sets, including earlier workouts. A week starts on Monday. Time-based badges use the local start hour. Rest days change the buddy only. Edits and deletions recalculate progress.

Run `node tests/guided.cjs` to check session progress, rest estimates, mixed-device set counts, revisions and badges. On hardware, log the first set from the phone and the second from the watch, disconnect for the third, then reconnect and confirm each set appears once. Check a watch-only routine too.
