# Changelog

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
