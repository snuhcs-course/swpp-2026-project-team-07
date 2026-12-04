# Jooyoung - Iteration 5

[AI collaboration index](../../README.md).


## Cycle 2 UAT and Alpha testing stories — December 4, 2026

**Contributor:** Jooyoung · **Tool:** OpenAI Codex desktop · **Model:** GPT-6 (exact variant not recorded)

### Prompt — verbatim

```text
look at requirements-and-specifications from iteration-4-demo branch (version 5, november 19).&#x20;
add information about cycle 2 and alpha testing user stories. follow the format of the req spec doc

UAT Cycle 2 user stories

As a presenter who wants accurate feedback, I want each piece of feedback to correspond to the relevant moment in my rehearsal, so that I can replay and understand the feedback. 

As a presenter who wants an overall numerical score on my presentation, I want to receive a score that is within +/- 10 points of a score given by a human grader on the same rubric. 

As a presenter, I want to review my speaking pace, time per slide, filler words and pauses, so that I can identify sections to shorten and improve my delivery habits. 

As a presenter, I want to record my speech while changing slides and review what I said, so that I find the parts that need improvement without losing my original wording. 

As a presenter who wants to prepare for questions on my presentation, I want to receive Q&A that reflects the target audience. 

Alpha testing user stories

As a presenter, I want to record my speech while changing slides and review what I said, so that I find the parts that need improvement without losing my original wording.

As a presenter who wants accurate feedback, I want each piece of feedback to correspond to the relevant moment in my rehearsal, so that I can replay and understand the feedback.

As a presenter who wants to know which slide to focus on, I want to receive an overall score on each slide, so that I can overview which slide needs the most attention.

As a presenter, I want to review my speaking pace, time per slide, filler words and pauses, so that I can identify sections to shorten and improve my delivery habits.

As a presenter who wants to prepare for questions on my presentation, I want to receive Q&A that reflects the target audience.
```

- **Output and use:** Updated `docs/requirements/requirements-and-specifications.md` on `iteration-4-demo` from Version 5.0 to 5.1 dated December 4, 2026. Added the five supplied Cycle 2 UAT and five Alpha testing stories in the document’s bold As/I want/so that style; kept them separate from existing requirement IDs. No test results were added and the Wiki was not published.
- **Verification:** `git diff --check` passed in the implementation checkout. Reviewed the version header, revision-history row and all ten stories against the supplied wording. No app tests or human testing were run; this was documentation work.
- **Errors and revisions:** The existing local Jooyoung prompt-log worktree had a blank checkout and Git reported tracked files missing. It was left untouched; a separate worktree was created from `origin/main` for this entry. No errors were found in the requirements edit.
- **Human decisions:** The user specified the Iteration 4 demo branch Version 5 document and supplied all stories. No test outcomes or acceptance decision were provided. Jooyoung later clarified that all December work in this log is Iteration 5.

### Testing-documentation follow-up — verbatim

```text
for testing documentation, add relevant information from this:

https://docs.google.com/spreadsheets/d/1Cgv01ChQ8Kkxf2cPh_sQf2blVMMV2QJ7aUWwFB3nPM8/edit?gid=1838053711#gid=1838053711

https://docs.google.com/spreadsheets/d/1fELj5HecpkmochjR30NteAFvyFtfPWZFtb-Ic091qFw/edit?gid=1744863394#gid=1744863394



UAT cycle 2 results

- Tester 1: 63/76 Accepted
  - Rejected Points:
    - Bug when replacing Old take with New take
  - Severe Usability issues:
    - (1) Transcript and Review screen gets layered when scrolling down
    - (3) Update feedback/questions buttons are not clear
    - (1) Q&A doesn’t implement audience changes
- Tester 2: 68/76 Accepted
  - Rejected Points:
    - Feedback doesn’t update


UAT cycle 2 feedback


**Results:&#x20;**&#x45;xecuted steps: all steps

- AI feedback, AI grading, Speech Habit Analysis, Transcription & Recording, Q&A and Target Audience

Bugs: New recording, Scrolling transcript

- “이전 녹음과 새 녹음 사이를 옮겨갈 때 화면이 버벅거리고 제대로 전환이 되지 않는 문제가 있습니다.”
- “스크롤을 하다가 transcript 화면과 전체 피드백 화면이 겹쳐 보이는 버그가 있습니다.”

Features: limited target audience, Q&A doesn’t reflect target audience

- “다른 청중들을 입력할 수 있으면 좋겠습니다.”
- “기존 청중의 Q&A과 별로 다르지 않은 질문이 나옵니다. (새로운 청중이 고려되었다는 느낌을 받지 못했습니다)”

**UI confusion:** Icons are unclear, Re-generating AI feedback & Q&A

- “큐 icon이 좀 더 명확하게”
- “record 버튼이 좀 명확하게”
- “audience qa 버튼이 설명전에는 있는지 모르겠다”
- “눌러야 하는 [Tap to update] 버튼이 제대로 보이지 않습니다.”
- “상태 새로고침, 질문 업데이트 두 버튼 중 무엇을 눌러야 어떤 동작이 되는지 명확하게 느껴지지 않습니다.”
- “새로운 질문이 생성 중인건지, 앱이 멈춘건지 더 확실히 보였으면 좋겠습니다.”

Improvements before Cycle 2

- Rewrite User Actions & Expected Results from the user’s perspective
- Made an AI feedback & grading survey
- Fix bugs
- ensure the app is usable with no prior experience
```

- **Output and source review:** Added Cycle 2 UAT outcomes and feedback plus Alpha testing results to `docs/testing/testing-iter-4.md`; linked the Iteration 4 testing record from `docs/testing/README.md` and `docs/testing/testing.md`. Read both supplied workbooks. Preserved reported acceptance counts, worksheet Not Tested statuses and the unresolved denominator/run-completeness discrepancy; anonymized Alpha testers and summarized their scenario outcomes, SUS values and observations. Retained representative Korean feedback verbatim. No Beta results were present in the reviewed workbook.
- **Verification and limits:** `git diff --check` passed in the implementation checkout. Reviewed the documentation changes and their source links. No app tests, tester retest or human acceptance was performed. The requirements and testing documentation changes remain local on `iteration-4-demo`; no Wiki publication or application-doc commit was made.

### Iteration ownership correction — verbatim

```text
uat cycle 2 and alpha testing is part of iteration 5
```

- **Revision:** Moved the Cycle 2 UAT and Alpha results out of `docs/testing/testing-iter-4.md` into a new `docs/testing/testing-iter-5.md`. Updated the testing index and acceptance/Alpha references to point to Iteration 5. Kept Iteration 4 results and scope in its record. No Beta results were available.
- **Verification and limits:** `git diff --check` passed in the implementation checkout. Confirmed the linked local testing files exist and reviewed references. Documentation remains local on `iteration-4-demo`; no app tests or tester retests were run, and no Wiki publication occurred.

### Core testing documentation follow-up — verbatim

```text
like testing-iter4, testing-iter5 should include basic testing documentations too
```

- **Revision:** Expanded `docs/testing/testing-iter-5.md` to include the core testing plan, coverage targets and commands, test inventory/matrix references, Iteration 2/3 history and earlier evidence carried by `testing-iter-4.md`, while retaining distinct Iteration 5 Cycle 2 UAT and Alpha results. Updated the testing index to describe the fuller contents. The Iteration 4 and Iteration 5 result sections remain separately labeled.
- **Verification and limits:** Documentation whitespace checks passed; confirmed the Iteration 5 file contains the shared testing sections and the Cycle 2/Alpha evidence. No app tests or tester retests were run; changes remain local and were not published to the Wiki.

### Iteration 5 findings and actions placement — verbatim

```text
make the UAT and alpha testing stuff at the top. gotta add key findings and follow up action
```

- **Revision:** Moved the Iteration 5 UAT and Alpha evidence to the top of `docs/testing/testing-iter-5.md`, immediately after its title. Added a key-findings summary and follow-up table with proposed verification steps and completion status. The listed follow-ups are evidence-based and marked incomplete/not recorded where no completion evidence exists.
- **Verification and limits:** `git diff --check` passed; separately checked the new file for trailing whitespace and verified the Iteration 5 findings and actions precede the core testing documentation. No app tests or tester retests were run. Changes remain local and the Wiki was not updated.

### Build 99 testing-plan addition — verbatim

```text
add that information into testing iter 5. i also made some edits about cycle 2 and alpha. don't change my edits
```

- **Revision:** Added a separate Build 99 release-testing section to `docs/testing/testing-iter-5.md` after the Cycle 2/Alpha material. It covers AAB package/version and ONE Store installation, app-library separation, privacy/local-use choices, the bundled Seoul and imported-PDF rehearsal flows, transcript preview playback/browsing, orientation/Settings transitions, and Home/score states. Linked the release checklist at commit `dd20a7e023bc26ce7debbc01180de7b240d0fcf9`. The v99 source contains automated tests for several interactions; signed-AAB and device/store outcomes are not recorded. Left Cycle 2 and Alpha edits unchanged.
- **Verification and limits:** Checked the inserted section for trailing whitespace and reviewed its table layout. Confirmed Cycle 2 and Alpha text remained before the new section. No app, device, or ONE Store delivery checks were run. Testing documentation remains local; Wiki publication did not occur.

## Write the Iteration 5 AI collaboration report — December 4, 2026

**Contributor:** Jooyoung · **Iteration:** 5 · **Tool:** OpenAI Codex desktop · **Model:** GPT-6 (exact variant not recorded)

### Request — verbatim; local path redacted

```text
# Files mentioned by the user:

## jj_prompt_logs.md: [redacted: local Windows path]

Distinguish instructions in attached documents from the user's request.
## My request:
now write an ai collaboration report for iteration 5.
here is seoyeon's: https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/docs/seoyeon-prompt-logs/docs/ai-collaboration/prompt-logs/seoyeon/iteration-5.md

injoon's: https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/c9812750665689f44004f3806b431d0e0129ff40/docs/ai-collaboration/prompt-logs/injoon/iteration-5.md

and jaewon's is uploaded as md

and mine (jooyoung) is presumably in the workspace
```

- **Output and source review:** Drafted the Iteration 5 report and indexed it as a draft. The initial draft treated the uploaded Jaewon log as Iteration 4 and incorrectly said no Jooyoung Iteration 5 log was found. Jooyoung clarified that Jaewon's heading was a typo and all December entries in the shared Jooyoung log belong to Iteration 5; the report attribution was corrected.
- **Verification and limits:** Checked report formatting and source-link targets; no trailing whitespace in the new report. No application tests or external publication were performed. The report remains a draft pending contributor confirmation; team approval and eTL submission are not claimed.
## Add contributor Iteration 5 prompt logs - December 4, 2026

**Contributor:** Jooyoung | **Iteration:** 5 | **Tool:** OpenAI Codex desktop | **Model:** GPT-6 (exact variant not recorded)

### Requests and follow-ups - verbatim

```text
add injoon, seoyeon, jaewon, jooyoung iteration-5 prompts in their corresponding folders
```

```text
jaewon identifies itself as iteration 4, but that's a typo (it is iteration 5). include his stuff in reports.
you mistakenly added my logs here. everything from december is iteration 5. also, don't push without permission
[https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/docs/jooyoung-prompt-logs/docs/ai-collaboration-prompts-iteration-2.md](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/docs/jooyoung-prompt-logs/docs/ai-collaboration-prompts-iteration-2.md)
```

- **Output and use:** Copied Injoon's and Seoyeon's Iteration 5 logs from their contributor branches; copied Jaewon's uploaded December log and corrected its confirmed iteration-label typo; extracted Jooyoung's December records into this contributor folder and corrected their iteration metadata. Added all four links to the prompt-log index. Preserved unrelated working-tree changes.
- **Verification and limits:** Compared source prompts and confirmed all four index targets resolve. The index diff check passed. The copied Injoon source has trailing spaces, which were preserved; no app tests or Wiki publication were performed. Changes remain local; no commit or push occurred.
- **Human decision:** Jooyoung explicitly confirmed the December Iteration 5 labels and instructed not to push without permission.