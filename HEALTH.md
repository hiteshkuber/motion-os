> **Paused in 012.** Daily activity, sleep, and background heart rate are disabled. The following notes describe earlier builds. Open the new watch app once after upgrading to clear any old passive registration. Earlier data is left in place. See README.md for workout tracking.

# Motion OS health checks

Install the matching phone and watch builds from the same signing key. Keep app data when updating. The watch uses Wear OS Health Services. Samsung Health and Health Connect are optional and neither is read by this project.

## 007 · Activity

1. On the watch, open Motion OS → Health → Enable activity. Grant physical activity access. Check the status on the watch.
2. Walk for a few minutes and open Health on the phone. Delivery is batched. Wait for the watch and phone to reconnect. A missing reading should stay blank. A second sync should replace the same date without doubling steps.
3. Daily calories may include resting energy. Active minutes approximate movement and completed gym time, including rest. Walk intervals of 1–300 seconds with at least 10 steps and an average of at least 30 steps per minute qualify. Sparse samples can undercount activity.
4. Restart the watch and check for a fresh reading. On the watch, Turn off stops daily collection. Workout recording remains separate.

## 008 · Heart

1. Log a workout while wearing the watch. In Health → Heart, confirm that workout readings arrive. Sampled highs may miss a momentary peak.
2. For daily readings open watch Health → Heart rate. If available, allow sensor access all the time in Android settings. Return to the same menu and enable daily HR. Restricted permissions or missing hardware support can limit this to workout readings.
3. Only enter a known maximum for training zones. Check that daily readings alone do not populate the workout zones. Choose Workout only on the watch to stop daily pulse collection.

## 009 · Sleep

1. In watch Health → Sleep, check for automatic detection. The option depends on support for both asleep and passive states. If available, enable it and confirm a completed interval the following morning. Detection can be delayed or absent.
2. Test the offline timer with Start bedtime. Wait at least one minute, reopen the watch app and select Wake up. Check the wake date on the phone after reconnection. Time in bed is not counted toward sleep averages.
3. On the phone use Health → Sleep → Log sleep to enter bedtime, wake time and awake minutes. One entry per wake date overrides detected intervals for that date. Removing the entry restores available watch data.
4. Keep automatic date and time on both devices. Dates can differ during travel. Data is for personal tracking, not diagnosis.

The Health screen covers 30 dates. Older days are pruned on subsequent updates. Local data may be lost on uninstall. No app server is involved. Device-to-device delivery uses Google's Wearable Data Layer and can be delayed. For a local logic check run `node tests/health.cjs` from the repository root.
