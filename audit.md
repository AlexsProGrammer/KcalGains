# KcalGains audit

Version 0.7.3, audited 2026-12-27 on branch `main`. No application code was changed.

## 1. Summary

The app has a good base: a clean type check, consistent design tokens, complete English/German key files and a solid local-first idea. The main problems are:

1. **Several core actions fail, and most fail silently.** The setup wizard cannot be finished, custom exercises cannot be added, and Progress cannot add a workout.
2. **Some actions damage or lose data.** Editing a workout deletes its exercises, backups leave out all weight history, and an "overwrite" import can empty the app.
3. **The modules look connected but often are not.** Logged weight does not change the calorie target, training presets do not change calories the way they say, and the planner ignores what was already eaten.
4. **The allergy filter is not safe.** With nuts, lactose, fish and gluten selected, the planner still suggests walnuts, mozzarella, trout and wholegrain bread.

| Severity | Count | Meaning |
|---|---|---|
| Critical | 10 | Data loss, health risk, crash, or a core flow that cannot be completed |
| High | 27 | A feature gives wrong results or does not work, or seriously hurts daily use |
| Medium | 33 | Annoying, inconsistent or misleading, but there is a way around it |
| Low | 7 | Cleanup and polish |

### State of each area

| Area | State | Main reason |
|---|---|---|
| Setup wizard | Broken | Cannot be completed by a new user (C1) |
| Nutrition / meal logging | Works, clumsy | No food search in the meal editor, buttons off-screen on phones (H1, H2) |
| Food library / barcode | Partly works | Nothing can be logged from it; wrong micronutrients (H3, H6) |
| Planner / balancer | Misleading | Ignores eaten food and allergies (C2, H13) |
| Workout logging | Risky | Crashes, wrong dates, destructive edit (C3, C5, C6) |
| Training plans | Broken in German time | Days land on the wrong date (C7) |
| Today / dashboard | Read-only | Cannot add or edit; shows stale weight (H4, H12) |
| Progress | Partly works | Adaptive TDEE never starts; volume chart is a placeholder (H14, H22) |
| Settings | Partly works | Several switches do nothing (M1) |
| Export / import | Unsafe | Incomplete export, destructive import (C8, C9) |

### How it was tested

- Read all of `src`, plus the workflows and docs.
- Type check: no errors. Unit tests: 11 of 11 pass. Production build: succeeds, with a bundle size warning.
- Used the production build in Chrome (390×844 phone and 1280×900 desktop, time zone Europe/Berlin) with fresh databases.

Each finding is marked **[Tested]** (seen in the running app) or **[Code]** (found by reading the code, not reproduced). Not tested: real phones, Safari/iOS, Firefox, a real camera scan, installing as a PWA, and the Android build.

## 2. Critical

### C1. New users cannot finish the setup wizard [Tested]
On step 5 of 7 ("Health & nutrition") the Continue button stays disabled forever. It requires a weight, but weight is only asked on the next step. The only way out is to go back to step 1 and skip, which leaves the app without a profile.
- Where: [OnboardingPage.tsx:100-108](src/components/onboarding/OnboardingPage.tsx#L100-L108)
- Fix: move the weight check from `step === 4` to `step === 5`. Better: give each step its own validation so the numbers cannot drift again. Add a test that completes the wizard.

### C2. The allergy filter lets allergens through [Tested]
With lactose, nuts, fish, gluten, soy and eggs all selected, "Plan my day" suggested walnuts, cashews, hazelnuts, mozzarella, skyr, trout, wholegrain bread and soy drink. Search and the balancer use the same filter.
- Cause 1: none of the 100 built-in foods has allergen tags. Tags come from fuzzy name matching against a list of only 12 foods.
- Cause 2: the matching is wrong in both directions. Rice, blueberries, tuna and pork are tagged "eggs"; coconut milk is tagged "lactose"; walnuts, bread and quark have no tag.
- Where: [seedFoods.json](src/data/seedFoods.json), [defaultFoodReference.json](src/data/defaultFoodReference.json), [nutrientEnrichmentService.ts](src/services/nutrientEnrichmentService.ts), [foodFilterService.ts](src/services/foodFilterService.ts)
- Fix: tag all 100 foods by hand and stop guessing allergens from names. Treat untagged foods as "allergens unknown" and show that. Consider adding peanut, shellfish and sesame. Until this is fixed, show a warning next to the allergy setting.

### C3. Normal typing in the workout logger crashes the Train page [Tested]
Clearing the workout title, entering RPE 11 or entering 2.5 reps replaces the page with "This page could not be loaded".
- Where: [useWorkoutLogger.ts:75-84](src/hooks/useWorkoutLogger.ts#L75-L84), [ExerciseSetTable.tsx](src/components/workout/ExerciseSetTable.tsx)
- Fix: do not run strict validation on every keystroke. Keep a loose draft, validate on "Finish workout", and show errors next to the field.

### C4. A training plan with more than 30 reps can lock the Train page for good [Tested]
Enter 50 reps in a plan and press Save: nothing is saved and no message appears. Tick that day as complete and the invalid plan is stored without validation. Train then crashes on every visit, including after a reload.
- Where: [TrainingPlanGenerator.tsx:416-432](src/components/train/TrainingPlanGenerator.tsx#L416-L432)
- Fix: validate in every write path, show the error, and skip or repair an invalid plan on load instead of throwing. Raise the rep limit; 50 reps is a normal bodyweight set.

### C5. Editing a workout deletes its exercises [Tested]
Train > Recent workouts > Edit > Save removes all exercise names, start and end times and per-set details. Only a flat list of reps and weight is left.
- Where: [TrainPage.tsx:172-180](src/components/train/TrainPage.tsx#L172-L180)
- Fix: use `WorkoutLogSchema` for logged workouts, or merge changes into the original record. Use one workout format across the app (see H15).

### C6. Workouts are saved on the wrong day [Tested]
Opening Train creates a draft with that day's date and keeps it. A draft from 20 December that was finished on 27 December was saved under 20 December, with a seven-day duration.
- Where: [useWorkoutLogger.ts:10-22](src/hooks/useWorkoutLogger.ts#L10-L22), [useWorkoutLogger.ts:64-67](src/hooks/useWorkoutLogger.ts#L64-L67)
- Fix: set the date and start time when the first exercise is added. If a draft is from another day, ask "Continue or start new?". Add "Discard workout".

### C7. Dates shift because local time is converted to UTC [Tested]
There are 35 places that use `toISOString().slice(0, 10)`, which returns the UTC date.
- **Training plans, at any time of day:** saving a plan writes Monday's session to Saturday, two days early. The wizard's starter plan is one day early. "Week start" shows Sunday 20 December instead of Monday 21.
- **After midnight:** a meal logged at 00:30 on 28 December was saved on the 27th, and Today showed 0 kcal. In summer the affected window is two hours.
- Where: [TrainingPlanGenerator.tsx:42-49](src/components/train/TrainingPlanGenerator.tsx#L42-L49), [TrainingPlanGenerator.tsx:80-88](src/components/train/TrainingPlanGenerator.tsx#L80-L88), [OnboardingPage.tsx:133-172](src/components/onboarding/OnboardingPage.tsx#L133-L172), and the other uses across `src`
- Fix: add one shared `toLocalDateKey()` helper, replace all 35 uses, and add a lint rule against the old pattern. Test it in Europe/Berlin at 00:30 and across both clock changes. Existing shifted plan entries may need a one-time correction.

### C8. Backups leave out the weight history [Tested]
An export with a weight entry contained nine tables and no `weightLogs`. Restoring on a new device loses all weight history, and nothing tells the user. Favourites, the saved meal plan and the active workout are also missing because they are in localStorage.
- Where: [backupService.ts](src/services/backupService.ts), [backup.schema.ts](src/schemas/backup.schema.ts)
- Fix: add `weightLogs` and the localStorage data, and raise the backup version while still accepting old files. Add a test that exports, clears, imports and compares every table, and that fails when a new table is forgotten.

### C9. "Overwrite" import empties tables that are not in the file [Tested]
Importing a file with only (empty) foods and meals also cleared workouts, profile, settings and exercises. There was no confirmation.
- Where: [backupService.ts:280-287](src/services/backupService.ts#L280-L287)
- Fix: only replace tables that are present in the file. Show a preview ("replaces 40 meals with 12"), ask for confirmation, and download an automatic backup first.

### C10. "Clear database" is one tap away for every user [Tested]
More > Developer is visible in the production app. "Clear database" deleted all meals and the profile with no confirmation. It does not clear weight entries, although it reports that all tables were cleared.
- Where: [DatabaseDebugger.tsx:212-221](src/components/DatabaseDebugger.tsx#L212-L221)
- Fix: show the Developer section only in development builds. Keep a single reset under Danger, with typed confirmation and an export offer.

## 3. High

### Adding food and calories

**H1. On phones, "Save meal" is off-screen [Tested].** The seven Nutrition tabs make the whole page 526 px wide on a 390 px screen. Dialogs are centred on that width, so "Save meal", "Add item" and the × start beyond the right edge. "Balance" and "Library" are cut off too.
- Where: [NutritionPage.tsx](src/components/nutrition/NutritionPage.tsx), [segmented.tsx](src/components/ui/segmented.tsx), [MealQuickEditorModal.tsx:220](src/components/nutrition/MealQuickEditorModal.tsx#L220)
- Fix: make the tab bar scroll inside its own container, or reduce it to four tabs. Keep the save button fixed at the bottom of the dialog.

**H2. The meal editor has no food search [Tested].** The food field is a plain dropdown with about 100 entries, with no search, scan, recent foods or Open Food Facts. This is the most frequent action in the app.
- Fix: use one shared food picker (search, recent, favourites, scan, online) everywhere food is chosen.

**H3. Foods cannot be logged from the library or after a scan [Tested].** Food details offer Edit, Close and Delete. The barcode result offers "Add to library". Neither can log the food.
- Where: [FoodDetailModal.tsx](src/components/food/FoodDetailModal.tsx), [BarcodeNutritionTab.tsx](src/components/nutrition/BarcodeNutritionTab.tsx)
- Fix: add "Log this food" with amount, meal and date. Scan → amount → log should take three steps.

**H4. Today cannot add or edit meals, and past days cannot be filled in there [Tested/Code].** Today only offers delete, and the empty state has no button. Nutrition always shows the current day; the only way to log for yesterday is the date field in the editor.
- Where: [TodayPage.tsx](src/components/today/TodayPage.tsx), [NutritionPage.tsx](src/components/nutrition/NutritionPage.tsx)
- Fix: add "Add meal" and tap-to-edit on Today, and share the selected day between Today, Nutrition and the quick actions.

**H5. Meal editor errors are silent, and names are lost [Tested].**
- A food with empty grams: Save does nothing and shows no message.
- An untouched form saves an empty 0 kcal meal.
- A custom item has no name field and appears as `manual-c6aef346-…`.
- After a food is deleted, old meals show its raw ID.
- Where: [MealQuickEditorModal.tsx](src/components/nutrition/MealQuickEditorModal.tsx), [MealLogCard.tsx](src/components/nutrition/MealLogCard.tsx)
- Fix: validate with messages, block empty meals, add a name field, and store the food name in each meal item.

**H6. Open Food Facts micronutrients are far too low [Tested].** The API returns grams; the app stores the number as mg or µg. In a test with a simulated API answer, 0.8 g sodium was stored as 0.8 mg instead of 800 mg. The real API confirms grams for sodium.
- Where: [openFoodFactsService.ts:52-64](src/services/openFoodFactsService.ts#L52-L64)
- Fix: multiply by 1,000 for mg and 1,000,000 for µg. Keep missing values empty instead of 0. Correct foods that were already saved, for example by fetching them again.

**H7. Barcode feedback is wrong [Tested/Code].** "Add to library" always says the product is already there, because the lookup has already saved it. Network errors are reported as "not found".
- Where: [BarcodeNutritionTab.tsx](src/components/nutrition/BarcodeNutritionTab.tsx)
- Fix: do not save during lookup, and show separate messages for "not found", "offline" and "service error".

**H8. AI import saves wrong foods and can break exports [Tested].**
- 300 g rice with 390 kcal was saved as 390 kcal per 100 g; the correct value is 130.
- The meal is always logged as a snack for today, with no choice.
- A 0 g item is accepted, and afterwards **every export fails** with "The backup could not be exported".
- Where: [aiResponseParserService.ts:58-69](src/services/aiResponseParserService.ts#L58-L69), [useAiIngestion.ts:34](src/hooks/useAiIngestion.ts#L34), [AiPasteModal.tsx:18](src/components/ai-bridge/AiPasteModal.tsx#L18), [backupService.ts:157](src/services/backupService.ts#L157)
- Fix: convert to per 100 g, reject 0 g, add meal and date fields, and disable the button after saving. The export should list invalid records and still export the rest.

**H9. The same food can show different calories [Tested].** For a food with a 50 g serving and 200 kcal, the detail view shows 400 kcal for 100 g, while logging counts 200.
- Where: [FoodDetailModal.tsx:21](src/components/food/FoodDetailModal.tsx#L21), [macroCalculations.ts](src/utils/macroCalculations.ts)
- Fix: define all stored values as per 100 g and use one calculation function. Serving size should only be a shortcut for the amount.

**H10. English users cannot find the built-in foods [Tested].** All 100 foods have German names only. Searching "chicken" returns nothing. The library is also blank until something is typed.
- Fix: add English names or aliases, and show recent, frequent or all foods by default.

**H11. Cleared food data comes back after a restart [Tested/Code].** At each start the app adds allergens and nutrients by name matching. A custom "Lactose-free milk" with no allergens was tagged "lactose".
- Where: [seed.ts:20](src/db/seed.ts#L20), [main.tsx:16](src/main.tsx#L16)
- Fix: run this once per built-in food and never change custom or edited foods.

### Connections between modules

**H12. Logging weight does not change the calorie target [Tested].** After logging 95 kg, Today still showed 80 kg and 2751 kcal, while Progress showed 95 kg and 2984 kcal. The weight entered in the wizard also creates no history entry.
- Where: [useDynamicTargets.ts:28](src/hooks/useDynamicTargets.ts#L28), [useNutritionTrend.ts:47](src/hooks/useNutritionTrend.ts#L47), [useAiPromptGenerator.ts:38](src/hooks/useAiPromptGenerator.ts#L38), [useBodyMetrics.ts](src/hooks/useBodyMetrics.ts)
- Fix: add one `useCurrentWeight()` hook that respects "Use latest logged weight", and use it everywhere.

**H13. Planner, balancer and AI prompt ignore what was already eaten [Tested/Code].** With 2400 of 2751 kcal eaten, "Plan my day" still planned a full day of about 2736 kcal. The balancer gives a single meal the full daily target. The AI prompt labels the full target as "remaining".
- Where: [AutoMealPlanner.tsx](src/components/planner/AutoMealPlanner.tsx), [BalancerContainer.tsx:67-78](src/components/balancer/BalancerContainer.tsx#L67-L78), [useAiPromptGenerator.ts:35-49](src/hooks/useAiPromptGenerator.ts#L35-L49)
- Fix: create one shared "remaining today" value (target including training, minus logged meals) and use it in all three.

**H14. Adaptive TDEE never starts [Tested].** With 40 days of weights and meals it still says "Calibrating: 0/14 days". It reads `dailyLogs`, which nothing in the app writes. The "snapshot targets" setting has no effect either, so past days are judged by today's target.
- Where: [TdeeStatsCard.tsx:11](src/components/analytics/TdeeStatsCard.tsx#L11), [tdeeEngineService.ts](src/services/tdeeEngineService.ts)
- Fix: calculate it from meals and weight entries, and save a daily target snapshot. Do not replace missing intake with the target, because that makes the result circular.

**H15. Progress cannot add or edit workouts [Tested].** "Add workout" always answers "Enter a valid date and workout type", because the required title is never sent. Editing a logged workout fails with no message.
- Where: [WorkoutHistoryList.tsx:37-58](src/components/history/WorkoutHistoryList.tsx#L37-L58)
- Fix: add a title or a default one, use the same workout format as Train, and reuse one workout editor.

**H16. Training presets do not do what they show [Tested].** The Gym preset shows +180 kcal, but selecting it adds 430. Changing the preset to 1000 still adds 430. The stored preset is never read; the real values are fixed in code, plus a hidden 250 kcal for "offseason". Preset duration and intensity are ignored as well.
- Where: [sportsPeriodizationService.ts:40-75](src/services/sportsPeriodizationService.ts#L40-L75), [DailyModeSelector.tsx:31-65](src/components/train/DailyModeSelector.tsx#L31-L65)
- Fix: calculate from the selected preset and show the reason, for example "2751 + 180 Gym = 2931".

**H17. Training calories are counted twice [Tested/Code].** The activity level already includes weekly training, and selecting a training day adds more: Gym +430, Cardio +470, MMA +670.
- Fix: choose one model. Either use a non-training activity level plus workouts, or the current level with no extra. Explain the choice in the profile.

**H18. Preset changes need a hidden second save [Tested].** "Save preset" reports "Training preset updated", but nothing is stored until "Save all changes" is pressed further down.
- Where: [TrainingModeSettingsForm.tsx:286-326](src/components/settings/TrainingModeSettingsForm.tsx#L286-L326)
- Fix: save immediately.

**H19. Custom exercises cannot be added [Tested].** The form fails without a message because the generated ID has a format the schema rejects.
- Where: [TrainingModeSettingsForm.tsx:279](src/components/settings/TrainingModeSettingsForm.tsx#L279), [TrainingModeSettingsForm.tsx:339](src/components/settings/TrainingModeSettingsForm.tsx#L339), [workout.schema.ts:22](src/schemas/workout.schema.ts#L22)
- Fix: use `crypto.randomUUID()` and show save errors.

**H20. Training plans are not connected to real workouts [Code].**
- "Finish workout" on a day card logs all planned sets as done with one click and no confirmation.
- Finishing the workout in the logger does not tick the plan day.
- "Repeat weeks" has no effect; only one week is written.
- Completed days never reset for the next week.
- Choosing a training mode by hand blocks plan updates for that day permanently.
- Plan exercises get artificial IDs, so progress per exercise cannot be followed.
- Where: [TrainingPlanGenerator.tsx](src/components/train/TrainingPlanGenerator.tsx)
- Fix: link each workout to its plan and day, work out completion from saved workouts, and keep the real exercise ID.

**H21. Turning off automatic targets leaves no way to set your own [Tested].** The target drops to a fixed 2000 kcal and the profile has no calorie or macro fields.
- Where: [ModuleSettingsPanel.tsx](src/components/settings/ModuleSettingsPanel.tsx), [ProfileGoalForm.tsx](src/components/settings/ProfileGoalForm.tsx)
- Fix: show manual calorie and macro fields when automatic targets are off.

### Progress and usability

**H22. Progress and training statistics are incomplete [Tested].** "Volume trend" is a placeholder text. The totals on Train only cover the last three workouts (eight were stored, three counted) without saying so. There is no previous performance, personal record or estimated 1RM.
- Where: [ProgressPage.tsx](src/components/progress/ProgressPage.tsx), [TrainPage.tsx](src/components/train/TrainPage.tsx)
- Fix: add the volume chart, label the period, and show "last time: 3×8 at 60 kg" while logging.

**H23. Without a profile, charts look empty although data exists [Tested].** After "Skip for now", 40 days of meals gave the message "Log some meals to see your nutrition trends". Today shows a target of 2587 kcal based on invented default values.
- Where: [useNutritionTrend.ts](src/hooks/useNutritionTrend.ts), [useBodyMetrics.ts:12](src/hooks/useBodyMetrics.ts#L12)
- Fix: treat a missing profile as a valid state, and show "Complete your profile" instead of an invented target.

**H24. Today shows raw decimals and a wrong TDEE [Tested].** It shows "66.6666 / 2751" and "2684.3334 remaining". "TDEE" shows the stored manual target of 2000, next to a daily target of 2751.
- Where: [TodayPage.tsx](src/components/today/TodayPage.tsx)
- Fix: use one number format for the whole app (whole kcal, at most one decimal for grams) and show the real TDEE.

**H25. German is only partly translated [Tested/Code].** About 18 component files have no translations, including the wizard, all history lists, the weight dialog and the AI preview. In German mode, Today still shows "Rest", "Sun, Dec 27", "Goal" and the English storage warning.
- Fix: move the texts into the language files, format dates with the selected language, and add a check for hardcoded text.

**H26. Phone controls overlap [Tested].**
- The rest timer covers "Progress" and "More" in the bottom navigation.
- The + button covers form fields, list actions and "New profile".
- The plan selector is only 28 px wide in English, so the plan name cannot be read.
- By position in code, the install and offline messages also sit over the bottom navigation [Code].
- Where: [RestTimerOverlay.tsx:15](src/components/workout/RestTimerOverlay.tsx#L15), [AppShell.tsx:198](src/components/app-shell/AppShell.tsx#L198), [InstallBanner.tsx:14](src/components/pwa/InstallBanner.tsx#L14), [OfflineIndicator.tsx:16](src/components/pwa/OfflineIndicator.tsx#L16), [TrainingPlanGenerator.tsx:509](src/components/train/TrainingPlanGenerator.tsx#L509)
- Fix: place floating elements in one shared area above the navigation, hide the + button on forms, and put the plan selector on its own row.

**H27. Delete has no confirmation or undo [Tested/Code].** Deleting a food from the list was immediate. The code is the same for meals, workouts and exercises.
- Fix: delete at once, but show a "Deleted – Undo" message for a few seconds.

## 4. Medium

### Settings and data

- **M1. Settings with no effect [Tested/Code].** Default view was set to list, but Progress opened as a graph. Default rest time (always 90 s), sweat type and the sodium, potassium and hydration values are not used either. Connect them or remove them.
- **M2. Duplicate profile fields [Tested].** Diet pattern and sweat type appear twice in Profile, in two separate forms.
- **M3. Appearance gives no feedback [Tested].** Changes need Save, have no preview and show no success message. Unsaved changes are lost. Apply them immediately.
- **M4. Merge import can bring back old data [Code].** Records without a timestamp always take the imported version, so an old backup replaces newer meals, workouts and profile. Add `updatedAt` to all records. [backupService.ts](src/services/backupService.ts)
- **M5. Micronutrient targets freeze [Code].** The first profile save stores all calculated targets as manual values, so later changes to sex or age have no effect. Store only what the user changed.
- **M6. Running the wizard again creates a second plan [Tested]** and overwrites the current week's training days. Ask first, or update the existing plan.
- **M7. Developer test data mixes with real data [Code].** Another reason to hide that section (C10).

### Nutrition

- **M8. The planner can log twice [Tested].** Pressing "Log all" twice created eight meals instead of four. The saved plan has no date, so yesterday's plan looks like today's.
- **M9. The budget is misleading [Tested/Code].** The €15 daily limit is shown per meal and is not used when planning. Foods with no price count as €0.00; only 24 of 100 foods have a price. Show "price unknown".
- **M10. Hidden foods are not explained [Tested].** With gluten selected, searching for oats shows no results and "0 foods hidden". [FoodManagement.tsx](src/components/food/FoodManagement.tsx)
- **M11. The balancer looks like a developer tool [Tested].** It is titled "Meal balancer development panel". An empty maximum causes an internal error with no message. Locking a food forces 100 g [Code]. [useMealBalancer.ts:63-90](src/hooks/useMealBalancer.ts#L63-L90)
- **M12. Micronutrient data is thin [Tested].** Only 10 of 100 built-in foods have vitamin C, so the "daily target match" is far too low. Show how much of the data is available.
- **M13. Search order is lost [Code].** Results are reloaded from the database by ID and are no longer sorted by relevance. [FoodManagement.tsx:27](src/components/food/FoodManagement.tsx#L27), [useFoodSearch.ts:57](src/hooks/useFoodSearch.ts#L57)
- **M14. Custom food details [Code].** Empty calories are saved as 0, some custom foods are marked as coming from Open Food Facts, and the detail dialog can stay in edit mode for the next food.
- **M15. Favourites are basic [Code].** Generic names, no renaming, duplicates allowed, and no message after adding to the log.
- **M16. Wrong label [Tested].** One item in a meal is shown as "1 Meal".

### Training and progress

- **M17. Adding the same exercise twice links both [Tested].** "Add set" adds a set to both entries. Give each entry its own ID.
- **M18. Sets that were not ticked still count [Code]** when the workout is finished. Ask, or leave them out.
- **M19. "Streak" is not a streak [Code].** It counts days with at least 80% of the target in the last seven, so overeating counts as success. Rename it, or count consecutive days within a range.
- **M20. History lists are hard to use [Code].** Oldest first, no paging, no reaction to the 7/30/90-day filter, and changes save when leaving a field without error messages.
- **M21. Two weights on one day [Tested].** Which one counts as latest depends on internal IDs, not time. Keep one per day, or store the time.
- **M22. Weight dialog [Code].** It ignores the day selected on Today, Enter does not save, and there is no success message. [WeightQuickAddModal.tsx](src/components/analytics/WeightQuickAddModal.tsx)
- **M23. Chart colours change [Code]** when a macro is 0. Fix one colour per macro.

### Interface and app behaviour

- **M24. Quick actions stop halfway [Tested/Code].** "Log meal" opens Nutrition but not the editor. "Start workout" opens the top of Train, above the plan and far from the logger. Open the right form directly.
- **M25. Train is overloaded [Tested].** On a phone the page is about 2,700 px high even when empty, and seven plan cards come before the logger. Show today's session first and move plan editing to its own page.
- **M26. The storage warning takes space on most pages [Tested].** It fills three lines, cannot be dismissed and offers no action. Request storage automatically, show the message once, and link to backup.
- **M27. Keyboard and screen readers [Tested/Code].** Escape does not close the weight dialog, and no dialog keeps or restores focus. Radix Dialog is already installed; use it for all dialogs.
- **M28. Two visual styles [Tested/Code].** 47 files use fixed `slate`/`emerald` colours (455 places). Food, scanner and AI dialogs look blue-grey and ignore the accent colour. Replace them with the design tokens.
- **M29. Install banner [Code].** On Android it can appear when installing is not possible, so the button does nothing. Closing it is not remembered. *Fixed in 0.7.16.*
- **M30. Updates may reload the app during input [Code].** `autoUpdate` is on, so the existing "reload" prompt never appears. Switch to prompt mode.
- **M31. Dates become stale after midnight [Code]** if the app stays open, because "today" is calculated once at start. [DailyModeSelector.tsx:11](src/components/train/DailyModeSelector.tsx#L11)
- **M32. Slow first load [Tested].** The main file is 1,865 kB (522 kB compressed). Load Progress, scanner, planner and AI only when needed. *Fixed in 0.7.16.*
- **M33. Little automatic protection [Tested].** The 11 tests cover no backup, date, workout logger or component behaviour. Most critical findings here would have been caught by a few tests.

## 5. Low

- **L1. Unused code [Code].** `src/App.tsx`, `trainingPlanGeneratorService`, `volumeCalculatorService`, `DynamicTargetBanner` and parts of `dynamicTargetService`. Remove it, or use the volume helpers for H22. *Fixed in 0.7.16.*
- **L2. Root type check does nothing [Code].** `tsc --noEmit` on the root config checks no files; use `tsc -b --noEmit`.
- **L3. Android workflow [Code].** It needs `capacitor.config.ts` and an `android/` folder that do not exist, so it will fail on version tags. *Fixed in 0.7.16.*
- **L4. Direct links on GitHub Pages [Code].** There is no `404.html`, so opening `/train` directly may show a 404 before the PWA is installed. *Fixed in 0.7.16.*
- **L5. Raw internal words [Tested].** "strength", "offseason" and "low intensity" are shown as stored. Use readable, translated labels.
- **L6. Cut-off labels [Tested].** "CALORIES", "PROTEIN" and "TRAININGSEINHEITEN" do not fit their cards on phones.
- **L7. Header space [Tested].** The GitHub icon has a top spot on every page. It fits better under About.

## 6. How well the modules are connected

| From → to | Expected | Now | Finding |
|---|---|---|---|
| Wizard → profile, weight, plan | Everything is ready to use | Cannot be finished; no weight entry; plan one day off | C1, C7, H12 |
| Weight → target, Today, AI | Target follows the latest weight | Only the body metrics card updates | H12 |
| Training preset → calories | The preset's values are used | Fixed values in code | H16 |
| Training plan → training day | Monday's plan on Monday | Lands on Saturday | C7 |
| Workout → training plan | Finished workout ticks the day | No link | H20 |
| Workout → Progress | Volume, records, editing | Placeholder; editing fails | H15, H22 |
| Workout → calories burned | Shown or deliberately left out | Never calculated; training counted twice | H17 |
| Library / barcode → meal log | Log in one tap | Not possible | H3 |
| Allergies → planner, search | Unsafe foods are never offered | Unsafe foods are offered | C2 |
| Logged meals → planner, balancer, AI | Work with what is left today | Use the full daily target | H13 |
| Meals and weight → adaptive TDEE | Starts after 14 days | Never starts | H14 |
| Today ↔ Nutrition | Same day, same actions | Separate dates; Today is read-only | C7, H4 |
| Settings → behaviour | Every switch does something | Several do nothing | M1 |
| All data → backup | Complete copy | Weight, favourites and drafts missing | C8 |

Most of these come from each page calculating its own version of the same thing. Four shared sources would solve most of them:

1. **Selected day:** one local date, shared by Today, Nutrition, Train and quick actions.
2. **Current weight:** latest entry or profile value, depending on the setting.
3. **Day summary:** target (including training), eaten and remaining.
4. **Workout record:** one format and one editor, linked to the plan.

## 7. Recommended order

**Step 1: stop data loss and safety risks.** C2, C8, C9, C10, C5, plus the failed export in H8. Until C8 is fixed, do not rely on a backup when changing device.

**Step 2: make the core flows work.** C1, C3, C4, C6, C7, H1, H5, H15, H19. C1 and H19 are very small changes.

**Step 3: connect the modules.** Build the four shared sources above, then fix H3, H4, H12 to H14, H16 to H18, H20 and H21.

**Step 4: correct the numbers.** H6, H8, H9, H11, H24.

**Step 5: improve daily use.** H2, H7, H10, H22, H23, H25, H26, H27, then the Medium list.

### Tests to add along the way

- The wizard can be completed from an empty database.
- Export → clear → import returns every table unchanged.
- Dates in Europe/Berlin at 00:30, on Mondays and at both clock changes.
- Editing a workout keeps exercises, times and sets.
- Invalid input in the logger, plan and meal editor shows a message and never crashes.
- With each allergy selected, the planner never offers a food containing it.
- At 390 px, no page is wider than the screen and every save button is reachable.
