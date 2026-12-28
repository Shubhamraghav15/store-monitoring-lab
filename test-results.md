# Test results, 28 December 2026

These are planned tests on a demo store, not a real incident. The faults were switched on by hand. Times are in India time (IST). Values read from the graphs are approximate. An AI tool wrote this summary from the screenshots.

## Slow checkout

- p95 checkout time rose from about 0.23 to 2.4 seconds at 23:13.
- Errors stayed at zero, and orders stayed in their usual range.
- The alert did not fire, because it only watches errors.

![Dashboard during the slow checkout test](screenshots/slow-checkout.png)

## Failed checkout

- In the second test, orders fell from about 95 to 53 a minute.
- The error rate across all pages peaked at about 6.5%, while about 38% of checkouts were failing.
- Requests per second barely changed.

![Dashboard during the failed checkout test](screenshots/failed-checkout.png)

![Dashboard after recovery](screenshots/recovered.png)

## Alert

The rule is "Checkout errors above 5%". It is checked every minute and has a one-minute pending period.

| State | First test | Second test |
|---|---|---|
| Pending | 22:47:50 (20% of checkouts failing) | 23:17:50 (38%) |
| Alerting | 22:48:50 (46%) | 23:18:50 (36%) |
| Normal | 22:51:50 | 23:19:50 |

![Alert history](screenshots/alert-history.png)

## What the tests showed

- An error rate across all pages can hide a serious checkout problem.
- Traffic can look normal while orders fall.
- Slow checkout needs its own alert. This has not been added yet.
