# Authenticating a custom sending domain (SPF, DKIM, DMARC)

## Why authentication matters
When you send from your own domain, mailbox providers check that the domain really authorised the message. Three DNS records do this: SPF lists the servers allowed to send for you, DKIM adds a cryptographic signature to every message, and DMARC tells providers what to do when the first two fail. A custom domain without DKIM and DMARC looks like spoofing to Gmail and Yahoo, so messages are deferred or sent to spam.

## Symptoms
Deferrals concentrated at Gmail and Yahoo that start on the day you switched to a custom domain. Open rates fall at the same time, while Outlook and smaller providers look normal.

## How to fix it
Add the DKIM record shown in your sending-domain settings, then publish a DMARC record. Start with `p=none` so you can monitor reports, and move to `quarantine` later. Use the "Verify" button; verification usually completes within an hour of the DNS change. Until it passes, you can switch back to the shared sending domain.
