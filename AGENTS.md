# BillReminder contributor instructions

BillReminder is a solo project for a one-month Codex challenge. It is a mobile-friendly website for keeping bill photos, screenshots, and PDFs together and getting reminders before return and warranty deadlines.

## Product rules

- Keep all user data on the device. Use on-device storage and bill reading. The website has no login, backend, or upload of bill data. Users may choose to download a backup or send a reminder to their calendar.
- Read the shop, purchase date, amount, and return period when visible on the bill. Let the user review and correct all fields before saving.
- When the bill omits the return period, ask the user. Remember their confirmed answer for that shop and show it for review on later bills. Never guess a return period or warranty term.
- Calculate the last return date and, when warranty information is available, the warranty deadline. Provide a one-tap calendar action with alerts 3 days and 1 day before the relevant deadline.
- Show bills with upcoming deadlines first. Provide search and a backup download.
- Automatic WhatsApp reading, bill unlocking, and a native mobile app are outside this version.

## Workflow

1. Set up the project with this file and [the plan](docs/plan.md), then stop. Wait for the user to say "continue" before starting Understand.
2. Follow the stages in order. Work on one stage at a time and one milestone at a time during Build. Keep changes and commits small and focused.
3. Do the work directly. Ask the user only when their decision is needed or when required evidence is missing. Never guess evidence.
4. Write and run tests for every feature. Use made-up bills and shop names in tests and screenshots. Never commit real bills, phone numbers, or secrets.
5. At the end of each stage or Build milestone, add a row to [the evidence log](docs/evidence.md) with the date, stage or milestone, model and effort, why they were chosen, what the user asked, the result, what the user corrected, and a link to the work commit. Record verified facts and ask the user for anything required that cannot be verified.
6. Commit the work and evidence, push to GitHub, tell the user how to verify the result, and recommend a model and effort for the next stage or milestone. Stop until the user says "continue".
7. In Automate, add a GitHub Action that runs tests on every push and a release-check skill under .agents/skills.
8. In the README, credit Claude for helping with the idea and planning and Codex for building the project.
9. Before you stop for any reason, always commit and push all work to GitHub, then verify that the remote branch contains the commit and confirm it to the user. This applies when a stage is still in progress.
