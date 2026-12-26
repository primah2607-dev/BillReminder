# BillReminder plan

The project started after the founder discovered a defect in a dress. By the time she found and unlocked the bill in WhatsApp, the return window had closed.

Bills arrive through WhatsApp, SMS, email, or paper. Finding a bill after its return window closes is too late. BillReminder gives users one place on their device to save a bill and act on its deadlines.

The first version is a mobile-friendly, local-only website. Users supply their own bill photos, screenshots, or PDFs. Automatic WhatsApp reading, bill unlocking, and a native mobile app are outside this version.

## Working cadence

Start with Understand when the user says "continue". Complete one stage at a time, or one milestone at a time in Build. At each checkpoint, run the relevant checks, make focused commits, and add a row to docs/evidence.md with the date, stage or milestone, model and effort, why chosen, what the user asked, result, what the user corrected, and a GitHub link to the work commit. Ask the user for missing evidence. Push the work and evidence, share verification steps, recommend a model and effort for the next checkpoint, and wait for "continue".

## 1. Understand

See [the user journey and first-version decisions](understand.md).

- [x] **Map the user journey.** Done when the problem and the flow from adding a bill to receiving a reminder are documented, including missing or unreadable bill details.
- [x] **Identify decisions that affect scope.** Done when the first-version defaults for dates, warranties, shop matching, and calendar targeting are recorded, including which calendar behavior Plan must verify.

## 2. Plan

See [the implementation plan](implementation-plan.md).

- [x] **Define acceptance criteria.** Done when the supported inputs, review flow, deadline calculations, reminders, list ordering, search, and backup each have a concrete expected outcome.
- [x] **Choose the local architecture.** Done when the plan identifies how bill reading, photos and records, and backup generation stay on the device, and how the site can be hosted without a backend or login.
- [x] **Plan calendar compatibility and tests.** Done when target browsers and calendar apps are identified, there is a way to verify both alerts in those apps, and each Build milestone has a test plan using fictional fixtures.

## 3. Design

See [the mobile design](design.md).

- [x] **Sketch the main screens.** Done when mobile layouts show adding a photo, reviewing extracted fields, entering a missing return period, and seeing saved bills.
- [x] **Design the states and actions.** Done when the designs cover unreadable images, missing dates, previously saved shop periods, upcoming and expired deadlines, calendar export, search, and backup download.
- [x] **Check usability.** Done when the layouts account for readable labels, keyboard access, and touch controls, with made-up shops and bills in all mockups.

## 4. Build

### Milestone 1. Add and save a bill

- [x] **Set up the site and tests.** Done when the mobile-friendly site and automated test command run locally.
- [x] **Add a photo or screenshot and a review form.** Done when users can select a bill image, preview it, and review or edit the bill fields before saving.
- [x] **Save locally.** Done when a reviewed bill and its image survive a reload on the same device, and tests cover saving and validation.

### Milestone 2. Read and edit bills, remember policies, and record delivery

- [x] **Extract visible fields on-device.** Done when tests with made-up bills verify extraction of the shop, purchase date, amount, and return period when shown, and the review flow handles unreadable or missing values.
- [x] **Ask for and remember missing return periods.** Done when the user can enter an exact deadline, days or calendar months from purchase, or days from delivery. Tests verify that a saved shop suggestion includes the unit and starting point, requires confirmation, and never copies a date from another bill.
- [x] **Edit saved bills.** Done when the user can reopen a bill, correct its details, and save changes to the same record. Tests cover older bills, cancellation, failed saves, and persistence after reload.
- [x] **Mark a bill as delivered.** Done when a delivery-based policy can be saved as **Waiting for delivery**. The user can confirm or correct the actual delivery date later. Tests verify that an estimated date never starts the return window.

### Milestone 3. Calculate deadlines and add reminders

- [x] **Calculate return and warranty deadlines.** Done when exact dates, purchase-based periods, and confirmed delivery dates produce the expected deadlines. Tests cover one calendar month, early delivery, and recalculation after edits. A pending delivery has no calculated return deadline or return alert.
- [x] **Implement the browser handoff.** Done when one tap requests sharing of the selected all-day event, an independent parser verifies the two alerts, and tests cover missed alerts, canceled and blocked sharing, and edits after sharing.
- [x] **Verify the one-tap calendar action.** Done when the action creates or hands off a calendar event for the selected deadline with alerts 3 days and 1 day before, automated tests verify the event data, and the supported calendar apps are checked for both alerts.

See [calendar compatibility and the verified Google Calendar handoff](implementation-plan.md#calendar-compatibility).

### Milestone 4. Add PDF bills

- [ ] **Select and preview a PDF.** Done when the bill picker accepts PDFs alongside images and the user can review each page on the device. Tests cover single-page and multi-page PDFs, corrupt files, and password-protected files. For locked files, offer an unlocked copy or a screenshot.
- [ ] **Read the bill locally.** Done when digital invoices supply text directly and scanned pages use on-device OCR. Tests cover both formats, conflicting fields across pages, and manual entry when reading fails.
- [ ] **Save and reopen the original PDF.** Done when the user can review, correct, and save the bill, then reopen and edit it after a reload. Tests verify that the original PDF bytes survive and existing image bills still work.

### Milestone 5. Organize, search, and back up bills

- [ ] **Order the bill list.** Done when bills ending soon appear first and tests cover bills with two deadlines, expired deadlines, and missing deadlines.
- [ ] **Add search.** Done when users can find saved bills by shop name and tests cover matches and empty results.
- [ ] **Add backup download.** Done when users can download their saved records, original images, and PDFs together from the device. Tests verify the contents and each record's link to its original file.

## 5. Test

Check actual notification delivery for the fictional January 2 event on December 30, 2026 and January 1, 2027 at 9 am local time. The saved event already has both alerts.

The Milestone 1 browser checks ran in Chrome with a mobile viewport. Repeat the photo picker, preview, touch target, and reload checks on Android when a device is available. Milestone 2 also needs Android verification of OCR on clear and blurry photos and the delivery confirmation flow.

- [ ] **Run the full suite.** Done when tests for every feature pass or any remaining failures are documented and resolved before publishing.
- [ ] **Check the complete mobile flow.** Done when a made-up bill can be added, reviewed, saved, found, and backed up in the supported mobile browsers, with deadline order and both calendar alerts verified.
- [ ] **Verify local-only data handling.** Done when checks confirm that bill files and fields stay on the device through reading, storage, and backup generation.

## 6. Review

- [ ] **Review the first version against the acceptance criteria.** Done when issues are recorded and release blockers are fixed and retested.
- [ ] **Update the README.** Done when it explains how to run and test the site, describes local storage and reminder behavior, and credits Claude for helping with the idea and planning and Codex for building the project.
- [ ] **Check release materials.** Done when fixtures and screenshots use made-up shops and bills, and the release changes contain no real bills, phone numbers, or secrets.

## 7. Publish

- [ ] **Publish the static site.** Done when the site is available at the agreed URL over HTTPS without a backend or login.
- [ ] **Verify the published build.** Done when a mobile smoke test with a made-up bill covers saving across reloads, deadlines, calendar handoff, search, and backup download. Record the live URL and verification steps.

## 8. Automate

- [ ] **Run tests on every GitHub push.** Done when a GitHub Actions workflow uses the project's test command and a pushed commit produces a verified run.
- [ ] **Add the release-check skill.** Done when a skill under .agents/skills documents reproducible release checks and those checks are exercised on the published site.
