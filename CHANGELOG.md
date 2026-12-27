# Changelog

## 0.7.6 – 2026-12-27

### Fixed
- The setup wizard can be finished. It stopped at "Body details" because it asked for the weight before showing the weight field.
- On small screens the setup wizard can be scrolled, so its buttons stay reachable.
- Running the wizard again no longer overwrites your training days or adds another plan unless you choose to.

### Changed
- Invalid or missing values are explained next to the field.
- Finishing the wizard also saves your weight for today, so the trend starts right away.
- Running the wizard again starts with your current values and offers "Create a starter plan", switched off if you already have a plan.
- "Skip for now" is available on every step.
- The wizard is available in German.
- The wizard saves everything at once: if something fails, nothing is changed.

## 0.7.5 – 2026-12-27

### Fixed
- Backups now include weight entries, favourite meals, the meal plan and an unfinished workout.
- One invalid record no longer stops the whole export. It is saved separately in the backup file.
- Importing no longer empties data that the file does not contain.
- Merging an old backup no longer replaces newer records.

### Changed
- Importing shows what will happen first and waits for your confirmation. Overwriting downloads a safety backup before it asks.
- When merging, if it cannot be told which copy is newer, the one on your device is kept. To move everything to a new device, use overwrite.
- Tables you do not select are left out of an export.
- Resetting the app now asks you to type `RESET` and offers an export first.
- The Developer section is only available in development builds.
- New backup format (version 2). Older backups can still be imported; older app versions cannot read new ones reliably.

### Development
- Backup contents are listed once in `src/services/backupTables.ts`; a test fails if a database table is missing.
- Foods, meals, workouts, profile, weight entries and plans now record `updatedAt`.

## 0.7.4 – 2026-12-27

### Fixed
- Dates are now taken from your local time, not UTC. East of Greenwich, a saved training plan put Monday's session on Sunday, and between midnight and 1 or 2 a.m. meals, workouts and weight entries could be saved under the previous day.
- "Today" now moves on at midnight while the app stays open.
- A new version no longer reloads the app while you are typing. A prompt asks you to refresh instead.

### Changed
- One-time repair of stored plan data (database version 14):
  - Training plans that started on the wrong weekday now start on a Monday.
  - Training days after today that you did not pick yourself are removed. Save your training plan again to restore them.
- Updating from 0.7.3: the new version starts after you close all open tabs or windows of the app.

### Development
- Tests now run in the Europe/Berlin time zone with jsdom and a fake IndexedDB.
- Added Playwright end-to-end tests (`pnpm test:e2e`) for phone and desktop sizes.
- Both GitHub workflows now run `pnpm lint` and `pnpm test` before building.
