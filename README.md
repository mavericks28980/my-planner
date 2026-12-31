# My Planner

A small offline planner for Android 8 and later: ready-made projects (events, weddings, vacations, moving, renovation, exams and more), tasks, milestones, costs, and one Status screen that says whether you are late or early and over or under budget.

## Install

1. On your phone, open the [download link](https://github.com/mavericks28980/my-planner/releases/latest/download/MyPlanner.apk).
2. Tap the downloaded file. Android asks you to allow installs from that app; allow it, then tap Install.
3. Play Protect may warn that it does not know the developer, because the app is not from the Play Store.

## Good to know

- Plans live only on the phone. Uninstalling the app erases them. Use Settings, Back up all projects.
- To move plans to another phone, open the backup file there with My Planner.
- "Late" and "early" compare the expected finish with your original dates, or with your end date if you fixed one. The original dates are saved when you record your first progress. Overdue tasks are taken to finish today, and tasks that wait for them move too.
- "Over" and "under budget" compare the likely total (money spent, plus what is still to pay) with your budget, or with the planned costs if there is no budget.
- A milestone that waits for other tasks is reached by itself when they are all done.
- The Gantt chart is under Share, as a timeline picture and in the full PDF.
- The progress report works for any date. Past dates use the daily history that the app keeps from version 1.2 on; future dates are a forecast from the current dates and planned costs.
- When you mark a task as done, tasks that wait for it follow the real finish date. You can correct that date in the task.
- The People screen (Status, More) shows who is busy, free or double-booked within one plan, and offers unassigned tasks that fit into free time.
- When a task runs late, open it and tap "Still working, finish today", or change its finish date. Tasks that wait for it move too.

## Changing the app

- `app/web` holds the screens and logic, `app/android` the Android wrapper.
- Logic tests: `node --test app/test/core.test.js`
- Build: run `app/android/build.sh` in Git Bash (uses the tools that come with Android Studio). Raise `CODE` in that file for each new version.
- Keep your own copies of `app/android/planner.keystore` and `app/android/keystore.pass` (they are not in this repository, and must stay private). Android only installs an update over the old app if it is signed with this same key.
