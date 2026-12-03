# Big Five personality and thought record (2026-12-04)

Inspired by the range of self-tests in apps like Serene (Uprise Labs). We use only science-backed instruments whose terms allow use in the app. Serene's names, wording and design are not copied.

## Built
- **Big Five personality (Mini-IPIP)**, in Self-checks → Wellbeing.
  - Items: 20 IPIP items, 4 per trait (Donnellan et al. 2006), with wording, keys and the 1-5 anchors from ipip.ori.org.
  - Licence: IPIP grants permission "for any person to use IPIP items, scales, and inventories for any purpose, commercial or non-commercial".
  - Instructions: the IPIP instruction, shortened (IPIP allows editing).
  - Scoring: each trait runs 4-20. Neuroticism is shown reversed, as Emotional stability (24 − N).
  - Result: no bands and no reminders; it is a description, not a target. It doesn't drive activity suggestions.
- **Thought record**, in Self-checks → Tools.
  - What it is: a CBT-style exercise in our own wording. The steps are situation, thought, feeling (0-10), optional thinking traps (8 common ones, each with a short explanation), what supports the thought, what doesn't fit, a balanced thought, and the feeling again.
  - Storage: records are saved in `S.thoughts` (cleaned in `lib/thoughts.js`, at most 300, text capped at 1000 characters). They are included in backups and synced (union by id, deletions kept in `S.thoughtsDeleted`). The screen is private (FLAG_SECURE), as Self-checks is.

## ASRS-V1.1 Screener (added 2026-12-04)
- Health screeners group, so hidden by default in US/Canada and Europe/UK, like PHQ-9.
- Wording, the five answers, the shaded boxes (Sometimes or more on 1-3, Often or more on 4-6) and the 4-or-more rule come from the official form (NYU Langone copy, `nyulangone.org/files/adhd-screener.pdf`, (c) 2023). Harvard's copy returned 503 all day.
- The result shows the count of shaded answers out of 6. At 4 or more it says the answers "may be consistent with adult ADHD", and that only a clinical evaluation can diagnose it. No reminders and no activity tips. Shows the required citation and copyright.

## Licence checks (official pages, 2026-12-04)
| Questionnaire | What the terms say | Status |
|---|---|---|
| ASRS v1.1 6-question screener (adult ADHD, WHO/Harvard/NYU) | NYU licensing: "freely available for clinical and non-clinical use, including commercial use, but does require attribution"; no changes except an electronic version | **Built** (see below) |
| ASRS v1.1 18-item checklist, ASRS-5 | Permission via NYU licensing | Not used |
| WURS, WFIRS (Weiss) | Free for clinicians/researchers per CADDRA; official terms not found | Not used |
| CAARS, BAARS-IV | Commercial publishers | Not used |
| ECR-R (attachment, Fraley) | No permission needed for non-commercial research. "may not use the scales for commercial purposes without permission" | Ask the author before use in an app |
| ECR-RS (attachment, short) | No terms on its page | Ask the author |
| Irrational/Pure Procrastination Scale (Steel) | Free "for any research purpose or clinical purposes". Apps not mentioned. | Ask the author |
| Body Appreciation Scale-2 (Tylka) | Official terms not found | Unknown |
| Couples Satisfaction Index CSI-4/16 (Funk & Rogge) | Lab homepage says "freely available for use", but the CSI-4 form itself says "freely available for research and clinical use" | Ask the authors (same as Steel) |
| 5 Love Languages (Chapman) | Trademarked and copyrighted. Weak research support. | Not used |
| MBTI | Trademarked. Weak research support. | Big Five used instead |

## Tests
- Unit tests: trait scoring and keys; thought record cleaning, caps and sync.
- `e2e/web/selfchecks-complete.mjs`: completes the Big Five, and saves, lists, opens and deletes a thought record.
