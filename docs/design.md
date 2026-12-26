# Mobile design

The wireframes show the first-version flow for Chrome on Android. All example bills and shops are fictional. The list and calendar examples use 22 March 2027 as today.

## Saved bills

```text
BillReminder
[ Add bill                         ]

Search bills
[ Search by shop                   ]

Fern Kite Outfitters
Purchased 15 Mar 2027 · ₹1,290.00
Return       29 Mar 2027 · In 7 days
Warranty     15 Mar 2028
[ View bill                        ]

Paper Comet Goods
Purchased 1 Mar 2027
Return       15 Mar 2027 · Expired
Warranty     No warranty
[ View bill                        ]

[ Download backup                  ]
```

The list opens on a single-column layout. Keep **Add bill** at the top and use the date and a text status on each deadline row. A bill with two dates appears once, sorted by its nearest current or future deadline. Bills with only past or unknown dates follow. Use **Due today**, **In 1 day**, **In 7 days**, **Expired**, and **Date unknown** where applicable. An absent warranty can be shown as **No warranty** only if the user selected that option.

On first use, show “No bills yet” and the Add bill action. When searching, match the reviewed shop name as the user types and preserve the deadline order. Show “No shops match your search” with **Clear search** when there are no matches. Keep the backup action independent of the search filter.

## Add a bill

```text
[ Back to bills ]
Add a bill

Choose a screenshot, photo or PDF
JPEG, PNG, WebP or PDF
[ Choose file                      ]
```

Use the phone's file picker and continue to Review as soon as a valid file is selected. For an unsupported or damaged file, keep the picker available and explain that the user can select another file. Canceling the picker returns to the same screen.

For PDFs, show the page number and controls to move between pages. Use **View PDF** and **Replace file** in place of the photo actions. For a locked PDF, show “Choose an unlocked PDF or a screenshot of the bill.”

## Review a bill

```text
[ Back to bills ]
Review bill

[ Bill photo preview               ]
[ View full photo ] [ Replace photo ]

Shop
[ Fern Kite Outfitters             ]
Purchase date
[ 15 Mar 2027                      ]
Amount                  Currency
[ 1290.00             ] [ INR      ]

Return policy
[ Days from purchase             v ]
[ 14                               ]
Last return date · 29 Mar 2027

Warranty
[ Duration from purchase         v ]
[ 1                   ] [ Year   v ]
Warranty ends · 15 Mar 2028

[ Save bill                        ]
```

Show the preview first on mobile and bring the full image into an accessible viewer for close inspection. During OCR, announce “Reading bill…” and provide **Enter details manually**. A late OCR response must preserve any fields the user has already entered or edited. On unreadable text or worker failure, show “Some details couldn’t be read. Enter them below.” Keep the photo and the review form available.

Keep OCR suggestions editable. Put field errors beside their input and focus the first field that requires correction when saving fails validation. For a purchase date with an ambiguous day and month, leave the field blank and show “Check the purchase date on your bill.” If a date remains unknown, use an explicit deadline if the user has one. Otherwise show “Return date unknown” or “Warranty date unknown” in the preview. If saving fails, keep the draft and image in view and make **Save bill** available to retry.

### When the return policy is missing

```text
Return policy
The return period wasn't on this bill.

[ Use 14 days from saved policy    ]
[ Enter a different period or date ]
[ I don't know yet                 ]
```

Show the saved-policy option only when a policy exists for the same reviewed shop. Require the user to select it. With no saved policy, offer a period, an exact last return date, or **I don't know yet**. A confirmed duration from the missing-policy flow can be remembered for that shop. An exact date applies to the current bill. If the user changes the shop, recheck the suggested policy and ask them to confirm a matching one. A policy visible on this bill takes precedence over a remembered one.

Warranty options are **No warranty**, **Duration from purchase**, **Exact end date**, and **Unknown**. Show the fields relevant to the selected option. Effective dates always reflect the current form values.

### Editing a bill and confirming delivery

Use **Edit bill** on the saved bill to reopen the review form. Offer **Days from purchase**, **Months from purchase**, **Days from delivery**, and **Exact last return date**. When a shop policy is suggested, show the whole rule, such as “7 days from delivery.”

For an order awaiting delivery, show the following in the list and details.

> **Paper Comet Goods**<br>
> Return · 7 days from delivery<br>
> Waiting for delivery<br>
> **Mark as delivered** · **Edit bill**

**Mark as delivered** opens an editable date field labeled **Actual delivery date**, initially set to today. Save only after confirmation. The user can correct the date later through **Edit bill**. Keep any independent warranty action available.

## Bill details and calendar

```text
[ Back to bills ]
Fern Kite Outfitters
15 Mar 2027 · ₹1,290.00

[ View bill photo                  ]

Return deadline
29 Mar 2027 · In 7 days
[ Add return to calendar           ]

Warranty deadline
15 Mar 2028
[ Add warranty to calendar         ]
```

Use a separate action for each known current or future deadline. State that the calendar receives the deadline and a generic title. For a reminder time already passed, show which alert time has passed before the user launches the action. On return from an external calendar, acknowledge the handoff only. If an edit changes a deadline already sent to the calendar, prompt the user to check the old event and update it. Show the saved state only when the calendar can confirm it.

The **Add to calendar** action in this sketch assumes the compatibility gate passes. If it fails, take the result and options to the user in Build Milestone 3. An approved export fallback uses **Download calendar event**, reports the file download, and guides the user to check both notifications after importing. See [the calendar compatibility gate](implementation-plan.md#calendar-compatibility).

## Backup

**Download backup** starts a ZIP export of all saved bills, original images and PDFs, and remembered shop policies. Give inline status while the archive is prepared, then show that the download started or explain how to retry. Use an inline “No saved bills to back up” message on an empty library. Near the action, say “Bills are stored in this browser. Download a backup before clearing site data.”

## Layout and interaction checks

- Use a single column down to 320 CSS pixels, with 16 pixels of side padding and wrapping for long shop names. On wider screens, place the photo beside the review form and keep the form at a comfortable reading width.
- Use a 16-pixel system sans-serif for body text and fields, 24 pixels for screen titles, and a 48-pixel minimum touch target. Primary actions use white on dark green. Use plain language and text for deadline states.
- Use visible labels, native form controls where possible, and a visible keyboard focus ring. Keep keyboard order aligned with the layout. When leaving a screen, move focus to the destination heading. A photo viewer returns focus to its opener when closed.
- Reserve inline space for validation. Announce OCR, save, export, and search result changes without shifting focus. Ensure that every action and status stays reachable at 200% zoom and with an on-screen keyboard.
- Start Build Milestone 1 with the image picker, preview, manual review, and local save. Add OCR, remembered policies, editing, and delivery confirmation in Milestone 2, deadlines and calendar in Milestone 3, PDF bills in Milestone 4, and list ordering, search, and backup in Milestone 5.
