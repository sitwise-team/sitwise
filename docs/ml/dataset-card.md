# Dataset card (SW-081)

SitWise-Desk is the set the team recorded. Public sets fill blink and fatigue, and one public posture set is the comparison model. No SitWise-Desk CSV is in the repository. No image is in the repository.

## SitWise-Desk

One sitting writes one numeric CSV. Columns are the person code, session, time, landmark features, the command label, the ruler centimetre on the distance step, camera, glasses, and light. The protocol is `docs/ml/protocol.md`.

The command script lasts about 7 minutes 35 seconds. The locked files on disk run to about 455 seconds and contain the command labels, including the short `serbest` step. That is the recording mode. It is not the 15–20 minute free use of the live app.

### Split

| Split | Codes | Count | Role |
| --- | --- | --- | --- |
| Training | P01–P10 | 10 | Fit the SitWise posture and distance models |
| Locked test | P11, P12, P13, P14, P020, P021, P022, P23, P24, P25, P26, P27, P28 | 13 | Unseen-person test. Not used to rewrite the shipped weights |

P01 and P02 are the team. P03–P10 are the eight outsiders in the training-set note. Target: at least 10 training people and 10–15 test people. The counts meet that row.

A person is not in both folders. P11 and P13 were scored in the 8 December public-data run and the 12 December three-class run. They stay in the locked folder. A later score reports them separately.

SW-050 asked for the list and the clock times of the test people. That list is still unwritten. The CSV dates are 6, 9, 13, and 16 December 2026.

### Conditions on disk

Checked from the first row of each file. Every sitting used the laptop camera. No external camera is in this set.

| Split | Glasses `var` | Glasses `yok` | Light `iyi` | Light `zayif` |
| --- | --- | --- | --- | --- |
| Training | P04, P06, P08 | the other seven | all 10 | none |
| Locked test | P12 | the other 12 | 12 people | P14 |

A glasses or weak-light score on the locked test is one person. It is not a group result.

### Labels

`kalibrasyon`, `dik`, `one_egik`, `kambur`, `yana_yatik`, `mesafe_cm`, `serbest`. Distance answers are the ruler marks 40, 60, and 80. The iris estimate is a feature, not the answer.

### What is missing

- Free use of the live app, and the false-alert count from that use.
- SUS answers. The questionnaire waits for TÜBİTAK.
- A hand count of blinks.
- An awake/drowsy label on these sittings.
- A second light for the training people.
- An external camera.

### Privacy

Frames are processed in memory. The CSV has numbers only. Signed consent stays with the team and is not committed. `docs/ml/consent-form.md` is a draft. The advisor has not recorded an ethics-board answer in that file. Opening the anonymous table outside the team is not decided. This card does not publish the files.

## Public sets

| Set | Used for | What was kept | Limit |
| --- | --- | --- | --- |
| MultiPosture, Zenodo 14230872 | Public-data posture model | Landmark CSV. Hash prefix `d21579200db9` | No `kambur`. Hip-centred pose. Licence CC BY 4.0 |
| Eyeblink8 | Blink rule check | Frame labels. Videos not stored | Four people |
| UTA-RLDD subset | Fatigue minutes | `ml/results/uta_minutes.csv`. Videos not stored | 15 of 60 people. Awake and drowsy only. Self-reported labels |

The public-set choice is in `docs/ml/datasets.md`.

## How the files are used

Training scripts read a folder outside the repository. SW-061 scores the locked folder once and writes only summary tables. Raw rows stay off git.
