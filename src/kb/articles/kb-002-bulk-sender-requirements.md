# Gmail and Yahoo bulk sender requirements

## What the rules say
Senders who send large volumes to Gmail or Yahoo addresses must authenticate with SPF and DKIM, publish a DMARC policy, offer one-click unsubscribe, and keep the spam complaint rate below 0.3% (ideally under 0.1%).

## What happens when you miss them
Messages are temporarily deferred first, then rejected or filtered to spam if the problem continues. Deferrals show up in your delivery report as "deferred" for Gmail and Yahoo, not as bounces.

## Checklist
Authenticated domain (or the shared domain, which is already authenticated), DMARC present, unsubscribe link in every send, complaint rate under 0.1%.
