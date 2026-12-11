# AI Collaboration Report – Iteration 5

**November 19–December 4, 2026**

## 1. Where AI Was Used and Deliberately Not Used

Codex supported Seoyeon’s Korean UAT study, Injoon’s release preparation, and Jooyoung’s documentation. Jaewon used Claude for UI motion, with Codex edits in the Mac source copy. Models recorded: GPT-6.2 Astra for Seoyeon’s Codex sessions, GPT-6 for Injoon and Jooyoung (GPT-6 Luna), and Claude Opus 5.5 for Jaewon. 

## 2. Prompt History

The [Iteration 5 prompt logs](README.md#iteration-5-logs) preserve the full prompts, follow-ups, tools, and recorded outcomes.
## 3. What AI Did Well

- Codex helped Seoyeon create a Korean blind-rating study with 45 scripted slide–talk pairs and actual AI assessments. After the participant plan changed to two testers, Codex implemented disjoint 18-case assignments covering 36 eligible pairs. Automated checks and agent-operated trials verified assignment, refresh, and export behavior. Provider receipts totaled about US$0.03 under the US$10 ceiling. They were not human ratings: the last recorded study dashboard had zero participant submissions.
- Jaewon’s iterative design requests produced motion and upgrade demos, then page-opening and closing interactions, gesture-driven back ripples, feedback transitions, and landscape controls. The final recorded checks passed TypeScript, lint, 891 mobile tests, coverage, and Android JavaScript bundling. Web previews covered selected animations; Android haptics, sound levels, and several native rendering details remained unverified on a phone.
- Injoon’s log records app fixes, extensive device and release checks, Build 99 managed-signing preparation, and poster exports. The AAB metadata and upload signature were checked; a generated test package installed beside the original app. ONE Store enrollment and review remained pending.
- Jooyoung updated the [requirements](../requirements/requirements-and-specifications.md) and [testing record](../testing/testing-iter-5.md) with Cycle 2 and Alpha stories, results, findings, and follow-up actions, then added Build 99 release checks. 

## 4. Hallucinations and Errors

The reviewed sources do not confirm a model hallucination. They record implementation and release errors: Seoyeon’s first study rollout could not read root-owned files, and a worker stopped before Django initialized; permissions and the worker module path were corrected. Injoon found the available APK did not match PR #64 and could not locate the original signing key, leading to a separate managed-signing package. Jaewon’s revised closing-animation scope left two tests expecting a removed Fade choice; those tests were updated. Jooyoung used it to summarize Cycle 2 results, yet the agent hallucinated follow-up, hence writing the analysis manually. 

## 5. Prompt Revisions

Seoyeon chose blind human scoring before revealing AI scores, then changed the participant plan from repeated six-case sessions to two disjoint sets of 18 when the team confirmed two testers. This made pair coverage measurable. Jaewon first requested motion demos for review, refined the interaction style and refresh behavior, then gave a page-by-page checklist for back gestures, feedback flicker, landscape controls, and flick speed. Jooyoung’s follow-ups clarified that Cycle 2 and Alpha belonged to Iteration 5 and requested specific findings, actions, and release checks.

## 6. Manual Fixes and Why

Human decisions included Seoyeon’s study design and budget, Jaewon’s motion and sound choices, and Injoon’s managed-signing direction after the old key could not be found. Jooyoung supplied and edited Cycle 2 and Alpha content. 

## 7. Takeaway

- Treat contributor-confirmed iteration labels as authoritative, and retain exact links to each source log.
- Separate agent-operated checks from human participant results and device acceptance.
- Verify source revision, package, signature, and store-delivered build together; state unresolved review steps plainly.

