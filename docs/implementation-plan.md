# First-version implementation plan

This plan uses the [Understand decisions](understand.md). The first mobile browser target is Chrome on Android. Google Calendar is the first calendar app to evaluate.

## Acceptance criteria

| Feature | Done when |
| --- | --- |
| Add and review | Select one JPEG, PNG, or WebP screenshot or photo. Show a preview and editable shop, purchase date, amount, return policy, and warranty details. An unreadable image or OCR failure has a manual-entry path. Reject unsupported or corrupt files with a clear message. Persist a bill only after the user saves their review. |
| Read visible fields | For clear, English-text fictional bills, propose the shop, purchase date, amount, and printed return period when readable. Leave missing or ambiguous values blank for review. For example, an ambiguous numeric date requires confirmation of which day and month it means. Preserve currency when identified and keep an unknown currency unspecified. |
| Missing return period | Ask when the bill omits the policy. If there is a prior user-confirmed period for the same shop, show it for confirmation. Match shop names after trimming, collapsing spaces, and ignoring case. A policy visible on the current bill takes precedence. Changing the remembered policy leaves saved bills intact. |
| Edit a saved bill | Reopen the review form with the saved image and fields. Save corrections under the same bill ID. Canceling or a failed save preserves the previous record. Older bills with a period in days keep their purchase-based meaning. |
| Record delivery | For days from delivery, allow the user to save an order before arrival. Show **Waiting for delivery** until the user confirms the actual date through **Mark as delivered** or **Edit bill**. Offer local today as an editable starting value. Reject future delivery dates and dates before a known purchase date. |
| Calculate deadlines | Give a confirmed exact deadline priority. Otherwise count days from the selected starting date, with the following day as day one. For months from purchase, use the same calendar day in the target month or its last day if shorter. Apply the same month-end rule to warranty months and years. Recalculate after edits. Offer a calendar action only for known deadlines today or later. |
| Calendar | A single BillReminder button press hands off the selected return or warranty deadline. Standard calendar confirmation is allowed. Full acceptance requires a saved event on the chosen app with alerts 3 calendar days and 1 calendar day before the deadline. Show when a reminder time has already passed. Apply the compatibility gate below before describing the flow as supported. |
| Find bills | Sort by the nearest return or warranty deadline on or after today. Put bills with only expired or unknown dates after those bills, with newest saved first for ties and for bills without upcoming dates. Filter by a case-insensitive substring of the reviewed shop name and show an empty state for zero matches. |
| Save and back up | Reviewed records and their images survive a reload in the same browser profile. Download one ZIP containing a versioned JSON manifest, reviewed bills, remembered shop policies, and their images. Preserve the link between each record and image. A failed save or export explains the failure. |

## Return examples

- **One month from purchase.** A bill dated 15 March with a confirmed one-month policy is due 15 April. A 30-day policy is due 14 April. One month from 31 January 2027 ends on 28 February.
- **Seven days from delivery.** The invoice omits the policy. The shopper confirms seven days from delivery using the order page. The estimated arrival is 25 March, but the parcel arrives on 23 March. Until the shopper confirms delivery, the return deadline stays unknown. Confirming 23 March gives a 30 March deadline and alerts on 27 and 29 March. Correcting delivery to 22 March moves the deadline to 29 March.
- **Remembered policies.** Store the duration, unit, and starting point together. Ask the shopper to confirm the suggestion for each purchase. Exact deadlines and actual delivery dates belong only to that bill.

## Local architecture

- **Static site.** Build with TypeScript, HTML, CSS, and Vite for a small browser-only app. Serve the production files over HTTPS, with GitHub Pages as the initial hosting choice. Test against the repository subpath so bundled assets resolve there. [Vite deployment guide](https://vite.dev/guide/static-deploy.html)
- **Bill reading.** Use a lazily initialized Tesseract.js browser worker and serve its pinned worker, WebAssembly core, and English language data with the static site. Pass images directly to the worker and run field extraction in the browser. Device checks will measure OCR startup and confirm that manual entry remains available on failure. [Tesseract.js local installation](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md)
- **Storage.** Use IndexedDB for reviewed records, image blobs, and remembered shop policies. Save a record, its image, and any associated policy update in one transaction. Keep dates as calendar dates and store the reviewed inputs used to calculate each deadline. Handle storage failures and explain that clearing site data removes local records. [Indexed Database API](https://www.w3.org/TR/IndexedDB/)
- **Backup and privacy.** Build the ZIP in the browser from a consistent IndexedDB snapshot and trigger a download on request. Keep bill data out of network requests, logs, and calendar event titles. Calendar export contains only the deadline and a generic return or warranty title, and happens only when the user chooses it. The site has no analytics, account, or bill-processing service.

## Calendar compatibility

Plan verified the available paths against official documentation. Google documents ICS file import on a computer and manual event notification editing on Android. Chrome can launch eligible Android activities, but the documented calendar insert intent provides no inputs for two alerts. Google's API supports reminder overrides through authenticated calendar access. That integration is outside the no-login plan. [Google Calendar import](https://support.google.com/calendar/answer/37118?co=GENIE.Platform%3DAndroid&hl=en), [Google Calendar notifications](https://support.google.com/calendar/answer/37242?co=GENIE.Platform%3DAndroid&hl=en), [Chrome intents](https://developer.chrome.com/docs/android/intents), [Android calendar intents](https://developer.android.com/guide/components/intents-common#Calendar), [Calendar API event creation](https://developers.google.com/workspace/calendar/api/guides/create-events), [Calendar API reminders](https://developers.google.com/workspace/calendar/api/concepts/reminders)

**Build Milestone 3 gate.** Generate an all-day iCalendar event locally with two independent display alarms. Use the deadline as the start date and the following day as the exclusive end date. Test the event file with an independent parser to check the on-device deadline, the two alert offsets, and the absence of bill fields. For the first device test, use a fictional deadline at least seven days away. From Chrome on Android, use the proposed action, open the saved Google Calendar event, and check its date and both alert settings. Record the Android, Chrome, and Calendar versions, the number of steps after the initial tap, whether either alert was changed or dropped, and what happens if its scheduled time has passed. In Test, confirm delivery on a supported app using a scheduled fictional event. [iCalendar specification](https://datatracker.ietf.org/doc/html/rfc5545#section-3.6.6)

A device run is pending. If Google Calendar cannot preserve both alerts through a supported handoff, bring the test result to the user during Milestone 3. The choices are to verify another calendar target or approve a fallback with explicit manual setup. A locally downloaded event with both alarm definitions is an export, and only a verified handoff can satisfy the one-tap acceptance criterion.

## Build test matrix

Use generated or handwritten bills for made-up shops, such as Fern Kite Outfitters. All fixtures and screenshots use fictional data.

| Milestone | Automated checks | Manual check |
| --- | --- | --- |
| 1. Add and save | Validate formats and error states. Test review edits, cancellation, save and reload, image persistence, and failed transaction recovery. | Add a made-up JPEG and PNG in Chrome's mobile layout, and check photo preview, touch targets, and readable controls on Android. |
| 2. Read, edit, and record delivery | Exercise real OCR, uncertain fields, worker failure, printed policy precedence, shop matching, and policy isolation. Test editing older bills, canceling, retrying a failed save, and preserving the image and ID. Verify pending delivery, date confirmation, invalid dates, and reload. Assert that bill input never appears in network requests. | Read a clear and a blurry fictional photo on Android. Save an order awaiting delivery, reopen it, and confirm an earlier delivery date. |
| 3. Deadlines and calendar | Cover the return examples, exact date precedence, zero days, leap years, month ends, local midnight, and past deadlines. Verify that pending delivery suppresses return alerts and edits update the calculated date. Parse the event and assert both alarm offsets. | Run the calendar compatibility gate on Chrome and Google Calendar. Check the warning after editing a deadline already sent to the calendar. |
| 4. Order, search, and backup | Cover both deadline types, today, expired and unknown values, tie order, case-insensitive partial search, and empty results. Unpack the ZIP and check its schema, saved policies, and image bytes. | Download and open the archive on Android without a bill-data network request. |

Use Vitest for rules and file generation and Playwright for browser journeys, IndexedDB, and download checks. Run the full suite before Publish and add it to GitHub Actions in Automate.
