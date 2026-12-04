# Seoyeon — Iteration 5

[AI collaboration index](../../README.md)

Contributor: Seoyeon. Dates use Korea Standard Time. The recovered Codex sessions record GPT-6.2 Astra. The ChatGPT histories do not identify the model. Quoted blocks contain the submitted text or selected answer, including typos. Message wrappers, selected text from the interface, and screenshot attachments are omitted. Bracketed redactions protect private paths, links and credentials. Where a line ends in a space, a JSON array preserves one string per original line.

## OutLoud features and rehearsal user stories · 2026-11-19

Seoyeon drafted a user story about replaying the part of a rehearsal that prompted feedback. ChatGPT suggested wording for the product description, requirements and acceptance criteria. Adoption of that wording was not recorded.

**2026-11-19 · ChatGPT**

~~~text
Explain OUtloud in 2-3 sentences what the app does, who it is for, and which AI features it uses
~~~

~~~json
[
  "how do i c onvey this idea better ",
  "As a presenter who wants to receive feedback grounded on my rehearsal, I want to know which part of my rehearsal [caused the feedback], so that I can [listen back and improve]"
]
~~~

~~~json
[
  "trying to make user stories ",
  "",
  "What should be requirements for the outloud app and the user stodies"
]
~~~

## Korean water-cycle slides and blind ratings · 2026-11-20

Codex created an eight-slide Korean water-cycle presentation and exported a PDF with selectable Korean text. Seoyeon used the deck in the questionnaire and chose to have testers score the slide and script before revealing the AI result. The questionnaire entry below records the implementation and checks.

**Water-cycle test deck · 2026-11-20 · Codex**

~~~json
["Create a presentation in korean about the water cycle 8 slides "]
~~~

~~~text
give me the pdf version
~~~

**Blind-rating order · 2026-11-20 · ChatGPT**

~~~text
for user testing to check if ai feedback is acceptable should we make users blindly rate first or show them ai reasoning then ask them if they think this is valid
~~~

## Korean slide-scoring and cue questionnaire · 2026-11-20

- Contributor: Seoyeon
- Tool and model: OpenAI Codex, GPT-6.
- Task: UAT Cycle 2 Korean questionnaire and synthetic rehearsal bank.
- Prompts and selected questionnaire-design answers below are verbatim task text. Attachment and session wrappers are omitted. Bracketed redactions cover local PDF paths and the team login. In the three JSON blocks, each string preserves one original line, including trailing spaces.

```json
[
  "Utilizing these two presentations create 3 types of scripts (bad score, mid score, good score) in korean scored on the rubric Make the scripts look like as if it was actually recorded by a real user.&#x20;",
  "",
  "We are going to use these slide presentations and their scripts, pair each script to each slide and shuffle them so when users do testing on our app we will ask for this slide a score of [A] was given and feedback [B] was given do you agree, if not why not ? ansd see if actual humans after reading a script and looking at a slide agree with the ai feedback that is given. Same will be done for cues.&#x20;",
  "",
  "I would like it to be a html questionairre so users can scan a qr code answer the questionarire and after its compelted we receive the scores of it. Maybe use the azure server to make a aserver for this html.&#x20;",
  "",
  "additionalyl, we should be able to add more presentations and their corresponding scripts, ai cues, and scores.&#x20;",
  "",
  "I would like for scores to be clear. meaning for each user it will show what the gradieng rubric is the definition, the score, and why it received that ascore, and feedback.&#x20;",
  "",
  "To get the actual scores and ai cues and feedback make paid calls using the deployed azure server "
]
```

```text
US$10 ceiling
```

```text
Exact authored script
```

```text
each person should receive at least 5 slides
```

```text
Private upload page (Recommended)
```

```text
Private results page + CSV (Recommended)
```

```text
Show slide and script alongside rubric and ask tester to rate presentation first then revelal ai score
```

```text
Schoolchildren and visitors (Recommended)
```

```text
All six scored slides
```

```text
PLEASE IMPLEMENT THIS PLAN:
# Korean questionnaire for evaluating OutLoud’s AI feedback

Each tester scans one QR code, scores **six different slides** using the same rubric as OutLoud, then sees how the AI scored them. They judge the score, its supporting evidence, the feedback, and the cues for all six slides. Completed responses appear on a private team page and can be downloaded as CSV.

## Scripts and genuine AI results

- Write **six complete Korean rehearsals**, one weak, one mid-level, and one strong version for each deck. The eight water-cycle slides and seven Seoul slides produce **45 slide–script pairs**. The water-cycle speaker addresses upper-elementary pupils. The Seoul speaker addresses Korean-speaking first-time visitors. [two local PDF paths redacted]
- Make the passages sound spoken through natural phrasing, occasional hesitation, and self-correction across all three versions. Vary quality through what the speaker communicates. For example, on the water-path slide, a weak speaker might point to the arrows, a mid-level speaker might identify both routes, and a strong speaker might explain how one route leads to a stream and the other can lead to groundwater.
- Grade the **exact authored text** through a private preparation tool on the deployed Azure server. Reuse OutLoud’s slide evaluator, rubric arithmetic, and cue generator. Link evidence to exact sentences in the script. Audio timing and delivery are outside this text study.
- Generate or retrieve one verified cue set per slide and one real assessment per eligible script. Preserve the returned scores, including overlaps between intended quality levels. Keep title or closing passages in the team’s script bank and record the reason wherever OutLoud withholds a grade. Only scored cases enter the six-slide assignment.
- Apply the **US$10 total ceiling** to preparing both decks, including Korean localization and retries. Start with a metered pilot, reserve the maximum cost before each request, and retain receipts so interrupted work can resume without duplicate charges. Participants read saved results. **Planning spend is US$0.** [OpenRouter usage accounting](https://openrouter.ai/docs/cookbook/administration/usage-accounting)

## What testers see

| Rubric criterion | Points | Definition shown in Korean |
|---|---:|---|
| 핵심 내용 전달 | 40 | 이 슬라이드에서 청중이 꼭 이해해야 할 내용을 전달했나요? |
| 설명의 깊이 | 35 | 핵심 개념을 이해할 수 있도록 이유, 관계 또는 예시를 설명했나요? |
| 명확성과 관련성 | 25 | 표현이 분명하고 슬라이드의 주제에 집중되어 있나요? |

1. **Score independently.** Show the original, zoomable slide beside or above its Korean script, the intended audience, and the rubric. For each criterion, show its four Korean level definitions and let the tester select **기초 / 발전 중 / 양호 / 우수**. Calculate their score out of 100 using OutLoud’s weights and rounding. Save all six judgments before revealing any AI result. [OutLoud scoring rubric](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/1d7fec8ecdf0ce3d5986033f3db5428eb1984d71/backend/rehearsals/feedback_v3/rubric.py)
2. **Compare with the AI.** Reopen each slide with **내 점수** and **AI 점수** side by side. Show criterion points, the AI’s reason, the quoted script passage, and its feedback. Ask separately whether the score is fair, whether the quotation supports the explanation, and whether the tester agrees with the feedback.
3. **Judge the cues.** For those same six slides, display each actual cue under its app category. Ask whether each cue fits the slide and whether the set would help someone prepare. If the AI supplied no cues, ask whether omitting them was appropriate. Use five-point ratings, offer **판단하기 어려움**, and ask **어떤 부분에 동의하지 않으셨나요?** after a disagreement.
4. **Balance assignments.** Initially give each tester one case from each deck at each intended quality level, in shuffled order, with six distinct slides. Favor cases with fewer ratings across participants. Keep quality labels private and restore the same assignment after refresh.

## Hosting, team tools, and verification

- Host the mobile-friendly Korean HTML survey under `/study/` on the existing Azure HTTPS host. The public QR opens the questionnaire directly. Separate team credentials protect uploads, paid generation, publication, and results. Keep the rehearsal API and private media behind their existing access controls.
- Give the team a private page to upload another PDF, enter or import slide-indexed scripts, generate or import matching AI results, preview the questionnaire, and publish a version. Pin each participant to the version they started. Let the team download the complete script bank.
- Show completed response counts, human and AI scores, score differences, agreement rates with their denominators, and disagreement reasons. Export anonymous response-level data with study version, slide, script, criterion, and cue identifiers.
- Before handoff, verify all 45 passages against their slides, reconcile paid outputs and costs, and scan the deployed QR on a phone. Complete a labeled test submission, refresh midway, check that AI results stay hidden until ratings are locked, and match the submitted answers to the private dashboard and CSV. Exclude that test submission from human results.
```

```text
I’ll connect the Galaxy
```

Follow-up on the Step 2 layout, received November 20.

```text
In step 2 ai 와 비교하기 make it so the ai feedback is clearly seperated from my score and ai score. Like make it more visually differentiating even cues like a divider between scroes andq uees
```

Follow-up on the study team login. Username and password redacted.

```text
also change username to [redacted] and password to [redacted]
```

Follow-ups on the Mac HTML view, received November 20. The second message included a screenshot of the local template.

```text
check html code
```

```text
getting this on mac
```

Follow-up on the files for conducting the study, received November 20.

```text
give me all the files that i need for user testing
```

Follow-up on participant assignments, received November 23.

```text
does the questionaire change per person that joins or is it the same questionarie for everyone
```

Follow-ups on coverage with two testers, received November 23.

```text
how many people need to finish the questionnaire for all 36 slide and script pairs to get rated at least once?
```

```text
we're getting 2 ppl
```

Assignment change requested November 23.

```text
change the questionnaire so each of the 2 testers gets 18 slide and script pairs in 3 blocks of 6, with no overlap so all 36 get rated
```

### Work and verification

- Codex authored six synthetic Korean talks with 45 distinct slide passages, rendered 15 page images, and verified the exact source PDF hashes, passage ordering, and Markdown/JSON correspondence. The study uses the exact written passages. Seoyeon chose the survey design, audiences, and US$10 ceiling and connected a Galaxy for verification.
- Codex implemented the standalone Django questionnaire, authenticated team upload/preview/publish, private generation queue, durable version/response/usage storage, and the dashboard and CSVs in `study/`. On Azure the study runs beside the deployed bilingual application. The separate public process receives study credentials only. The deployment kept the app’s authenticated API and private media routes behind their existing access checks.
- The deployed worker used the actual slide profiles, slide-feedback model and scoring rubric. Thirty-six passages received slide scores. Water slides 1 and 8 and Seoul slide 1 were withheld by the existing title/closing rule, accounting for nine passages. Fifteen slide cue sets contain 15 individual cues. All 108 scored criteria have evidence, and 480 returned quotation occurrences match their authored passages. Median scores were 17, 42, and 88 for the three intended quality levels. The overlap on water slide 6 was retained.
- OpenRouter returned 40 receipts with a total provider-reported cost of US$0.029771860. They cover two slide-profile requests, 36 grade requests and two localization requests. The study ledger accounted for US$0.029794 after rounding each charge up to a microdollar and held zero outstanding reservations. The November 20 initial pilot accounted for US$0.007181 on this ledger and its receipts were reused. Azure VM hosting is separate from provider charges.
- Agent review identified mixed-deck CSV import, incomplete responses influencing assignment priority, combined denominators for cue sets and empty cue sets, and the draft participant preview. These were corrected. Worker review added invalid-cache recovery, metered Korean prose localization and bounded handling of explicit rate limits while retaining ambiguous reservations. An initial worker launch stopped before Django initialization. The deployed `/app` module path corrected the launch. A local bank audit needed the project Python version for strict zip. A combined local test run incorrectly used the public settings for worker tests. Both test groups then passed under their respective runtime settings.
- Project checks on the baseline completed with Django system checks clean, migration drift clean, and 710 SQLite tests discovered (683 passed, 27 skipped). The survey’s eight public/team tests and the worker’s ten preparation tests passed. Public rendering at 320, 390 and 1024 pixels had no horizontal overflow. Agent-operated production checks verified the public landing and CSS, team and CSV authentication, and existing app readiness and private media protection.
- Version `ko-uat-20261120-v1` was published through the team interface. A labeled agent-operated test completed all six blind ratings and comparisons, including seven cue ratings. A refresh restored its third slide, an unanswered disagreement was rejected, and resubmitting the last page produced one submission. All 49 exported rows matched the trial. It appeared only in the test view. The human dashboard had zero submissions at the verification time.
- The exact QR image decoded on the connected Galaxy S23 Ultra through Chrome’s native QR decoder. Following the decoded link loaded the Korean public survey and start control. The emulator independently decoded the same PNG with ML Kit and loaded the same public survey in Android WebView. Both checks decoded the PNG on the device. These were agent-operated checks. Participant submissions will measure human agreement.
- In response to Seoyeon’s Step 2 layout request, Codex placed the participant and AI scores in a teal panel, AI feedback in a violet panel, and preparation cues in an amber panel. Each panel has a labeled heading, a full-width divider and the ratings for that content. The team preview shares the participant template.
- Codex updated the private team login as requested. Nine focused public and team tests passed. On live HTTPS the new login opened the private dashboard and results, anonymous requests and the previous login received HTTP 401, and the public questionnaire returned HTTP 200.
- The first rollout reverted when root-only package permissions prevented the web service from reading its code. Codex corrected the permissions and checked the candidate with the service’s runtime user before deploying release `b0d99f25ff34`. The published Seoul preview showed a trial score of 67 beside the saved AI score of 100. Chrome checks at widths of 320, 390, and 1024 pixels confirmed the headings, dividers, spacing, side-by-side scores, rating placement and disagreement prompt. The preview generated no study response or paid AI call.
- Seoyeon’s Mac screenshot showed a Django template opened as a local file. Codex opened the hosted welcome page in the Mac browser and supplied `open-questionnaire.html` in the local handoff folder for use from Finder. Both its automatic redirect and its visible link point to the public HTTPS questionnaire. All nine survey and team tests passed again. A live team preview confirmed three blind criteria with four options each, labeled ratings in the separate score, feedback and cue panels, and fully substituted HTML in both steps. The check used the private preview and created no participant response.
- At Seoyeon’s request, Codex assembled a participant ZIP with a Korean printable QR handout, the QR PNG and the HTML launcher. The facilitator ZIP adds both original PDFs, 15 slide images, six complete scripts, graded passages, signed AI results and a Korean guide with the rubric, operator trial and participant CSV links. Team credentials and participant responses are outside both ZIPs.
- Codex checked the live survey, authenticated preview, dashboard and 24-column CSV header. The signed results matched the published Azure export. Both archives passed integrity checks. The slide files matched their sources and all 45 passages, 36 scores, nine withholding reasons, 480 quotation occurrences and 15 individual cues reconciled. After Poppler encountered a local font-cache error, PDFium rendered the printable handout for visual review. The Mac’s QR decoder read the public survey URL from the PNG and the rendered PDF. These checks created no participant submission and made no paid calls.

- On November 23, Codex verified that the live published bank still contained 36 scored slide–script pairs across 12 eligible slides. Six locally simulated starts on that bank each produced six distinct slides, with one script at each intended level per deck. The four public survey tests passed, including assignment balance, refresh and version pinning. The live checks read the published bank and did not create participant sessions.

- At 14:50 KST on November 23, the active version’s participant CSV contained zero completed participants and zero of the 36 eligible pairs had a completed rating. Codex counted only aggregates. In a local check of 200 seeded runs on the published bank, six sequential completions sometimes covered all 36 and sometimes involved overlap. Two six-pair questionnaires give 12 ratings. Covering all pairs using two participants would require two disjoint assignments of 18. This inquiry did not change assignments or create a live participant record.

- On November 23, Seoyeon requested two complementary assignments. Codex implemented and deployed `ko-uat-20261123-pair18-v1` on the shared questionnaire URL. The server freezes 36 previously scored pairs at publication, atomically assigns seats to two participant browsers, and keeps excluded team trials outside those seats. Each participant sees three blocks of six per phase, including one script per deck and intended level in each block. Each person locks all 18 scores before seeing the AI. The dashboard gives real seat, submission and coverage counts. The CSV adds seat, block and within-block position.
- The release retains the prior six-case version and provides explicit opt-in for returning participants. A backup-to-live comparison verified all eight earlier respondent records, all 48 assignments, and all 13 previously saved score rows (human and excluded test rows together). Existing research data and the rehearsal service stayed on the VM. The new team export retained the complete original deck contents and paid AI results. No provider request was needed. The participant handout and both testing ZIPs were refreshed with the shared QR and the authentic new version export.
- Independent review and rendered tests found that an excluded team trial could prevent a browser returning to real participation and that a Django reserved name broke the block heading. Both were fixed and rechecked before publication. Eighteen survey/administration tests and ten preparation tests passed. An initial preparation test run used the checkout missing the deployed bilingual modules; rerunning with the bilingual backend passed. The project Django checks and migration-drift check passed. The 710-test SQLite backend suite passed with 28 skips. Headless Chrome verified block labels at widths of 320, 390 and 1024 pixels.
- Azure VM Run Command deployed web release `d04d70bc3b8a` after direct SSH timed out. A consistent server-side backup and isolated production-image preflight verified two real-seat paths, all 36 unique pairs, and rejection of a third entrant. Two agent-operated, excluded live trials then completed both phases for both seats, covering exactly 36 different pairs and reconciling 291 private CSV rows, 39 individual cue ratings, refresh and repeat submission. The real-seat dashboard showed 0 assigned, 0 completed and 0 covered at the verification time. These operational checks establish the assignment behavior; they are not human ratings.

## Constructive feedback beyond Must Cover · November 21, 2026

Seoyeon · OpenAI Codex, GPT-6 · Feedback review and brainstorming

User request, verbatim

```text
Also i feel like the current feedback doesnt explore more on the presentation than the must cover and the current slides. How could we make feedback give info that adds to the presentation rather than reiterate whats weritten on slides in a different context and better slide feedback? lets brainstorm.&#x20;

First evaluate how the current system gives feedback,&#x20;
then evaluate ideas so that not much hallucination happens yet the feedback is more consturctive and really adds to the presentation
```

Codex checked the compact Nitoryu prompt, its slide and whole-talk inputs, the rubric and the card order against the November 21 Azure verification record. The slide grader receives Must Cover and omits the existing Go Deeper connections and questions. A valid speech citation establishes what was said. The server can retain a coaching suggestion even when its cited speech IDs have been discarded.

- The prompt, input pipeline, coaching limits and incremental grading module matched their recorded Azure hashes. The saved compact-format umbrella example asks for the setup and count. In the earlier Korean study bank, coverage was the first improvement for 23 of 24 scored weak or middle scripted passages across two decks. The bank used prompt 2. The November 21 compact example used prompt 3. These are synthetic rehearsals.
- Codex inspected the saved Seoul geography result and the rendered geography and riverside slides. The grader marked the geography objective covered and supplied two similar river-and-mountain examples. The deck’s Go Deeper cue connects the river to the recreational use shown later. Two of 15 study slides had any Go Deeper cue.
- The discussion proposes selecting one action that answers a listener’s question, offering slide edits tied to visible evidence, and using a cited note or reference for additions that need outside facts. Seoul’s river parks authority confirmed the musical fountain at Ttukseom as an example of an outside fact. [City facility description](https://hangang.seoul.go.kr/www/contents/859.do?mid=852)
- The proposed comparison uses blind feedback pairs, fact-by-fact support and a next-take revision. Product decisions and human evaluation are pending. Codex reviewed saved outputs without submitting a new rehearsal for grading.

Seoyeon’s follow-up, verbatim, November 21, 2026

```text
I think it should be automatic if theres a reliable source. If there isnt, ask the presenter a question.

I personally think ideas 1 and 3 are good improvements but 2 isnt cuz we dont get to see the full slide layout
```

- Seoyeon chose automatic, reliably sourced additions and a presenter question when the answer is unavailable. Seoyeon favored audience-focused speaking feedback and ruled out layout advice because the grader has limited visibility into the slide layout. This supersedes the earlier suggestion that presenters request external enrichment.
- Codex proposed using existing Go Deeper cues to find a question the rehearsal leaves open, checking the exact factual claim against a relevant passage, then offering one speaking line or asking for the missing detail. The suggested pilot compares the same rehearsal with supporting material, without it, and with the answer already spoken. These are proposed behaviors for discussion. Human testing of them is pending.

Seoyeon’s follow-up defining the next-take flow, verbatim, November 21, 2026

```text
**Feedback should help you prepare the next take without becoming another task to complete in the app.**



The flow can simply be:

- **Evidence is available:** suggest a useful line and show its supporting source.
- **Evidence is missing:** give a concrete rehearsal instruction, such as *“Make ‘faster’ specific: name the task and compare its before-and-after times.”*
- **The speaker already explained it:** don’t repeat the suggestion.
```

Seoyeon clarified that the presenter reads the feedback and applies it in the next rehearsal. A supported addition supplies a line to say and its source. A gap in the evidence calls for a concrete rehearsal instruction. When the talk already communicates the point, the coach omits the suggestion. This replaces the earlier question-and-answer proposal. Codex recorded the design decision in this entry. Implementation and evaluation remain future work.

Seoyeon’s follow-up requesting a comparison, verbatim, November 21, 2026

```text
Let's compare this new feedback technique with the old one not on app but just as outputs and let me see if theres truly a difference with the new feedback rules. Use the seoul presentaition sotored on my phone as the basis
```

The agent read the Seoul PDF from the Galaxy’s installed OutLoud v37 package and verified its SHA-256 against the seven-page study PDF. Android restricts direct access to the release app’s recording database. The comparison uses the study’s authored Korean rehearsals on the matching slides, with first-time visitors as the audience.

- Codex ran the shipped compact grader, the grader with the new coaching rules, and a coaching-only prompt outside the app on the same six content slides in two scripts. A control gave the original grader the same full script and five official source passages as the new rules on all six middle passages. The standalone coaching pass followed the observation that the first prompt revision still emphasized coverage. Each condition ran once on `openai/gpt-6-luna` at low reasoning. The local grader input used the PDF text and stored Must Cover cues. Unexported profile fields and timing measurements were empty.
- The baseline returned 16 improvement cards across the 12 passages. The first revision returned seven cards and cited no outside passage. The coaching-only pass produced eight lines, six with outside references, and four empty results. The new advice added sourced context to Seongsu and Euljiro. It also skipped the missing description of tteokbokki in the middle script, generalized one named stall’s preparation method in the strong script, and cited only one of the two slides needed for its river callback.
- In a separate constructed Han River passage, the coach gave the verified fountain location with the city passage, suggested removing the fountain when that passage was withheld, and omitted the card once the speaker gave the location. Codex kept the unedited outputs and marked the weak fallback instruction. All 48 successful provider calls together reported US$0.024933705. No personal recording was used and no product changes were made.
- The local comparison and raw prompts, inputs, model outputs and receipts are in `outputs/seoul-feedback-comparison-20261121/feedback.html` and `model-outputs.json` in the project workspace. Codex verified the displayed text, counts, source identifiers, local links, and responsive layouts at 390 and 1200 pixels. Official-source retrieval was manual for this experiment. Presenter preference and listener understanding have not been measured.

Seoyeon’s follow-up on coaching depth, verbatim, November 21, 2026

```text
I really like the new coaching only rules feedback were getting as its unique but the problem is for slides that have no new coaching only rules. feedback cant be empty. Also i would like more new coaching only rules feedback like info abour 빈대떡 should not be in the storn grehearsla. Our goal is to make a mid or bad presentation into a good one with the most amount of feedback
```

- Seoyeon wanted every slide to offer usable feedback and wanted deeper, well-supported coaching where it helps a weak or middle rehearsal. The strong market take already gives listeners a way to choose food. Codex continued the output comparison outside the app on all seven slides, including the opening, and all three authored Korean scripts. The model received the actual words from the full take without a weak, middle or strong label.
- The first diagnostic pass incorrectly proposed explaining who would choose 떡볶이 in the strong script. A transcript-only check recovered the speaker’s exact preference-and-choice sentence. A separate reading helped produce a specific strength on slides with no surviving change. Free-writing attempts sometimes repeated the slide or broadened a claim about one stall. Codex prepared 23 reusable Korean lines from the deck and nine official passages, including four additional official sources. The model chose applicable lines or wrote concrete rehearsal instructions. A separate control ran the earlier rule with the expanded source passages.
- On the weak, middle and strong takes the earlier rule returned 6, 4 and 4 changes. With the expanded references it returned 6, 5 and 4. The revised automatic version returned 15, 16 and 0 changes, plus a transcript-backed point to keep on each of the 21 passages. Weak Gwangjang received the correctly attributed Soonheenae example. Middle Gwangjang received a description of tteokbokki and a market-stall scene. The strong passage kept the choice-by-taste explanation. The released comparison keeps the older outputs accessible for inspection.
- The automatic pass sometimes repeated a park choice already in the middle take and underused official sources. Codex’s separately marked editorial pass produced 14 weak and 14 middle changes, incorporated further outside context and combined overlapping advice. The two views distinguish model selection from Codex’s edits. No presenter was recorded or tested and the mobile app and backend were unchanged.
- Local artifacts are `outputs/seoul-feedback-comparison-20261121/next-take.html` and `next-take-outputs.json`. The archive includes the prompts, inputs, source options, raw model outputs, editorial differences and receipts. Twelve earlier results were reused. The 132 new model calls, including discarded drafts and comparison controls, reported US$0.057359100. Codex checked the original PDF hash, 21 target-slide speech anchors and nonempty results, source identifiers and named subjects, the weak/middle/strong market regression, and the fallback for a slide with no captured speech. Agent-operated browser checks covered both views, every slide, links and transcript disclosures at 390 and 1200 pixels. Human acceptance and next-take improvement remain unmeasured.

Seoyeon’s follow-up requesting automatic research and review, verbatim, November 21, 2026

```text
Can we make the reviewed feedback happen automatically? I want it to find reliable sources on its own and skip things the speaker already explained. Let's try it again on the same Seoul presentation before changing the app.
```

- On November 21, 2026, Codex (GPT-6, with OpenRouter model `openai/gpt-6-luna` for the coach) ran an off-app trial against the same seven phone-matched Seoul slides and 21 authored Korean passages. Research and drafting received the PDF and spoken material without take-quality labels, prior feedback, prepared Korean lines or seed URLs. Codex set a Korean public-sector domain policy for this particular deck. The coach supplied seven initial queries and four follow-ups, the search adapter requested ranked eligible results, and 31 of 38 distinct URLs were retrieved. Forty scoped facts were retained for consideration.
- The first test treated the ability to order two menu items as sufficient when the third explanation had been removed. A later draft correctly identified covered items but repeated them in a combined sentence, and an identifier mismatch discarded a supported addition. Codex revised the per-item check, constrained citations to the available source IDs, and added an offline filter using the whole transcript, item-level evidence and the source-blind readings. The same filter ran across takes and controls. It suppresses surplus additions, trims repeated sentences, can select a scoped researched example for a merely named item, and anchors rehearsal instructions and strengths to actual speech. Published notes expose the pre-filter drafts.
- The resulting weak, middle and strong rehearsals received 12, 9 and 0 changes, respectively, with 21 transcript-anchored strengths. Seven changes cited an outside reference. Weak Gwangjang received a texture and preparation detail attributed to Seoul’s city magazine. The middle take got only the missing food definition and the market-stall scene. The strong take kept its ordering guidance. Removing the strong take’s tteokbokki explanation produced just the missing definition. Moving it to the next slide produced only a direction to move the existing line. With outside evidence withheld on the river slide, the system gave an instruction to name a visibly identifiable feature, although a separate deck-based suggestion still echoed the two park names.
- Once the automatic outputs were frozen, Codex scored the 28 earlier reviewed edits locally on listener benefit and specificity. Seven were fully recovered, ten partly recovered and eleven missed. Among the missed opportunities were a named factory conversion on the middle Seongsu slide and historical context for Euljiro. These editorial comparisons were made by Codex. Automatic approval review had declined the optional external scoring call because it would send reviewed text to the model provider. The locally performed comparison completed that step without sending the material for separate scoring.
- Codex verified the original PDF digest, identical transcripts, all 21 output digests, every cited external passage against its fetched page, nonempty quote-anchored strengths, all controls and comparator counts. Agent-operated checks in isolated Chrome validated the 21 pairs against the evidence archive, both navigation directions and responsive behavior at 390 and 1200 pixels. The 325 unique provider receipts, including exploratory drafts and controls, reported US$0.228791470 in total. Web search ran through the session’s search tool. Artifacts are `outputs/seoul-feedback-comparison-20261121/auto-research/index.html` and `evidence.json`. The rules were tuned on this deck. No app/backend change, human rating, personal recording or next-take outcome was part of the trial.

Seoyeon’s follow-up on missed edits, verbatim, November 21, 2026

```text
Can we get the coach to catch more of those 11 missed edits, like explaining why the old factory in Seongsu matters? Try it again on the same Seoul presentation and show me what changes for the weak and mid takes before we change the app.
```

- On November 21, 2026, Codex (GPT-6) tested the same seven-slide Seoul PDF and the original 14 authored weak/middle passages outside the app, using the same `openai/gpt-6-luna` coaching model as the preceding trial. The new study asked the coach to identify the difference between a description and what it allows a visitor to understand or choose, and to consider concrete examples, editing out asides, and links between stops. The coach did not receive the earlier reviewed edits, rehearsal labels, judgments or previous automatic feedback. The reference criteria were known during same-deck development.
- The initial reader found a gap on middle Seongsu but requested no public source for it. An independently commissioned search step generated 10 public queries, with the first five eligible ranked results per query across Korean government and official tourism domains. It opened 38 of 49 distinct pages, yielding 59 candidate facts. A source-ownership check removed the mixed-contributor city news portal from the final reference library, leaving 45 fresh candidates alongside eligible references from the earlier automated search. A speech-only reader corrected an early diagnostic mistake about something written on the market slide. The writer and final checker initially disagreed over whether a named factory conversion was redundant. The revised process separated novelty from empirical support, checked known takeaways against the full transcript, and required a source to support the exact named site. A deterministic output check also removed a duplicate skyline cue, a conflicting cut and a repeated example on the positive control.
- The released results provided 14 weak and 16 middle changes, compared with 12 and 9 in the previous automatic run. Every passage has a local strength. Weak Seongsu received a sourced example of Daelim Warehouse and a specific cut to the window-seat aside. Middle Seongsu received the separate named example, the retained material and the space’s use for exhibitions and fashion shows, plus a reason to choose the café neighborhood. With outside passages withheld, only a deck-grounded explanation and a rehearsal instruction remained. Adding a different verified factory example, a physical clue and the visitor payoff to the middle script left only a strength. In the weak market take, the coach lost the earlier definitions for two foods. Both Euljiro takes still missed the trades’ postwar history, and a suggested night visit in the middle opening omitted the seasonal special-opening qualification in the source.
- In a local post-freeze editorial comparison, Codex judged five of the 11 previous misses fully recovered, two partly recovered and four still missed. Of the 17 other reference edits, one improved, 14 kept their rating and two weakened. All 28 reference judgments, all hashes and transcript anchors, the exact cited public passages and both controls were reconciled. Agent-operated Chrome checks at 390 and 1200 pixels verified all 14 side-by-side panels, both controls, the 11-row scorecard and local navigation. The 185 new provider calls, including exploratory passes and controls, reported US$0.255023255. Search was through the session’s public search tool. The compared outputs and audit are in `outputs/seoul-feedback-comparison-20261121/meaning-check/index.html` and `evidence.json`. No app or backend changes, personal voice recording, human test or new-deck validation were part of the experiment.

Seoyeon’s questions on time and cost, verbatim, November 21, 2026

```json
[
  "we dont have to include every feedback we just need enough helpful feedback. So far i feel like this new system is way better than the previous. How much more time is it taking thatn the previous original system? "
]
```

```text
also cost
```

- Seoyeon prioritized enough useful coaching for the next take. On November 21, 2026, Codex (GPT-6) timed the original Must Cover grader and the full reviewed coach off-app, using the same seven-slide Seoul deck, the same authored middle-take transcript and the same provider model. Both arms generated fresh feedback. Public sources were already available. The original ran six content-slide checks and one whole-talk grade in parallel. It finished in 9.245 seconds across seven requests and cost US$0.004196950. The complete coaching review finished in 159.127 seconds across 56 requests and cost US$0.091538835. The observed difference was 149.882 seconds and US$0.087341885 per take. The arms used their original reasoning settings.
- All seven first checked drafts were ready at 95.597 seconds. Their 30 requests cost US$0.052907645, including retries. The Seongsu draft already used a Seoul Tourism Organization source to connect Café Onion’s retained factory name with the reason to visit. The early checkpoint came from the full run. Its quality across the deck has yet to be rated. The earlier weak and middle full reviews cost US$0.089356725 and US$0.093603190 with sources available. The preceding shared source refresh cost US$0.020777350 in model charges and took 49.447 seconds for page retrieval and screening alone. Web-search fees and duration, transcription, service queues, hosting and first-deck research from an empty library were outside these measurements.
- Agent-operated verification matched the original six slide payloads and the authored transcripts to the Seoul comparison, checked that all seven original jobs scored, checked all seven final coaching outputs, and reconciled unique provider receipts and checkpoint completion times. One middle take was timed, with no app changes or human tests. The measurement and supporting receipts are in `outputs/seoul-feedback-comparison-20261121/meaning-check/timing-cost.json`.

Seoyeon’s request to compare the two stopping points, verbatim, November 21, 2026

```text
Can we compare the first checked draft and the full review side by side on the weak and mid Seoul takes? I want to see which useful edits we’d lose by stopping early and whether they’re worth the extra time and cost before we change the app.
```

- On November 21, 2026, Codex (GPT-6) compared both checkpoints within each generation. It reused the timed middle run and ran the authored weak script once on the same seven-slide Seoul deck, public source library and coaching model. For the weak take, the first checked draft took 94.655 seconds and cost US$0.048587820. Full review took 141.328 seconds and cost US$0.089535110. The extra wait was 46.673 seconds. The 25 later-stage requests cost US$0.040947290 and could overlap early work on other slides. The middle take’s corresponding difference was 63.530 seconds and US$0.038631190 across 26 additional requests. Only the weak run incurred new coaching charges in this comparison. Timings use all seven slides, a ready transcript and cached sources.
- In a local editorial reading, Codex found a later edit worth rehearsing on five weak slides and three middle slides. One additional middle slide benefited mainly from replacing the fountain citation with the park operator’s page. Weak Seongsu gained a named warehouse conversion and its present cultural use. The middle draft already had Café Onion and the old factory name. Weak Gwangjang gained two missing food definitions, while the middle version gained a sourced food pairing without repeating definitions the speaker had given. The full weak opening lost the listener’s invitation to choose a stop, and the full middle river slide lost its transition to Euljiro. Three timed first drafts used the mixed-contributor city portal for at least one claim. Those claims were checked against the trial’s source criteria and the available alternatives. The earlier paired outputs remained accessible for all 14 cases, including the earlier middle Seongsu run that needed the later review to supply a named example. Selective rereview is a proposed experiment. Human preference and next-take outcomes remain unmeasured.
- The off-app reader preserves each version’s Korean coaching, the speaker’s exact words, the shared strength, source links, and editorial judgments. Codex reconciled the original PDF digest, all 14 scripts, both checkpoints of the timed and earlier generations, 22 cited public facts against archived passages, and 216 unique provider receipts across those generations. Agent-operated headless Chrome checks at 390 and 1200 pixels verified all 28 pairs, transcript text, anchors, strengths, local navigation, links and responsive columns. The report and data are `outputs/seoul-feedback-comparison-20261121/meaning-check/checkpoints/index.html` and `evidence.json`. The application and backend received no changes.

Seoyeon’s latency priority and target, verbatim, November 21, 2026

```json
[
  "cost is not the problem its time taken to generate good feedback. In the original version it used to tak eabout 9 seconds. increasing it to 2 min 40 seconds is a big increase. "
]
```

```text
doesnt have to be 9 seconds but 2 minutes close to 3 is too long
```

```text
aim for minute to minute 30
```

- On November 21, 2026, Seoyeon chose generation latency as the priority and set a target of one minute to one minute and a half. Codex (GPT-6) used the same phone-matched seven-slide PDF, authored weak and middle Korean scripts, provider model and stored public references. The earlier complete coach took 141.328 and 159.127 seconds on those takes. Removing the later review still left 94.655 and 95.597 seconds of waiting. The previous pipeline ran seven or eight dependent model stages on each slide.
- The off-app tests compared four designs, each with two fresh runs per take and three separate controls. The first two-pass shortcut finished in 20.1–51.3 seconds but missed the named Seongsu case in the weak take and repeated a food definition in the middle take. Separate transcript and source editors restored the named example but accepted conflicting exact fountain hours. A broad final editor removed the precise hours, also stripped useful supported examples, and reached 91.564 seconds when one source check retried. At 90 seconds in that diagnostic, six slides had completed and the seventh already had a deck-supported cycling cue.
- The final design ran the transcript and source editors independently and used a reviewer to reconcile their work. A final checker required a stated defect to change a suggestion, an actual spoken quote for already-explained material, and source identifiers for factual objections. The measured first-edit and full-deck times were 37.032 / 59.132 and 33.159 / 66.326 seconds for the weak take, and 39.161 / 62.363 and 48.638 / 58.201 seconds for the middle take. All 28 final slide results were fully checked when released. An 89-second publication timer was exercised in a separate forced-delay test. It exposed an anchored strength and a previously checked deck-based line while an outside-source claim was still pending. None of the four final live runs required this fallback.
- Codex froze eight earlier listener benefits before making test calls and assessed the outputs after each generation. Each round fully retained four. Three were partial in round one and one was partial in round two. Both weak runs retained Café Onion’s industrial traces and both middle runs retained Daelim Warehouse’s reuse for culture. Only the middle repeat recovered the postwar reason for Euljiro’s shops. The strong market control still received unnecessary 빈대떡 and 김밥 details even though the transcript editor correctly identified that all three foods were explained. One middle run repeated the pancake definition. The withheld-source control offered deck-based feedback and a concrete cut. The first weak skyline result’s compass-direction modifier was not explicitly supported by its cited passages.
- Agent-operated checks reconciled original PDF and transcript identity, all source and spoken anchors, both generation checkpoints and final publication times, the four complete releases, and 407 unique provider receipts across all four design tests and controls (US$0.391179330). The local checks also exercised the deadline, duplicate handling, Korean sentence identifiers, quotation requirements and withholding an unresolved factual claim. The analysis uses one deck and local editorial judgment. The stopwatch starts with the transcript and verified references available. Cold research, phone transcription, production queues, user ratings and recording-stop-to-screen latency were outside it. Artifacts are `outputs/seoul-feedback-comparison-20261121/meaning-check/latency-trial/report.md` and `evidence.json`. The mobile app and backend received no changes.

Seoyeon’s follow-up, verbatim, November 21, 2026 · Codex desktop, GPT-6

```text
Can we try the Seoul takes again with a rule to skip things the speaker already explained, like 빈대떡 in the strong take? I want to see if the weak and mid takes still get useful edits within 60–90 seconds before we change the app.
```

The external timing run initially stopped at automatic approval review. After the text payload and destination were identified, Seoyeon explicitly approved sending the authored scripts, extracted slide text, public source excerpts, and draft feedback to OpenRouter using `openai/gpt-6-luna` for six timed off-app runs. Seoyeon’s response, verbatim

```text
Approve the OpenRouter runs
```

- Codex tested a general rule in the off-app harness. A source-blind reader of the entire take recorded already-answered items and open listener questions. Each correction had to answer one of those questions. The rule allowed an anchored strength on a fully explained slide. Source eligibility, model, verified public passages, authored Korean takes and seven-request concurrency matched the preceding faster trial. No named food, expected answer or prior grade was supplied as a new coaching rule.
- Six fresh seven-slide generations completed. Times were 65.003 and 126.791 seconds for weak, 52.160 and 62.384 for mid, and 27.024 and 26.786 for strong. The weak repeat released five complete slides at 89.005 seconds. Seongsu and Euljiro were still pending after review retries, finishing at 95.837 and 126.791 seconds. Three of the four weak/mid decks finished within 90 seconds. These are times from prepared scripts and references, excluding new-deck research, speech transcription and the phone interface.
- Both strong market outputs were strength-only. The rule withheld suggestions for mustard sauce from both source-editor passes and additional 빈대떡 texture on the repeat. Both mid runs explained only the missing 떡볶이. Both weak runs explained all three foods and eventually supplied a supported industrial-conversion example on Seongsu. Both mid runs suppressed a relevant Daelim Warehouse example even though it had been found in the sources. Each strong deck returned seven specific strengths and no corrections.
- The same eight earlier opportunities received editorial review. Two survived in full in round one and three in round two, compared with four in both rounds of the previous faster coach. Within 90 seconds, two survived in full in each round. Some literal quote checks discarded otherwise matching text surrounded by quotation marks. These outcomes were assessed by Codex, with no human quality scores. A local delayed-response replay withheld unverified edits at the cutoff and returned them after verification.
- Verification matched the PDF digest, full-take inputs, eligible source passages and each displayed result to the stored decisions, including actual publication states and 147 unique provider receipts totalling US$0.139956050. The local unit checks covered source isolation, evidence from a different slide, empty need lists, unsupported claims and mixed edits. The readable outputs and raw decisions are in `outputs/seoul-feedback-comparison-20261121/meaning-check/skip-explained/report.md` and `evidence.json`. All work stayed outside the app.

Seoyeon’s follow-up, verbatim, November 21, 2026 · Codex desktop, GPT-6

```text
Can we try skipping only the specific thing the speaker already explained? I want to see if the mid take gets why Seongsu matters, the strong take skips 빈대떡, and what’s ready on the weak and mid takes by 90 seconds.
```

- Codex ran the same three authored Korean takes twice each outside the app, with the same phone-matched PDF, verified reference set, OpenRouter model, seven-request ceiling and 89-second publication timer. The transcript reader recorded the specific questions already answered. A sourced, materially different cause or consequence could qualify with a quotation from the actual speech and from an eligible reference. The checker also accepted typographic quote wrappers around an otherwise exact excerpt. The generation prompts did not name the target food, neighborhood or expected answer.
- The first mid Seongsu result at 64.808 seconds explained manufacturing decline and the continued coexistence of workshops and cultural businesses. The repeat at 87.831 seconds gave only the atmosphere and visitor-choice point. Its source editor had drafted the stronger Daelim Warehouse cultural-use example, but did not identify its separate question. The reviewer agreed it was useful while assigning no question, and that candidate was filtered before publication. Both strong market outputs gave a specific strength and zero corrections, at 36.199 and 33.190 seconds. Both mid market outputs explained only 떡볶이.
- Every weak and mid run had some checked feedback on six of seven slides at 90 seconds. Weak 1 had corrections on four slides, two final strengths and Euljiro pending. Weak 2 had six slides with corrections and Han River pending. Mid 1 had five with corrections, one final strength and Euljiro pending. Mid 2 had four with corrections, two available strengths with edits still under review, and Han River pending. The captured publication states matched the exact 90-second reconstruction. None finished all seven by 90 seconds, compared with three of four in the prior trial. Mid 1 finished at 115.016 seconds. In the other three runs the missing slide never cleared its final check before the run stopped. All four missing-slide reviewers exhausted the initial 3,900-token output allowance and tried again.
- Codex matched input fingerprints and the PDF digest against the prior experiment and reproduced the displayed decisions for all 39 completed slide results out of 42. The audit reconciled 161 unique provider receipts totalling US$0.205471230. Local checks covered semantic-question permissions, literal transcript and source evidence, mixed edits, exact cutoff boundaries, and a delayed final check with zero provider traffic. Evaluations were editorial, with no human ratings or new phone test. Timing starts with the script and sources ready. Results and supporting passages are in `outputs/seoul-feedback-comparison-20261121/meaning-check/specific-question/report.md` and `evidence.json`. No application code or deployment changed.

Seoyeon’s report request, verbatim, November 21, 2026 · Codex desktop, GPT-6

```text
Make a branch called /seoyeon/ai-feedback-improved-feedback-methodology.&#x20;

Write a report about it on a .md file so we can com eback to it.&#x20;

WReport every thing we've done every metric and pros and cons of each metric.
```

- On November 21, 2026, Codex (GPT-6) compiled one retrospective from the saved Seoul experiments for Seoyeon. Git rejected the requested leading slash. Codex created `seoyeon/ai-feedback-improved-feedback-methodology` from the refreshed `origin/main` at `1d7fec8` in an isolated worktree and saved `docs/testing/evidence/seoul-feedback-methodology-2026-11-21.md` as local commit `54b6868`. The primary worktree stayed on its existing branch.
- The report follows the original grader, the separated coach, prepared lines, automatic research, meaning review, paired drafts, four faster designs and both skip rules. It records the advantages and limitations of each measure, the 28 editorial comparisons, eight later quality targets, individual timings and charges, and the weak/mid release states. Across the nine Seoul experiment archives the deduplicated ledger contains 1,522 provider receipts for US$1.487985035. Input/output totals were 5,126,239 / 1,924,291 tokens, using the matched raw capture for token counts on the fresh weak timing run. The original two-deck study charges are reported separately.
- Agent-operated documentation checks reconciled the source PDF and nine archive fingerprints, Markdown tables, six section links, four versioned link targets, seven public URLs against saved source records, all 28 latency rows, and the 28 cells from the latest 90-second cutoff. Git verified that the commit contains only the reviewed report, the branch worktree is clean and the diff passes its whitespace check. The report reused existing runs. No new provider generation, recording, human rating, app build, deployment or remote push was performed for this documentation task.

## Bilingual Android integration carried into Iteration 5 · 2026-11-20 to 2026-11-21

The November 19 kickoff assigned Seoyeon the language integration. The November 20 test install and November 21 Nitoryu work were logged during the Iteration 4 handoff. Their prompts are grouped here with the integration delivered in Iteration 5. Seoyeon requested the English/Korean switch, preserved quotations and scores, and selected Seoul as the sole bundled deck. Codex tested the language switch on the Galaxy and opened all seven Seoul slides offline on a fresh emulator. The team merged the integration on November 23. [Kickoff decision](../../../meetings/2026-11-19-iteration-5-kickoff.md) · [Original Iteration 4 log](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/c84a4300e710fbd9d48f34ae17ac10db67f2b817/docs/ai-collaboration/prompt-logs/seoyeon/iteration-4.md) · [PR #64](https://github.com/snuhcs-course/swpp-2026-project-team-07/pull/64)

**Install the baseline · 2026-11-20 · Codex**

~~~text
Install on connected phone the app version from this branch [https://github.com/snuhcs-course/swpp-2026-project-team-07/tree/codex/smooth-open-language-toggle_hikarimono](https://github.com/snuhcs-course/swpp-2026-project-team-07/tree/codex/smooth-open-language-toggle_hikarimono)
~~~

**Build and test the bilingual app · 2026-11-20 · Codex**

~~~text
Let's implement a new version of the app where the app language changes based on the tap of the upper most left corner flag button.&#x20;

When app language changes all labels language has to change open -> 열기
Feedback cues and QA have to be in the user selected language despite the slides being in a different language, or the recorded transcription being in another language.&#x20;
if user rehearses english presentation in english but app language is in korean cues, feedback and qa should display korean ver.&#x20;

We will know its complete when users can receive ai feedback features, cues, and qa in their selected lanaguage in an app interface with labels in their selected language and language change must be smooth.&#x20;

for cases such as user uses english at first to generate feedback and q&a then changes app lanaguege to korean, feedbback qa and cues must maintain same content but just language change.&#x20;
~~~

Selected answer

~~~text
1 and also if feedback says you should say this then that this should be in english
~~~

Selected answer

~~~text
Translate on first use
~~~

Selected answer

~~~text
Test APK first (Recommended)
~~~

~~~text
where is it being saved? also app version should be initially absed on this branch [https://github.com/snuhcs-course/swpp-2026-project-team-07/tree/codex/smooth-open-language-toggle_hikarimono](https://github.com/snuhcs-course/swpp-2026-project-team-07/tree/codex/smooth-open-language-toggle_hikarimono) hence i was thinking we could branch off it cuz friend is applying other ui fixes to the same branch
~~~

Approved plan

~~~text
PLEASE IMPLEMENT THIS PLAN:
# Bilingual OutLoud test APK

**The bilingual version is currently saved as a plan in this chat.** The [APK already on disk]([local path redacted]) is the earlier flag-button build.

## Branch and save locations

Create **`app-language-switching backend` directly from your friend’s branch**. I verified its current GitHub tip is `90b4ce7`. At implementation time, fetch the latest tip so any UI fixes your friend has already pushed are included. They can keep working on their branch. Before building the test APK, merge any newer fixes into our feature branch and retest the affected screens. [Base branch on GitHub](https://github.com/snuhcs-course/swpp-2026-project-team-07/tree/codex/smooth-open-language-toggle_hikarimono)

| Item | Planned location |
|---|---|
| Source code | `[local path redacted]` |
| Installable test APK | `[local path redacted]` |
| User’s language choice | On the phone, in the existing `outloud.db` SQLite database under `settings.languagePreference` |
| AI translations | Cached on the phone and in the development backend’s PostgreSQL database by saved result, revision, and language |

## App behavior

- The upper-left flag switches every app-owned label immediately, including **Open → 열기**, gesture hints, dialogs, and accessibility labels. Preserve the selected deck, slide, and question.
- Translate feedback, cues, Q&A questions, follow-ups, and answer evaluations on first use. Subsequent switches use the cached wording, including offline. Q&A read-aloud follows the displayed language.
- Keep scores, question IDs, answer recordings, and evidence timestamps attached to the original assessment. For an English rehearsal viewed in Korean, the explanation and **이렇게 말해 보세요** appear in Korean. The suggested sentence and exact transcript quotes stay in English.

## Acceptance

Install the APK over the previous flag build against the same development backend. Verify mixed slide and speech languages, then switch a completed rehearsal **English → Korean → English**. The original wording must return exactly, each answer must still play under its question, and switching must trigger zero transcription, grading, or question-generation calls. Also check phone-only Q&A history, rapid taps, restart, offline cache, and translation retry alongside the mobile, Django, and worker checks.
~~~

~~~text
add \
\
EXPO_PUBLIC_API_URL=https\://outloud-team07.koreacentral.cloudapp.azure.com/api\
EXPO_PUBLIC_REQUIRE_DEMO_CODE=1
to mobile/.env as cues and feedback are not working on phone
~~~

~~~json
["Translation unavailable in both english and korean versions individual slide feedback works fine. Q&A doesnt load . "]
~~~

Selected answer

~~~text
Deploy the bilingual backend to Azure
~~~

**Build and test the bilingual app · 2026-11-21 · Codex**

~~~text
Install this branch on phone  [https://github.com/snuhcs-course/swpp-2026-project-team-07/tree/nitoryu](https://github.com/snuhcs-course/swpp-2026-project-team-07/tree/nitoryu)
this is the new ui we have to apply the langauge changes to. First let's check whats change and apply accordingly
~~~

Selected answer

~~~text
Also deploy nitoryu’s new feedback format to Azure
~~~

~~~text
INstall the nitoryu branch as well on the phone i want to compare the two both on the phone
~~~

~~~json
["Can we make the translations instant? LIke if the app setting is in korean then there should be now waiting for englihs, or retries for translations. Because there are cases where translations fail hence user who chose korean is left with english cues. "]
~~~

Selected answer

~~~text
Yes, prefill and check my rehearsal
~~~

~~~text
Update looks good make pr with the new language support changes on the new nitoryu ui.&#x20;
put reviewer as injoon jun so this can be merged to main. Also add this version apk onto the repo as well
~~~

~~~json
["add on the apk as a default slide this seould presentation. This should be the sole presentation in the apk "]
~~~

**First-use translation choice · 2026-11-20 · ChatGPT**

~~~text
which option should i choose?
~~~

## Follow-ups on coaching quality, translation and the 90-second target · 2026-11-21

Seoyeon explored sourced additions to slide feedback, declined the proposed in-card interaction, and asked how to make switching the feedback language feel instant. In Codex, Seoyeon asked what counted as a recovered suggestion and whether every slide received useful feedback in 90 seconds. The agent checked the run results. Both strong takes had feedback on seven slides, while the weak and mid takes each had feedback on six. The prior entry records the experiment and timings.

**Coaching format and language switching · 2026-11-21 · ChatGPT**

~~~text
1 adn 3 * not 2
~~~

Earlier AI wording pasted into the question.

~~~text
I’d frame slide feedback around one question: **What could the presenter say here that would help this audience understand, decide, or remember something?** That fits the evidence OutLoud has about the spoken rehearsal. Judging the slide layout would require a fuller view than the grader gets.



I’d combine ideas 1 and 3 like this:

1. **Find one question the rehearsal leaves open.** Use the audience, transcript, and existing *Go Deeper* cues. Check whether the presenter answers it elsewhere in the talk. If they already do, a callback may help. If the point is already clear, the coach can move on.
2. **When a reliable source answers it, automatically suggest a line to say.** Show the source passage alongside the line. Reliability depends on the exact claim. A city parks guide can establish what’s at a park. An explanation for why a team’s prototype got faster needs evidence from that team’s experiment.
3. **When the evidence runs out, ask for the specific missing detail.** For a speaker who says *“Our pilot got faster,”* a useful question is *“What task did you time, and how long did that same task take before and after?”* Answering that gives the presenter material they can use immediately.

On the **Seoul river slide**, the speaker already names two parks. A first-time visitor still lacks a reason to choose one. OutLoud could automatically suggest, *“If you’d like a landmark to walk toward, Ttukseom has a musical fountain by the waterfront stage.”* That adds a detail the audience can use, and the presenter can inspect exactly where it came from. [Seoul’s river parks guide](https://hangang.seoul.go.kr/www/contents/859.do?mid=852)



I’d keep these additions optional for scoring. I’d also test the behavior with the same rehearsal three ways. Supplying evidence should produce a sourced line. Removing it should produce a focused question. Adding the answer to the speech itself should make the redundant suggestion disappear.



When OutLoud asks that question, would you want to **answer it directly in the feedback card and get a suggested line for your next take**?



what does answeing right in the feedback card mean?
~~~

~~~text
i dont like that idea
~~~

~~~text
**in apps that have language change inside the app how do they make it so oit looks instantaneus?&#x20;**
~~~

~~~text
I think the problem with outloud is that when feedback is generated in one language then if language is switched there is a time where the feedback has to be translated hence theres a small waiting time
~~~

**Examples of recovered feedback · 2026-11-21 · Codex**

~~~text
give example what does this mean
~~~

**Feedback quality under a time limit · 2026-11-21 · Codex**

~~~text
what affects feedback quality when time is a constraint? why is it weak what ware we trying to do here right now?
~~~

**Slide coverage at 90 seconds · 2026-11-21 · Codex**

~~~text
Does this mean that in the 90 second time limit each slide got a useful feedback for all 3 types of scripts?
~~~

## Install the team-signed build 40 on the Galaxy · 2026-11-23

The installed build 37 and the new build had different signing certificates, so Android rejected an in-place upgrade. Seoyeon authorized erasing the local app data. Codex installed build 40 on the connected Galaxy, matched the installed APK to the release checksum and verified that the app launched. [Build 40](https://github.com/snuhcs-course/swpp-2026-project-team-07/releases/tag/outloud-onestore-v40-20261122)

**2026-11-23 · Codex**

~~~json
["Install the most recent apk to the connected phone "]
~~~

~~~text
Yes, uninstall build 37 and install build 40. It’s okay to erase OutLoud’s local data.
~~~

## Public ONE Store build, signing handoff and cue recovery · 2026-11-24 to 2026-11-25

Seoyeon requested code-free onboarding, separate user histories and a $50 total public AI budget. Codex implemented the public service on the existing Azure VM, with opt-in uploads and 30-day inactivity cleanup. It checked provider-backed rehearsal features, fixed cue recovery and tested installation isolation. A follow-up clarified that the seven-slide refresh check ran on a headless Android emulator and the 12-slide response was initially checked by the mobile parser on the host. The later release checks also exercised a physical Galaxy. Seoyeon prepared build 42 for the team signer. Injoon handled the later signed build 88. [PR #70](https://github.com/snuhcs-course/swpp-2026-project-team-07/pull/70) · [Build 88 handoff](https://github.com/snuhcs-course/swpp-2026-project-team-07/pull/71)

**Public onboarding, funding and cue checks · 2026-11-24 · Codex**

~~~text
CURRENT SITUATION:
1\. The current server works for testers. It runs real AI on Azure, but it requires a demo code and uses a shared workspace for recordings and slides.\
2\. The public app needs live AI from a fresh install. ONE Store rejected the previous build as test-only. Removing the code screen leaves new users without access to the current server.\
3\. We can reuse the Azure machine. If it has enough capacity, we can run a second OutLoud service on it. The public app would connect automatically, and the new service would have its own database and file storage to keep the demo workspace private.\
4\. The blocker is deployment access. The setup is prepared. We need someone with access to deploy it and configure the AI keys. Then we can test transcription, scoring, and Q&A on the signed store build before resubmitting.

GOAL:
no more tester code we need to put this app on ONE store and no tester code, upload tester free version on github so teammate can post on one store.&#x20;

First of all is it safe to put on one store meaining are pepl gonna steal our tokens? Alsdo check app for possible prompt injection and take proper caution
~~~

Selected answer

~~~text
Users of one store should be able to freely use app as its intended
~~~

Selected answer

~~~text
$50 limit
~~~

Selected answer

~~~text
$50 total (Recommended)
~~~

~~~text
Please implement the plan.
~~~

Selected answer

~~~text
We've never signed apk just post them on git,  keys are not ours provided by tas
~~~

**Public onboarding, funding and cue checks · 2026-11-25 · Codex**

~~~text
can't we just sign it ourselves and just turn public ai on without ta authorization they are monitoring it themselve
~~~

~~~json
["elevne labs key is personal so dont worry "]
~~~

~~~text
just check if scribe transcribes well then check if the app works well so it can be put on one store
~~~

~~~text
make sure all ai features are working on server nothing local on this mac
~~~

~~~text
The intended handoff is a signed APK that my friend downloads and uploads through his ONE Store account. Finish connecting the public backend, fix registration and privacy-page access, configure the server-side AI keys with the $50 total cap, and test a fresh install and full rehearsal. Then provide the APK download link. Tell me exactly what you need from me if anything is blocked. i have phone connected
~~~

Selected answer

~~~text
release key teammate has it lets jsut set up the app in such wasy that he will only need to put his key and uplaod it menaing app's fetures all have to work
~~~

Selected answer

~~~text
I explicitly authorize using Team 07’s existing course OpenRouter key for public ONE Store users through the course beta, with the $50 cap on OutLoud’s public requests.
~~~

~~~text
apparentky ai cues are not working on friend's device what could be the reason
~~~

Selected answer

~~~text
no cues generated
~~~

~~~json
["i dont understand why this is proving to be a difficult task to you we were literally just had to remove the tester code input screen and just let users freely use the app without a tester code. Evwverything else should've stayed the same. "]
~~~

~~~text
apart from seperating between users
~~~

Annotation

~~~text
i thought this was what u did from the start
~~~

~~~json
["dont worry about costs or moeny just make sure it works fully "]
~~~

Annotation

~~~text
Does this mean that different phones = different users? so even tho its the same slide they get seperate feedback. this is what i want
~~~

~~~text
what exactly changed? what did you change
~~~

~~~text
where was it uploaded?
~~~

**Signing and handing off the APK · 2026-11-24 · ChatGPT**

Earlier AI wording pasted into the question.

~~~text
confirmed SSH access to the Azure VM. Where does Team 07 normally sign the ONE Store APK, and who can provision dedicated capped OpenRouter and ElevenLabs keys? A signing workflow, local keystore path, or operator name is enough. Please keep keys and passwords out of chat.
whats it asking?
~~~

**Signing and handing off the APK · 2026-11-25 · ChatGPT**

Earlier AI wording pasted into the question.

~~~text
**Hold the ONE Store submission.** Fresh-install registration and the privacy page both returned `401 Unauthorized` at the public store URL. The separate store service is healthy, but its provider keys are unset. The remaining release check is to connect that service, configure its server-side keys under the $50 cap, and repeat one rehearsal on the Team 07-signed APK. [Build 42 signing handoff]([private draft link redacted])

what does this mean i dont understnad why we cant make a version so that my friend can download and post it on one store with his account
~~~

Earlier AI wording pasted into the question.

~~~text
Build 41 used Team 07’s release key. While I connect Azure, can you point me to the team’s private signing workflow or keystore path, or have the key holder sign the exact [build 42 draft APK]([private draft link redacted]) and provide a private file path or GitHub link? Keep the keystore and its password out of chat.

how do i find this?
~~~

~~~text
whats a build key?
~~~

~~~text
ii think we have a team stampl but idk where or what it is
~~~

**Which Android checks ran · 2026-11-25 · Codex**

~~~text
how are you testing on android w/o any phone connected or emulator open?
~~~

**Why the public service was separate · 2026-11-25 · Codex**

~~~text
I still dont understand why we made an entirely new server space for the one store instead of just changing the existing tester one
~~~

## Share Azure resource-group access with a teammate · 2026-11-25

Seoyeon chose the recipient and requested a corrected invitation after the teammate encountered a directory error. Codex confirmed the resource-group role, reissued the guest invitation with the SNU directory selected, and read back its pending acceptance. A successful sign-in by the teammate was not recorded.

**Invite the teammate · 2026-11-25 · Codex**

~~~json
["how could i share server settings and ownership with teammates "]
~~~

~~~text
share to this account [email redacted]
~~~

~~~text
shared teammate getting this
~~~

~~~text
can you resend the invite to [email redacted] with the correct SNU link
~~~

**Guest sign-in · 2026-11-25 · Codex**

~~~text
does this mean he has to sign up with snu email?
~~~

## Beta server recovery and AI cost estimates · 2026-11-25

Seoyeon asked for an operational answer grounded in earlier paid runs, including long presentations. Codex used the available usage records to estimate beta costs and described VM recovery, tester communication, and offline recording. The recovery lead and backup were proposed, and the historical run costs were used as estimates for future use.

**2026-11-25 · Codex**

~~~text
Answer these questions from what we have&#x20;

Server operation and failover plan: If your server goes down during the beta\
week, who will restore it and how, and how will you notify testers? Teams using an\
LLM API should also share the expected cost and rate limits for the week.
~~~

~~~json
["just give me the asnwers in codex "]
~~~

~~~text
didnt we collect costs before with actual presentations and recordings?
~~~

~~~text
also base the expected cost on the long presenations we tested as well
~~~

~~~text
ok summarize this info into a general answer
~~~

## Team records page, downloads and synthetic test data · 2026-11-25

Seoyeon specified a team-only page that reads both deployments, shows the saved coaching alongside recordings, and exports each selected row into its own folder. Codex checked read-only access and the exports. Seoyeon inspected the cleanup candidates and chose which synthetic records to remove. The agent checked that removed records were unavailable and that the retained files were still accessible. Personal recordings, contacts and credentials are omitted.

**2026-11-25 · Codex**

~~~text
Do we collect user's presentations and recordings?
~~~

~~~text
like can i see other people's saves and shit
~~~

~~~text
arent we server admins?
~~~

~~~text
how about scores and the generated cues, feedback and q&as
~~~

~~~text
where are they saved which db?
~~~

~~~json
["how can i access this database, also does it also track users "]
~~~

~~~text
no i actually want to see the data  not this
~~~

~~~json
["like i want to see all the recordings presentations that went thru the server "]
~~~

Selected answer

~~~text
Download all retained PDFs and audio to a private folder on this Mac, with temporary SSH access
~~~

~~~text
From when was this saved like what version.? what happened to all the previous version recordings that were runned in this server.&#x20;

i would like to make a html page put it on the server that dispays all of these records so my rteam can access the data. It should present all of this: date, Presentation name, user, recording, transcriptions, ai feedback, ai cues, q&a, pdf&#x20;
~~~

~~~text
cuz rn im not seeing any of the feedback generated content
~~~

Selected answer

~~~text
one login account for all team 07 members. We should also be able to download entire rows of data. and the download should provide unique folder to each row
~~~

~~~json
["also the database should update everytime new recording pass thru the server "]
~~~

~~~text
change pw to [password redacted]
~~~

~~~json
["Filter thru the data and delete all synthetic slide instances first name them before deleting "]
~~~

~~~text
delete the 37 recommended and the ones with no recording also delete any that says audit pilot or library
~~~

~~~text
delete all the slides that start with SYNTHETIC
~~~

Selected answer

~~~text
Delete this title and its two recordings too.
~~~

## Reconcile the team project schedule · 2026-11-25

Codex checked the schedule against dated PRs, the kickoff notes and Cycle 2 records. It added 27 tasks and revised 18 across Iterations 4 and 5. The 71 new planned hours were retrospective estimates. The agent read back the dates, contributor fields, statuses and 232 summary formulas.

**2026-11-25 · Codex**

~~~text
Update google sheet scheudle w all the work so far
~~~

## Beta testing plan, telemetry and in-app bug reporting · 2026-11-29 to 2026-11-30

Seoyeon narrowed the formatting request, kept the original telemetry columns, requested interviews and a bilingual bug form, and chose a design-only review for the full user-action timeline. Codex updated the plan, verified the published form and its optional screenshot upload, and implemented the top-right reporting button. Agent checks covered a physical Galaxy and an emulator recording. Seoyeon tested the QA build and approved publication. Codex published the build 89 QA installer and unsigned store package, then checked the assets and CI. The plan records daily form review, GitHub issue tracking and a 0–2 grounding score. [PR #72](https://github.com/snuhcs-course/swpp-2026-project-team-07/pull/72) · [Build 89 prerelease](https://github.com/snuhcs-course/swpp-2026-project-team-07/releases/tag/outloud-beta-v89-20261129)

**Edit the plan and ship the reporting button · 2026-11-29 · Codex**

~~~text
[working document link redacted]

beuatify
~~~

~~~text
by this i mean just bold titles and subtitles
~~~

~~~text
bold the why it matters evidence etc, and also evaluate the beta testing plan with the requirements
~~~

~~~text
Evaluation resport give it to me here
~~~

~~~text
How coudl we track that in current outloud app?
~~~

~~~text
Can you update the telemetry table in the Google Doc with what build 88 already tracks and what we’ll ask testers to report manually?
~~~

~~~text
keep the metric definition and acalculation datas source columns also dont be like oh buyuild 8 8 says this etc
~~~

~~~text
I dont want no hyperlinks as well be clear thats the most importatnt thing
~~~

~~~text
now that the telemetry table is fixed, what else do we need to change in the beta testing plan to meet the requirements? tell me here
~~~

~~~text
Dont make change to 1 they changed the dates, give me ideas for 2 to 5
~~~

~~~text
How tester presents is entirely up to date hence this is not consistent reporting can be a method bu tnot finding the same bug
~~~

~~~text
add tester instructions and interviews,&#x20;

for testing ai quality we'll add real recordings and feedback ammazssed form our database to the same website we used last time (just add the link in the document and well change the website after submission) , for what i know there already is a consent check for the app i have connected phone download v88 and check for bug handling find a place we can place the bug button thats consistent everywhere in the app suggest it to me we'll route it to an external google form
~~~

~~~text
use multiple agents to work in parallel
~~~

~~~text
&#x20;google form is being made [private chat link redacted], add the link to the tester instructions, and put the bug report button in the top right like you suggested
~~~

~~~text
google form finsihed [working document link redacted]
~~~

~~~text
reinstall on phone let me test it
~~~

~~~text
nvm it works uplado new ver on git and make pr for this change
~~~

**Create and publish the bug form · 2026-11-29 · Codex**

~~~json
["Make a google form to recollect app bugs "]
~~~

Selected answer

~~~text
P{ut a place where users can place screenshots  and publish for anyone with link
~~~

**Daily triage and the grounding scale · 2026-11-29 · Codex**

~~~text
Theres only a few minutes left till submission in the betat testing plan document is there anything more to add or fix?
~~~

~~~text
woudlnt we be reviewing on google form as well?
~~~

~~~text
add 1 and 2
~~~

~~~text
and then its all good right?
~~~

**User-action timeline design · 2026-11-29 · Codex**

~~~text
does the server save timestamp for every action? or is it something we're gonna need to add? dont implement yet
~~~

~~~json
["I want server to trac for full timeline of user actions "]
~~~

Selected answer

~~~text
Keep it design-only for now
~~~

**Which APK to send to testers · 2026-11-30 · ChatGPT**

~~~text
whcihc do i have to send to ppl to test it out
~~~

## Consolidate the alpha tester worksheets · 2026-12-01

Codex analyzed three completed worksheets. Testers finished all 15 scenarios, 11 without help and four with difficulty. The analysis identified possible recording interruption at screen lock, inconsistent transcript and feedback readiness, and difficulty interpreting scores. These were tester reports. The agent checked the release source but did not reproduce the reported symptoms.

**2026-12-01 · Codex**

~~~text
[tester spreadsheet link redacted]

Amass tester feedback to see what we should change or fix
~~~

## Personal contribution recap — December 3, 2026

**Contributor** Seoyeon · **Tool** OpenAI Codex desktop · **Model** GPT-6, exact variant not recorded

### Request — verbatim

```text
What have we done in iteration 5 like personally liste them out
```

Codex prepared a list for Seoyeon covering bilingual coaching, the offline Seoul demo, the blind scoring study, the coaching experiments, public-release engineering, the team records page, alpha and beta testing, and the schedule update. Seoyeon requested the recap in chat. Human review of the recap is unconfirmed.

Codex checked the contributor columns and iteration labels in the [team schedule](https://docs.google.com/spreadsheets/d/1UdtKHe8mqMDaoj7WWcHZbLKiX0N7DfYbuhVIsp6yKIQ/edit#gid=1650926073&range=A99:P130), the study materials, the coaching experiment report, Drive revisions, prior task records, and Seoyeon’s tester-support messages. The three alpha worksheets recorded 15 completed scenarios, including 11 completed without help. GitHub identified Seoyeon as the author of [the language integration](https://github.com/snuhcs-course/swpp-2026-project-team-07/pull/64), [the public build 42 changes](https://github.com/snuhcs-course/swpp-2026-project-team-07/pull/70), and [the build 89 bug-report change](https://github.com/snuhcs-course/swpp-2026-project-team-07/pull/72). The schedule and [build 88 handoff](https://github.com/snuhcs-course/swpp-2026-project-team-07/pull/71) credit Injoon with the signed store submission. The chat recap identifies work Seoyeon directed through Codex and credits shared tasks to their contributors.

### Follow-up — verbatim

```text
add to the google sheet our contributions
```

Seoyeon authorized the live schedule edit. Codex added ten entries in [Schedule rows 131–140](https://docs.google.com/spreadsheets/d/1UdtKHe8mqMDaoj7WWcHZbLKiX0N7DfYbuhVIsp6yKIQ/edit?gid=1650926073#gid=1650926073&range=A131) for test-data cleanup, beta preparation, the build 89 prerelease, alpha support and analysis, and schedule reconciliation. The existing viewer entry now credits Seoyeon for defining its requirements. The existing release entry names Seoyeon’s build 42 work and Injoon’s signed build 88 submission. Planned and actual hours for the new entries were unrecorded.

Codex read back the ten task IDs, descriptions, contributor roles, dates, statuses and all 40 row formulas. The agent checked the neighboring rows, existing Metrics formulas and dropdown rules, and inspected the descriptions and contributor fields in Google Sheets at 100% zoom. Human review of the sheet update is unconfirmed.

### Check and combine the local logs — December 4, 2026

Requests in order, verbatim.

```text
update on git our ai iteration-5 .md like update it
```

```text
we have to submit iteration 5 documents. i just need to know if my iteration 5 ai logs are there
```

```text
combine the two into my iteration-5.md and push it to docs/seoyeon-prompt-logs on git. send me the link for submission
```

Codex checked GitHub after Seoyeon asked whether the log was available. The contributor branch had no Iteration 5 file at that check. Seoyeon selected the local study and coaching log and the local contribution and schedule log for publication. Codex combined them into this file and checked the recorded prompts against both originals.

### Follow-ups on consolidating this branch · 2026-12-04

Seoyeon asked for the full prompt history on the contributor branch. Codex reconciled the earlier log with dated project chats and the local task entries, checked quotations and redactions, and kept the update in this file.

**Consolidate all prompts on the branch · 2026-12-04 · Codex**

~~~text
i dont need a submission link just merge my iteration 5 ai prompt logs to docs/seoyeon-prompt-logs brannch like the branch should have all my prompts used in this iteration
~~~

~~~text
Merge all my Iteration 5 AI prompts and follow-ups into `docs/ai-collaboration/prompt-logs/seoyeon/iteration-5.md` on the `docs/seoyeon-prompt-logs` branch. Push the file and just confirm it’s there. delete previosult created  submission link.
~~~

~~~text
so if my teammates open my iteration-5.md on docs/seoyeon-prompt-logs they’ll see all 168 prompts and follow-ups right?
~~~

~~~text
and there will be no grading link?
~~~

~~~text
i also dont udnerstand why youre getting confused its something we ve done for 3 months just uplaod .md file of all out prompts
~~~

Codex opened the contributor branch on GitHub, counted the 168 entries already published, and checked its links. Seoyeon asked to keep these follow-ups in the same Markdown file.

**Clarify the earlier link · 2026-12-04 · Codex**

~~~text
what was the submission link for?
~~~

~~~text
ye i dont need that
~~~

~~~text
mgm
~~~

~~~text
ok so now how do we change so no link just it 5 propmpt logs
~~~
