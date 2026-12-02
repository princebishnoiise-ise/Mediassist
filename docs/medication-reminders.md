# Medication and health reminders

The reminders page stores medication schedules and dose history in the application's database. Patients enter medication instructions from their prescription; the feature does not prescribe or alter them.

## Reminder channels

- **In-app and browser:** in-app schedules and dose tracking are available after signing in. Browser notifications require permission and the reminders page to remain open.
- **Email:** configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL`. Email reminders are available only when the account email is verified and the patient opts in.
- **SMS:** configure `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID`, and either `TWILIO_FROM_NUMBER` or `TWILIO_MESSAGING_SERVICE_SID`. Patients must verify their phone number and opt in. SMS provider fees, trial restrictions, and local messaging rules may apply; do not assume production SMS is free.

Email and SMS messages intentionally contain no medication names or dosage details. Keep provider credentials in the hosting platform's secret environment configuration, never in client code or committed files.

## Scheduled delivery

Set a high-entropy `CRON_SECRET` in the hosting environment, then configure a trusted scheduler to send an HTTPS `POST` request to `/api/cron/reminders` at least once per minute with the header `Authorization: Bearer <CRON_SECRET>`. Do not expose the secret in client-side code or public scheduler logs.

The endpoint creates deduplicated delivery records and dispatches opted-in channels. If a provider's result is ambiguous or a delivery fails, the record is not automatically retried to avoid sending duplicates. A scheduler outage longer than 15 minutes can cause time-sensitive reminders to be missed.
