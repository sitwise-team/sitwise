# SW-056 feature record (M3)

The roadmap planned M3 as a feature freeze on 11 December 2026, with the acceptance line “no new features after 11 December.” This note was written on 22 December. It does not record that freeze. On 11 December the v0.9 pieces were not on `main`, and feature work continued after that date.

## What v0.9 asked for

v0.9 was v0.5 plus the fatigue score, the learned personal threshold, desk advice, Pomodoro and smart break, calendar history, and the end-of-day 1–5 question.

Those pieces are on `main` now:

| ID | Piece | On `main` |
| --- | --- | --- |
| SW-053 | Fatigue score | PR #60 |
| SW-046 | Learned personal threshold | PR #45 |
| SW-047 | Desk advice | PR #52 |
| SW-054 | Pomodoro and smart break | PR #59 |
| SW-055 | Settings and privacy text | PR #58 |
| SW-044 | Calendar history and end-of-day 1–5 | PR #63 |
| SW-045 | Fatigue-report endpoints | PR #61 |
| SW-035 | Posture notification | PR #49, then the repair in PR #64 |

SW-057, the locked test-session export, is also on `main` (PR #62). The volunteer sittings themselves are SW-058. This note does not say those sittings happened.

## Features added after the planned freeze date

These were not in the v0.9 list. They were started after 11 December. On 22 December they are open pull requests, not yet on `main`:

| ID | What was added | Pull request |
| --- | --- | --- |
| SW-095 | Desktop screens rebuilt in the design layout | [#65](https://github.com/sitwise-team/sitwise/pull/65) |
| SW-048 | Always-on-top mini indicator. The label uses a 5-second average of the posture numbers, so a brief wobble does not flip İyi / Dikkat / Dik otur | [#66](https://github.com/sitwise-team/sitwise/pull/66) |
| SW-096 | Dikdik hair, hair colour, and glasses, saved on this computer | [#67](https://github.com/sitwise-team/sitwise/pull/67) |

SW-091, the corrective exercise suggestion, was not added.

## What this card now records

SW-056 no longer claims that features stopped on 11 December. It records that the freeze date was missed, which v0.9 pieces later reached `main`, and which extra features were added afterwards.
