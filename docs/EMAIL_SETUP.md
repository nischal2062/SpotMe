# Set up university email sign-in

SpotMe already checks the configured campus email domain. Real verification also
needs to send a code to that mailbox. These are the steps for that setup.

1. Choose an email provider that supports SMTP with STARTTLS. Verify a sender
   address on a domain you control. This is the address SpotMe sends mail from.
2. Copy `backend/.env.example` to `backend/.env` if you do not already have one.
   Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `MAIL_FROM`
   with your provider's settings. Keep `CAMPUS_DOMAIN=usm.edu`.
3. Keep the SMTP password in the backend environment. Never put it in the mobile
   app or an `EXPO_PUBLIC_` variable. Never commit `.env` to Git.
4. For a pilot, use a fresh database, set `ENVIRONMENT=production`, and configure
   `DATABASE_URL`. Production disables demo sign-in and requires SMTP.
5. Host the API with HTTPS. Set `CORS_ORIGINS` to your exact frontend origin. Set
   the mobile app's `EXPO_PUBLIC_API_URL` to the hosted API address.
6. Restart the services. Request a code using a campus mailbox you control. Enter
   the code received in the inbox. Production must not return it in the API response.

In development without SMTP, the API returns a code for testing and sends no
email. That flow does not verify access to a real inbox.

Codes expire after ten minutes. Each code allows five verification attempts,
and resending has a 60-second cooldown. Sign-in tokens expire after seven days
and can be revoked by signing out. Only token hashes are stored.

Email access is different from current student status. University email accounts
may also belong to staff and affiliates. For student-only access, ask the
university's IT team about approved single sign-on and a current-student
eligibility check. That integration is not implemented yet.

Before a campus pilot, also finish the production work listed in the main
[README](../README.md), including rate limits and blocking/reporting.
