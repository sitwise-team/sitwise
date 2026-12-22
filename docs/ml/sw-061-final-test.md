# SW-061 locked test

Scored on 2026-12-22T16:19:15+03:00. Training people: P01, P02, P03, P04, P05, P06, P07, P08, P09, P10.
Locked test people: P020, P021, P022, P11, P12, P13, P14, P23, P24, P25, P26, P27, P28.
The locked files were not used to fit these models.
P11 and P13 were scored in earlier logged runs, so the unseen split leaves them out.
Free use and SUS were not part of this run.

## Four approaches on the locked recordings

| Approach | Macro F1, all locked | Macro F1, unseen split |
| --- | --- | --- |
| rule | 0.6049 | 0.6137 |
| public_random_forest | 0.3445 | 0.3464 |
| sitwise_logistic | 0.5484 | 0.5848 |
| personalized_logistic | 0.6002 | 0.6285 |

![Posture macro F1](../../ml/results/charts/final_test_posture.svg)

## Distance

| Model | MAE cm | 40 cm | 60 cm | 80 cm |
| --- | --- | --- | --- | --- |
| rule | 11.0378 | 7.9246 | 9.6065 | 15.5737 |
| linear_regression | 10.1447 | 7.7244 | 7.9412 | 14.7626 |

![Distance error](../../ml/results/charts/final_test_distance.svg)

## Glasses, light, camera

| Approach | Factor | Value | People | Macro F1 |
| --- | --- | --- | --- | --- |
| sitwise_logistic | glasses | var | 1 | 0.5979 |
| sitwise_logistic | glasses | yok | 12 | 0.5443 |
| sitwise_logistic | light | iyi | 12 | 0.5398 |
| sitwise_logistic | light | zayif | 1 | 0.6520 |
| sitwise_logistic | camera | laptop | 13 | 0.5484 |

## Section 2 targets

| Target | Result |
| --- | --- |
| Posture macro F1 ≥ 0.85 | SitWise logistic 0.5484. Missed. |
| Model minus rule ≥ +5 points | -5.65 points. Missed. |
| Distance MAE ≤ 5 cm | Linear regression 10.14 cm. Missed. |
| Blink F1 ≥ 0.85 and ±2 blinks/min | Eyeblink8 threshold event F1 is 0.9274. No hand count on the volunteer sittings. |
| Fatigue accuracy ≥ 70% | UTA-RLDD logistic accuracy is 0.6467. The locked files have no awake/drowsy label. |
| False-alert drop ≥ 30% | Not scored. Free use was postponed. |
| SUS ≥ 70 | Not scored. The questionnaire was postponed. |
| Training ≥ 10 and test 10–15 | 10 training people, 13 locked recordings. |
