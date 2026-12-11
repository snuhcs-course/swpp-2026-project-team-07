# OutLoud · Team 07

An Android presentation rehearsal app that connects PDF slides, recordings, slide-aligned transcripts and AI feedback.

- **Mobile:** Expo SDK 57 / React Native 0.86 / TypeScript.
- **Backend:** Django / Celery, with PostgreSQL and Redis.
- **Repository:** `mobile/` for the app, `backend/` for the API and workers, `docs/` for guides and evidence, `compose.yaml` for local services.

## Try the v89 demo


Demo Video is available here: 

https://github.com/user-attachments/assets/2ad1e9dc-8db8-4c93-b712-d67352995702



[Download the v89 APK](https://github.com/snuhcs-course/swpp-2026-project-team-07/releases/tag/outloud-beta-v89-20261129) for **Android 7.0 (API 24) or later**. Open OutLoud while online and enter the **demo code** from Team 07. 

1. On **Home**, swipe up to import a PDF. Set the audience and presentation length, then tap the **save checkmark**.
2. Before recording, tap the **slide counter** to choose **Live feedback** for feedback as you rehearse or **After Stop** for feedback once you finish. Tap the **record button** and allow microphone access when asked. Use the **rotate button** to switch to landscape.
3. Speak as you move through the slides. Check **Cues** for points to cover.
4. Tap **Stop**. In the review overview, open **Feedback** to read advice or **Listen back** to replay the rehearsal with its transcript.
5. Tap a **slide number** to see feedback for that slide.
6. To retake **one slide**, return to it on the rehearsal screen and tap the record button. To retake the **entire presentation**, press and hold the same button. Confirm the redo.
7. After recording the retake, **Compare takes** opens. Select **Old take** or **New take**, then tap **Keep this take**.
8. From the review overview, swipe up to open **Audience Q&A**. Read the questions and record your answers.

## Android beta

Build 89 adds **Report a problem** (**문제 신고**) in the upper-right corner. It opens the tester Google Form. During a rehearsal or spoken Q&A answer, finish recording before tapping it again. **OutLoud QA** installs alongside the public app on ARM64 phones. [Download the build 89 QA APK](https://github.com/snuhcs-course/swpp-2026-project-team-07/releases/download/outloud-beta-v89-20261129/OutLoud-QA-0.1.0-89-arm64.apk)

## ONE Store review build

**Build 88 is live on ONE Store.** This checkout prepares Build 99 for a new managed-signing listing under `com.team07.outloud.store`. It combines the Build 89 reporting feature with the Home, rehearsal, review and playback fixes tested through local Build 98. A fresh install opens with the tutorial, then offers local rehearsal or online coaching in a private installation workspace. [Build and verify the App Bundle](docs/one-store-release.md)

The previous [signed build 41](https://github.com/snuhcs-course/swpp-2026-project-team-07/releases/tag/outloud-onestore-v41-20261123) uses the shared Azure reviewer service and its demo code.

On a fresh install, the library starts with **Seoul**, a seven-slide presentation that opens offline. Slides 2, 4, and 7 use the replacement photos listed in the [photo credits](mobile/assets/demo/Seoul-credits.md). You can import your own PDFs.

Tap the upper-left flag to switch the interface, slide cues, feedback and Q&A between English and Korean. Once a result has synced to the phone, both versions are available immediately, including offline. A first-time offline view shows the available scores and evidence until coaching can sync. Transcript quotes and suggested speaking lines keep their original rehearsal language. Saved Q&A reopens earlier question sets with their recorded answers. [Display translation API](docs/reference/api-contract.md#english-and-korean-display-translations) · [Azure demo setup](docs/azure-hosting.md)

The release includes the APK’s SHA-256 file and the build instructions for this source tag.

## Current status

The [Requirements & Specifications v4.0](docs/requirements/requirements-and-specifications.md), [Design Rev.4.0](docs/design/design-documentation.md) and [dated evidence reconciliation](docs/testing/evidence/iteration-3-reconciliation-2026-11-05.md) describe the published [demo v8](https://github.com/snuhcs-course/swpp-2026-project-team-07/releases/tag/outloud-demo-v8-20261103), source `cdb8055`, and distinguish the later release-reported backend repair and unreleased local candidates. The Iteration 2 comparison baseline is main `7b7ef3b` / PR31 application `c4a3f48`.

This source includes feedback v3 and the continuous per-slide capture used by demo v10. Release-specific historical links retain their original revision. The setup commands below build the checked-out source. Use the release APK to exercise the documented published demo.

- **This copy has the redesigned mobile UI** (design prototype rebuild, October 14, 2026). See [REDESIGN.md](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/42c2154a54e209f4c9e931fd4db5777d6816c3d6/REDESIGN.md) for setup, the screen-to-feature map and verification limits.
- **Iteration 3 documentation baseline for Iteration 4.** Existing task entries retain their recorded iteration labels. Iteration 1 features were merged into `main` on October 11, 2026 (PRs #17–#21).

- **Feedback v3 (off by default):** the rebuilt feedback pipeline uses per-slide calls and server-calculated Rubric V2 scores. Review, Full Review and Home display available results with pending states. The continuation includes a built standalone ARM64 APK; physical microphone and real-provider verification are recorded separately in the [November 15 verification record](docs/ai-collaboration-prompts-iteration-2.md#continuous-per-slide-transcription-and-feedback--november-15-2026). See the [reimplementation design](docs/reference/ai-feedback-reimplementation.md#app-integration).
- **Continuous per-slide feedback:** the Android recorder seals WAV segments on slide changes while keeping one microphone stream and a full playback WAV. Durable uploads, revisits, per-slide assessment reuse and final ordered transcript assembly are implemented. Enable `INCREMENTAL_CAPTURE_ENABLED` with Scribe and v3 credentials; the slide-counter mode selector or an unavailable capability retains the original after-Stop recorder. See the [contract](docs/reference/api-contract.md#continuous-capture-and-incremental-feedback-november-15-2026) and [phone test](docs/testing/evidence/incremental-phone-test-2026-11-15.md).
- Available features include PDF import, recording with slide tracking, saved audio playback, ElevenLabs Scribe v2 transcription, synchronized transcript review and AI feedback.
- Local import, recording and saved-media playback work without the backend. Upload, transcription and feedback require the configured server; provider work requires internet and credentials.
- Iteration 2 Phase 2 adds cached image-aware slide profiles with zero to three essential Must Cover points and zero to three optional Further Insight suggestions per slide, aiming for 8–16 words (maximum 25) with expandable supporting details. Opening rehearsal requests missing cues when feedback is configured; the permanent Cues panel shows both categories, progress and saved results beside selected-slide playback. Historical description/coaching functionality remains separate. See the [phase ledger](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/42c2154a54e209f4c9e931fd4db5777d6816c3d6/docs/iteration-2-ai-feedback.md).
- Phase 3 derives exact-sum per-slide timing from explicitly saved duration requirements and uses mono AAC at 64 kbps for new captures up to thirty minutes. Missing duration retains labeled suggested timing; time and audience are editable through the shared presentation setup overlay. See [Phase 3 evidence](docs/testing/evidence/recording-timing-verification-2026-10-15.md).
- Phase 5 adds automatic initial selected-slide feedback in Review: up to four prioritized evidence-linked findings, with separate pending, failed, insufficient-evidence, successful and outdated states. The evaluator also critiques idea ordering/connections and can suggest a clearer way to express the same meaning for a future rehearsal, without editing the transcript. Accepted transcript corrections invalidate results without automatically regenerating them. Audience/time checks require explicit requirements; the shared setup overlay saves those requirements. See [Phase 5 evidence](docs/testing/evidence/selected-slide-feedback-verification-2026-10-16.md).
- Phase 6 adds durable audience Q&A using saved presentation audience and selected slide takes. New recording workflows admit one initial question set; changes mark it outdated and require an explicit update. Answers retain their own recording identity and cached transcription through retries. Saved Q&A remains playable in the existing screen. Apply backend migrations before loading this client against an older API. See [Phase 6 evidence and device limits](docs/testing/evidence/audience-qa-verification-2026-10-16.md).
- New imports initialize saved requirements to **General audience** and **10 minutes**, using existing context APIs and labeled defaults in the current screens. Existing presentation preferences are preserved; the shared setup overlay can edit these values. [Verification](docs/testing/evidence/presentation-defaults-verification-2026-10-16.md).
- App LLM prompts use OpenRouter with `openai/gpt-6-luna` and are **disabled by default** until configured. This covers slide profiles, feedback, transcript suggestions, scoring and Q&A. Suggestions link to evidence; they still require human judgment.
- The [Azure demo v10](https://github.com/snuhcs-course/swpp-2026-project-team-07/releases/tag/outloud-demo-v10-20261115) connects directly over public HTTPS and supports live per-slide feedback. It needs internet and the existing private reviewer code, with no running laptop or USB forwarding. See [hosting and rebuild instructions](docs/azure-hosting.md) and the [phone test](docs/testing/evidence/incremental-phone-test-2026-11-15.md). Code holders share the reviewer workspace; separate accounts are not implemented. Agent-operated device/provider checks are recorded separately from human usefulness assessment in the November 15 verification record.
- [Verification evidence and remaining limits](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/42c2154a54e209f4c9e931fd4db5777d6816c3d6/docs/verification.md) distinguish automated tests, agent-operated emulator checks and controlled provider evaluation. Sample previews remain separate from real results.

## Quick start

Automatic presentation scoring now uses the existing durable feedback jobs. It produces validated overall and per-slide scores, refreshes after synchronized input changes, and retains explicit failure/uncertainty recovery. Existing review screens show level colors, direct advice and evidence; Home shows the overall score, total findings, duration and WPM. See the [v2 contract](docs/reference/presentation-scoring.md) and [source snapshot verification](docs/testing/evidence/presentation-scoring-source-verification-2026-10-17.md). Scores remain provisional; provider usefulness requires human testing.

Step 1 compact feedback requests and cue/feedback reliability are integrated alongside scoring. Cached cues reconnect after connection failures, pause in the background or while covered, and resume on return. New feedback remains independent per slide; discontinued grouping and experiment tools are removed. See [compact context](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/42c2154a54e209f4c9e931fd4db5777d6816c3d6/docs/feedback-compact-context.md) and [retained-feature verification](docs/testing/evidence/retained-features-verification-2026-10-17.md).

### 1. Prerequisites and clone

- Node.js 24 LTS recommended (minimum 22.13), npm and Git.
- Android Studio, **JDK 17**, Android SDK Platform 36, and an emulator or USB-debug-enabled Android phone.
- Docker Desktop or another Docker Compose-compatible runtime for the backend.
- Set both shell `JAVA_HOME` and Android Studio's project Gradle JDK to **JDK 17**.

```sh
git clone https://github.com/snuhcs-course/swpp-2026-project-team-07.git
cd swpp-2026-project-team-07
```

### 2. Start the backend

From the repository root, copy the example only on first setup; preserve any existing `.env`:

```sh
cp -n backend/.env.example backend/.env
docker compose up --build
```

- Compose starts PostgreSQL, Redis, Django on port 8000, a Celery worker and one recovery scheduler; the API applies migrations.
- Database and media volumes persist. Services bind to loopback for local development.
- `http://127.0.0.1:8000/api/health/` checks API liveness; `/api/ready/` checks database/broker connectivity.
- Check the worker with `docker compose exec worker celery -A config inspect ping`.

### 3. Start Android

In a second terminal, from the repository root:

```sh
cd mobile
npm ci
cp -n .env.example .env
npm run android
```

- Start the emulator first. The command builds and installs an Android development client and starts Metro; keep Metro running.
- Use the development client, **not Expo Go**: native PDF rendering and SQLite require a native build. No EAS account or cloud build is required.
- Expect the first build to download Gradle and Android dependencies.

### 4. Connect the app

- **Emulator:** set `EXPO_PUBLIC_API_URL=http://10.0.2.2:8000/api` in `mobile/.env`.
- **USB phone:** run `adb reverse tcp:8000 tcp:8000` and use `EXPO_PUBLIC_API_URL=http://127.0.0.1:8000/api`. For a development client using Metro over USB, also run `adb reverse tcp:8081 tcp:8081`; debug builds can use Metro over the Mac's LAN address as well.
- The Android release build permits local HTTP only for the USB-forwarded loopback address or Android emulator host. The backend must be running for uploads and transcription; offline recording and playback stay local.
- Restart Metro after changing `.env`, then import a PDF and check the upload status in the redesigned app.
- [Detailed setup](docs/local-development.md) includes Android Studio launching, macOS Java/Android/Docker troubleshooting, local Python development and dependency maintenance.

## Try the published demo flow

1. On Home, pull up to add a PDF. After slide analysis, choose a 1–30 minute presentation time and audience in the setup overlay, then tap the checkmark. Choices synchronize through the existing presentation context API; offline saves remain pending and visible. Tap **Edit time & audience** in the idle recording header to edit them later. Conflicts offer Use server or Keep mine; dependent AI updates wait for synchronization.
2. Record while navigating forward or backward through slides, then finish the recording. Repeated visits retain their source audio times.
3. With the server available, the app uploads the PDF/audio and starts transcription after first-use ElevenLabs disclosure covering audio and visited-slide vocabulary hints. Failures preserve the local recording. The selected compact UI does not expose the earlier saved-recording retry tools.
4. Open a presentation from Home. The normal recording layout shows the selected slide's Must Cover and Further Insight cues before and during capture. Tap Play beside Cues to play or pause its saved audio when not recording. Rotation enlarges the PDF; returning restores the current slide's Cues panel. Confirming a single-slide retake keeps the slide selected through countdown, recording and saving. Cancel the countdown to browse again. Redo all still allows slide changes. Finishing a retake opens Compare. **Keep old take** and **Keep new take** open Slide Review for the affected slide. The new recording stays pending until you decide. Confirming **Discard** after Back keeps the old take and returns to rehearsal. If a capture is interrupted, tap the status beneath the timer to inspect and recover its audio; close the sheet and tap again to inspect another interrupted capture. A recovered redo uses the same choice.
5. After a new selected recording is transcribed, its first feedback starts automatically. Select a recorded slide in Review. The existing four rows show measured timing, a filler count, and verified content/delivery feedback for that exact recording. Per-slide timing is Under time, On time or Over time using an inclusive ±15% allocation range; a completed category with no finding says No issue flagged. Existing feedback details retain the complete observations and suggestions, including timing/filler advice; unavailable or incomplete results retain their status. Transcript-correction and explicit feedback-update tools are not exposed by this selected UI.
6. An incremental take opens Full Review immediately after Stop, showing available feedback while final segments finish. The fallback retains its first-take Wait screen and later selected-slide review. Keep/Overwrite decisions retain their selected slide and return route. Review has a persistent Full Review button above its scroll content.
7. Compact Review shows selected-slide playback and feedback. Full Review retains whole-run playback, transcripts and slide navigation and is also accessible from the Home assessment ring. Home and Full Review share the verified overall score for the selected rehearsal, including kept retakes across recordings. Slide rings and tiles show validated per-slide scores. Home also shows total current findings, recording duration and WPM. Scores start after transcription and saved settings synchronize. Full Review warns before playing a run with missing source audio.

- Previously saved local media and cached results remain stored through network or provider failures. The selected compact Review has no manual remote-audio download control.
- Refreshing, downloading and replaying do not start transcription or feedback. Opening a presentation may automatically score its selected recordings; unused history is not backfilled. Indicator GET requests never admit work. PDF upload prepares slide images and text. Opening rehearsal can request the reusable AI cue profile. Known failed or uncertain provider work requires explicit recovery. Rehearsal coaching generation remains explicit and does not retranscribe audio.
- History covers locally known presentations for the selected API, not an account-wide archive. [Recording, playback and recovery details](docs/reference/rehearsal-review.md).

## Configuration and limits

- Keep provider keys in ignored `backend/.env`; never put secrets in `EXPO_PUBLIC_*` variables.
- Hosted transcription uses ElevenLabs `scribe_v2` exclusively and requires `ELEVENLABS_API_KEY`. Up to 100 vocabulary hints come only from visited slides; see [Scribe transcription](docs/reference/scribe-transcription.md). Detected no-speech recordings produce an empty transcript without a provider request.
- To enable LLM requests, set `FEEDBACK_ENABLED=true`, `FEEDBACK_PROVIDER=openrouter`, `OPENROUTER_API_KEY`, `FEEDBACK_OPENROUTER_MODEL=openai/gpt-6-luna`, a nonsecret `FEEDBACK_OPENROUTER_PROJECT_ID` and positive `FEEDBACK_OPENROUTER_RPM`/`FEEDBACK_OPENROUTER_TPM` allowances. OpenRouter is the default provider; its key never falls back to `OPENAI_API_KEY`. Use an OpenRouter workspace/key that excludes personal OpenAI BYOK credentials. Follow the [activation and saved-job cutover](docs/reference/ai-feedback.md#openrouter-activation-and-saved-job-cutover) and [configuration reference](docs/reference/ai-feedback.md#provider-configuration-and-operational-bounds).
- **Input limits:** any positive slide count, 50 MiB PDF, thirty-minute recordings and 25,000,000 audio bytes. Oversized legacy audio remains playable locally; record a shorter attempt to upload.
- Failed or uncertain provider submissions retain explicit recovery/confirmation controls. A retry may incur another charge; the system does not guarantee exactly-once provider execution or a spending cap.
- [Dependency assessment](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/42c2154a54e209f4c9e931fd4db5777d6816c3d6/docs/whisper-transcription.md#packaged-gate-dependency-assessment-2026-10-08) records unresolved Torch advisories and their assessed scope.

## Checks

From `mobile/`:

```sh
npm run check
npm run bundle:android
```

With Compose running, from the repository root:

```sh
docker compose exec api python manage.py check
docker compose exec api python manage.py test --noinput
docker compose exec api python manage.py makemigrations --check --dry-run
```

- [Verification guide](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/42c2154a54e209f4c9e931fd4db5777d6816c3d6/docs/verification.md) covers local Python/SQLite commands, PostgreSQL concurrency tests, worker recovery and historical evidence.
- [Coverage checks](docs/testing/testing.md#coverage-on-main) show how to run the same coverage checks as CI. GitHub Actions retains the reports when a check fails.
- SQLite tests skip PostgreSQL-specific races. An Android JavaScript export does not establish APK, physical-device or human-usefulness results.

## Documentation

See the [documentation index](docs/README.md) for requirements, design, testing, technical references, meetings and collaboration reports. The [course Wiki](https://github.com/snuhcs-course/swpp-2026-project-team-07/wiki) holds published documentation. The [submission archive](outputs/README.md) holds the original eTL ZIPs.
