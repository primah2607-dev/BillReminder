# Understand

## The problem

A shopper discovered a defect after buying a dress. The bill was in a WhatsApp chat and had to be found and unlocked. By then, the return deadline had passed. Bills can also arrive by SMS or email or on paper. BillReminder gives the shopper one place to save a copy and see deadlines while there is still time to act.

## From bill to reminder

1. **Add a copy.** The shopper selects a screenshot, photo, or unlocked PDF they already have. The website processes it on the device.
2. **Review the bill.** Show the bill beside the shop, purchase date, amount, and return period the site could read. Mark missing, ambiguous, or unreadable details for the shopper to fill in or correct before saving.
3. **Resolve a missing return period.** Ask the shopper for the policy. If they previously confirmed a period for that shop, show it as a suggested answer and let them confirm or correct it for this purchase. A policy printed on the current bill takes precedence over a saved suggestion. Keep the shopper's confirmed shop policy on the device for next time. A policy can vary by purchase, so a correction to one bill should never silently change deadlines on earlier bills.
4. **Review deadlines and save.** Show the last return date and any warranty deadline supported by the reviewed information. If a date or term is missing, ask for it and leave the deadline unknown until the shopper supplies enough information. Keep the approved details and original file on the device.
5. **Add a reminder.** The shopper taps the calendar action for a known deadline. The event includes alerts 3 days and 1 day before. The calendar handles any confirmation and delivers the alerts it supports.
6. **Find the bill again.** Put bills with the nearest upcoming deadline first, let the shopper search by shop, and provide a backup download from the device.

The website has no login or server for bill data. Adding a calendar event and downloading a backup are user-initiated actions. Automatic WhatsApp reading, bill unlocking, and a native app are outside the first version.

## First-version decisions

| Topic | First-version behavior |
| --- | --- |
| Return dates | Use a confirmed exact deadline when available. Otherwise count days from purchase or actual delivery according to the policy, starting with the next day as day one. For calendar months from purchase, use the same day of the target month or its last day if shorter. Show the result for review. |
| Delivery | If a return window starts at delivery, save the bill while waiting. The shopper can mark it delivered and confirm the actual date, then edit it later. An estimated delivery date never starts the window. |
| Unknown dates | Let the shopper save a bill with an unknown deadline. Enable the calendar action once there is a known deadline. |
| Warranties | Let the shopper enter or correct a warranty duration or an explicit end date during review. Calculate a deadline only when the required information is present. |
| Shop matching | Suggest a saved policy only for the same reviewed shop name, ignoring case and extra spaces. Leave differently spelled names for the shopper to resolve. |
| Calendar | Use Android with Chrome and Google Calendar as the initial planning target. In Plan, verify that the calendar flow can preserve both alerts and document what happens when one alert time has already passed. |

Codex selected the initial defaults after the user asked to continue. After Build Milestone 1, the user added calendar-month returns, delivery-based periods, and editing saved bills. The [implementation plan](implementation-plan.md) covers these cases and the calendar compatibility check.
