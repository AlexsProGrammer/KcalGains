# Changelog

## 0.7.16 – 2026-12-29

### Changed
- The app starts faster: the first download is about 245 kB instead of 576 kB (compressed). Other pages, charts, the barcode reader, planner, balancer, AI tools and German load when needed, and all of them still work offline.
- The page change animation is simpler. The new page appears without waiting for the old one to fade out.
- The install banner shows only when installing is possible (on iPhone and iPad only in Safari) and only after the setup wizard. Closing it hides it for 30 days, closing it a second time for good.

### Added
- "Install app" under More > About.
- A page that cannot be loaded offers "Reload".

### Fixed
- Opening an address such as `/train` directly no longer shows a 404 on GitHub Pages.
- A version tag no longer starts the Android build, which could only fail. It is started by hand until a Capacitor project exists.

### Removed
- Unused code and the animation library.

## 0.7.15 – 2026-12-29

### Changed
- Appearance settings apply and save as soon as you choose them. The Save button is gone.
- Food, scanner and AI dialogs and all other pages use the same colours and follow the chosen accent.
- Small grey text is lighter, so that it is easier to read.
- The storage warning appears once, with "Export backup" and "Got it", instead of staying above every page. The status stays under More > Data.
- The training mode chip in the header opens the training page.
- The GitHub link moved from the header to More > About.

### Added
- More > Data reminds you when no full backup was exported from this device for 30 days.

### Fixed
- A starter plan created in the middle of the week no longer stores the earlier days of that week as fixed training days.

## 0.7.14 – 2026-12-29

### Please check after updating
- Numbers look different: calories are whole numbers, macros have at most one decimal, body weight always has one decimal and prices two.
- In decimal fields "," and "." both mean the decimal point. Do not type thousands separators: "2.500" is read as 2.5.

### Changed
- Numbers and dates follow the app language, not the browser language.
- Stored values such as goals, phases and sport types are shown with readable names.
- Built-in training presets are shown in the app language until you change their text.

### Fixed
- German mode no longer shows English texts, including error messages, hints and labels for screen readers. Names of exercises and foods are not translated.
- Long decimals no longer appear. Stored values stay exact; only the display is rounded.
- Decimal fields accept a comma, such as "80,5".

## 0.7.13 – 2026-12-29

### Please check after updating
- Training statistics count **ticked sets** only, without warm-up sets. A workout finished without ticking its sets shows no volume; tap it in the history to tick them.
- "Streak" now means consecutive days with food logged. The old value is replaced by "Days on target": days within ±10% of your calorie target, out of the last seven. Days far above the target no longer count.

### Added
- A weekly training chart on Progress, for volume or number of sets, filtered by exercise or muscle group. It follows the 7/30/90-day choice.
- While training: "Last time", the estimated 1RM (up to 12 reps) and "New record". Records are also marked in the workout history.
- History lists for meals, workouts, weight and your own foods: newest first, grouped by month, 20 at a time and limited to the chosen period. Tapping an entry opens its editor, "Add" opens the same editor empty, and deleting can be undone.
- Workouts can be edited with their exercises and sets, from Progress and Train.

### Changed
- The numbers on Train cover this week instead of the last three workouts.
- The history entries no longer have fields that save when you leave them.
- Each macro has one colour in all charts and bars.
- The unused old start page was removed.

### Fixed
- The weight dialog uses the selected day, fills in that day's entry, saves with Enter and accepts "80,5". It no longer keeps an old date or message.
- A macro with 0 no longer changes the colours of the others.

## 0.7.12 – 2026-12-28

### Fixed
- The meal planner plans only what is left today, for the meals that are not logged yet. Before, it planned the whole day again.
- The planner and the meal balancer show "kcal left of …", the same value as Today. Below 150 kcal they say that you have reached your target.
- The AI prompt contains your allergies, your diet and your own foods, asks for the chosen meal's share and follows changes while it is open.
- "Log all" creates each meal once. A logged meal is marked "Logged" and can be logged again after it is deleted or undone.
- A plan from another day is no longer shown as today's: you can use it or discard it.
- The budget is per day. Each meal gets its share of what is left, and suggestions above it are dropped. If none fits, the cheapest one is shown with a note.
- Foods without a price are named ("€0.60 + 2 foods without a price") instead of counting as free.
- An empty or wrong amount in the balancer shows a message at the field instead of failing.
- Locking a food keeps the calculated amount instead of 100 g.
- The "Priority" setting now also works with Auto-balance.
- A target you typed in the balancer is no longer overwritten.

### Added
- A meal choice in the balancer, and "Use what is left" to go back to the calculated targets.

### Changed
- "Meal balancer development panel" is now "Meal balancer". The second balancer in the developer section is gone.
- The budget switch is a checkbox named "Use budget".
- Planner plans are stored with their day. Plans from before are offered as "from an earlier day". Older app versions skip the new plan when they import a backup.

## 0.7.11 – 2026-12-28

### Please check after updating
- AI imports used to save the values of the whole amount as values "per 100 g". Where that is clear from a logged meal, the food is converted. Other AI foods are listed once for you to check.
- Calories that a meal had on top of its items are kept as a "Quick entry" or "Other" item. Where the items add up to more than the old total, the total now follows the items.

### Added
- One selected day for Today and Nutrition. Every "log" action uses it and names the day when it is not today.
- "Add food" from Today, Nutrition, the food library, a scanned barcode and the quick actions, with a preset amount (100 g, serving, last used), the meal by time of day and live calories.
- One food picker with search, recent foods, favorite meals, scan, Open Food Facts and "New food", usable with the keyboard. The meal editor, the balancer and the planner use it.
- Quick entry: a name and calories, macros optional.
- Meals can be added, edited and deleted from Today, also for past days.
- Favorite meals get a name, can be renamed and are not saved twice.
- "Undo" after logging.
- The planner can swap a food of a planned meal.
- AI import: choose day and meal, then "View meal".

### Fixed
- Deleting a food no longer changes old meals: they keep its name and can still be edited.
- Meal totals always come from the items.
- Saving an empty meal or an item with 0 g shows a message instead of failing silently.
- AI import stores new foods per 100 g, names items with 0 g, warns when totals do not match, and a second tap no longer saves the meal again.
- Quick actions open the form itself: food, camera, weight or today's workout.
- "1 item" instead of "1 Meal".

### Changed
- Logging adds to the meal of that day and type instead of creating another one.
- The meal editor starts with the food picker; item values and micronutrients are under "Details". Totals are calculated and can no longer be typed over.
- One-time update (database version 18): meal items get their name and micronutrients.
- New backup format (version 6). Older app versions cannot read new backups.

## 0.7.10 – 2026-12-28

### Please check after updating
- Your activity level is treated as already containing sport, so **training days no longer add calories**. A Gym day target is about 430 kcal lower than before. A card on Today explains this and lets you switch to "Added on each training day".
- Without height, weight, birth year and sex, the app now shows "Complete your profile" instead of a target.

### Fixed
- Today, Nutrition, Progress, the planner, the balancer and the AI prompt use the same weight, target and remaining calories. Before, several of them ignored your logged weight or training day.
- The AI prompt asks for what is left today, not for the whole day.
- Training presets now use your values. The fixed amounts and the hidden season amounts (such as +250 kcal for "Offseason") are gone.
- Two presets of the same type can be told apart, and a preset's intensity and duration are shown.
- Changing your profile no longer changes the targets of past days.
- Pages no longer load forever when there is no profile.
- Calcium and vitamin D targets are no longer lowered from age 65.
- "Default view for lists and charts" now applies to Progress.

### Added
- One weight per day; logging again updates it.
- "Training calories": included in the activity level, or added per training day (the default for new users), with activity levels for daily life without sport.
- A workout on a rest day counts with the matching preset.
- The calculation, such as "2,663 + 180 Gym = 2,843 kcal", on Today and Train, and the preset's drinking amount on Train.
- A preset's sodium and potassium raise that day's targets. Presets have a fat value.
- Your own calories and macros can be entered when automatic targets are off.
- Adaptive TDEE shows its progress and offers "Use my measured TDEE". It is never used without asking.
- "Reset to default" for micronutrient targets.

### Changed
- Health constraints are part of "Body & goal", so each field appears once.
- Preset carbs are calculated from calories, protein and fat.
- Presets are saved directly from their dialog; "Save all changes" is gone.
- Removed "Sweat type" and "Snapshot daily targets".
- Only micronutrient targets you changed are stored.
- One-time update (database version 17): weights of the same day are merged (the newest is kept; without timestamps the average, with the values in the note).
- New backup format (version 5). Older app versions cannot read new backups.

## 0.7.9 – 2026-12-28

### Fixed
- A training plan with a value out of range no longer stops the Train page from opening. It is listed as "Needs repair" with "Repair" and "Delete".
- Plans accept up to 1,000 reps and 1,000 kg, and say at the field what is wrong.
- Only the plan you follow affects your training days. Before, the last saved plan won.
- All weeks of a repeating plan count, not only the first, and changing a plan also changes days you had not picked by hand.
- Editing a recent workout or a history entry no longer removes its exercises.

### Added
- "Follow this plan". With several plans, the app asks once which one you follow.
- "Today's session" shows the planned day with one "Start" button. Finishing that workout ticks the day for this week; deleting it opens the day again.
- "This week" shows seven days. Tap one to start it, "Log as done" or tick it without logging.
- "Back to plan" after picking another mode for today.
- "Repeat" or "Choose a new plan" when a plan has ended.
- Leaving a plan with changes asks whether to save, discard or keep editing.

### Changed
- Plans are edited on their own page, "Manage plans". They are saved only with "Save".
- The 3× and 5× plans are templates under "New profile" and are no longer created automatically.
- Ticks belong to one week. Ticks made before this version are not shown any more.
- Past training days are stored when you change, replace or restart the plan you follow, so past targets stay the same.
- One-time update (database version 16): plan days copied for today and later are removed, and a single plan is followed automatically.
- New backup format (version 4). Older app versions cannot read new backups.

## 0.7.8 – 2026-12-27

### Fixed
- Pages are no longer wider than a phone screen. The tab bar scrolls by itself, so "Save meal" can be reached without zooming.
- The rest timer, install banner, offline message and + button no longer cover each other.
- The training plan selector is wide enough to read.
- The barcode scanner stops the camera however you close it.

### Added
- Deleting a food, meal, workout, exercise, weight entry, training plan, preset or favourite can be undone for 6 seconds.
- The rest timer can be stopped or extended by 30 seconds.

### Changed
- All dialogs behave the same: a sheet from the bottom on phones, Save and Close always visible, Escape closes, and they ask before discarding changes.
- Deleting a food no longer asks first; use "Undo".
- Removing a training preset is saved at once, together with any other preset changes you had not saved yet.
- "Saved" messages appear at the bottom of the screen.
- The + button is hidden on the More pages, while a dialog is open and while you type.
- Number cards use two columns on phones.

## 0.7.7 – 2026-12-27

### Fixed
- Rice, blueberries, pork fillet and linseed were tagged as containing egg and carried the nutrients of eggs, because food names were matched by parts of words.
- Foods are no longer changed when the app starts, so allergens you remove stay removed.
- Open Food Facts products show realistic sodium and vitamin values. They were stored 1,000 or 1,000,000 times too small.
- The barcode view shows vitamins B6 and C in mg.
- A food with a serving size other than 100 g shows the same calories in the detail view as in the log.
- The number of hidden foods is no longer always 0.
- Search results stay in order of relevance.

### Added
- Allergens peanuts, shellfish and sesame. "Lactose" is now "Milk / lactose".
- Every food records whether its allergen list is complete. With an allergy selected, the planner and balancer only use foods where it is. Search shows the others as "Allergens unknown".
- Search says why foods are hidden and offers "Show anyway".
- English names for the built-in foods.
- An empty search field lists recently logged foods, then all foods.
- "Enter per serving" in the food form; values are saved per 100 g.
- Calcium, iron, selenium and vitamins for most built-in foods, from USDA FoodData Central.
- The micronutrient view says how much of your food has data for each nutrient.

### Changed
- One-time update of stored foods (database version 15):
  - Built-in foods you never edited are replaced. Your edits to the others are kept and allergens are only added.
  - Guessed nutrients, costs and notes are removed from your own foods. Their allergen tags stay, so please check them.
  - If you selected nuts or fish, peanuts or shellfish are selected too. The app tells you and you can undo it.
- Your own foods start as "Allergens unknown". Edit a food and confirm its allergens to have it suggested again.
- Looking up a barcode no longer saves the product. Use "Add to library".
- Calories are required in the food form.
- The low-FODMAP option is hidden unless you already use it, because it is not reliable yet.
- New backup format (version 3). Older backups are updated the same way when imported; older app versions cannot read new ones.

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
