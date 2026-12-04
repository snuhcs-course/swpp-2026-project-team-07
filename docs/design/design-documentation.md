# OutLoud Design Documentation

Team 07 · Rev. 6.0 · Iteration 5 · December 4, 2026

OutLoud is an Android app for rehearsing slide presentations in English or Korean, reviewing feedback linked to saved audio, and practicing audience Q&A. This revision describes Build 99, the ONE Store release with ONE Store-managed signing ([PR #73](https://github.com/snuhcs-course/swpp-2026-project-team-07/pull/73), source `dd20a7e`). Build 88 remains live on the original ONE Store listing.

See [Requirements v6.0](../requirements/requirements-and-specifications.md) for user-facing behavior and [Testing Documentation](../testing/testing.md) for verification and results.

## 1. Document Revision History

| Version | Date | Change |
| --- | --- | --- |
| 1.0 | 2026-09-28 | Initial design. |
| 2.0 | 2026-10-09 | Documented the Iteration 1 design and proposed extensions. |
| 3.0 | 2026-10-21 | Documented Scribe transcription, rehearsal review, saved settings, transcript corrections, scoring, and Audience Q&A. |
| 3.1 | 2026-10-23 | Clarified upload and consent order, automatic analysis, take selection, database relationships, and recovery. |
| 4.0 | 2026-11-05 | Documented v8 reviewer access, compact review screens, and recovery. [Preserved revision](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/ffe1d3acf8be31e57a113ed2ebe0c71231bc82d0/docs/design/design-documentation.md) |
| 5.0 | 2026-11-20 | Updated the whole-app design for demo v10, including resumable recording uploads, Feedback v3, and playback across repeated slide visits. Published only on the `iteration-4-demo` branch. [Preserved revision](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/6576052/docs/design/design-documentation.md) |
| 6.0 | 2026-12-04 | Updated the design for Build 99 and the public ONE Store service: per-installation access and a spending limit, English/Korean display with translated results, the first-run tutorial and upload consent, cue generation in parts for long decks, scoring for selected takes, and three documented design patterns (Observer, Adapter and Proxy). |

## 2. System Architecture

The Android app renders slides, records rehearsals, and plays saved audio. Django prepares PDFs and queues transcription, feedback, and Q&A. Celery workers call the speech and AI providers and save results for the app to retrieve. Since Iteration 5, the same backend runs twice: the original reviewer service, and an isolated public service for the ONE Store app.

```mermaid
flowchart TB
    subgraph Android
        App[React Native app] <--> Local[SQLite and local media]
    end
    App <-->|HTTPS| Edge[Caddy]
    subgraph Reviewer[Reviewer service]
        Proxy[nginx] --> API[Django REST API]
        API <--> DB[(PostgreSQL)]
        API -->|Job IDs| Queue[Redis]
        Beat[Celery Beat] -->|Recovery tasks| Queue
        Queue --> Worker[Celery worker]
        Worker <--> DB
        API --> Media[Media volume]
        Worker <--> Media
    end
    subgraph Store[Public store service]
        SProxy[nginx] --> SAPI[Django REST API]
        SAPI <--> SDB[(PostgreSQL and budget ledger)]
        SAPI -->|Job IDs| SQueue[Redis]
        SBeat[Celery Beat] -->|Recovery and retention| SQueue
        SQueue --> SWorker[Celery worker]
        SWorker <--> SDB
        SAPI --> SMedia[Private media volume]
        SWorker <--> SMedia
    end
    Edge -->|Reviewer code| Proxy
    Edge -->|/store| SProxy
    Proxy --> Media
    Worker -->|Audio| Scribe[Scribe v2]
    Worker -->|Analysis| LLM[OpenRouter]
    SWorker -->|Audio| Scribe
    SWorker -->|Analysis and translation| LLM
```

*Hosted deployment from Build 88: the reviewer service and the isolated public store service.* [Store stack](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/compose.store.yaml) · [Store route](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/deploy/store-route.caddy)

PostgreSQL is the source of truth for job state. Redis only carries job IDs to Celery, so a lost message delays work but never loses it. Workers claim a job with a token before calling a provider, and only the current claim holder can save a result. A late or duplicate delivery is ignored. Every 30 seconds, Celery Beat restarts interrupted transcription, cue, coaching, Q&A, Feedback v3, Live capture and translation work. On the public service, Beat also runs the hourly retention cleanup. [Beat schedule](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/config/settings.py#L62-L67) · [Recovery tasks](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/tasks.py#L33-L46)

**The public app needs no login or code.** On first upload, the app enrolls the installation with `POST installations/`. The token is kept in secure storage, and only its hash goes to the server. Every public request carries `Authorization: Bearer <token>`. Only routes registered with `public_path` exist on the public service. Every query is scoped to the caller’s installation, and media is served privately. Enrollment is limited to 12 per hour per network and writes to 240 per hour per installation. Data for an installation that has been inactive for 30 days is purged. Withdrawing upload consent calls `DELETE installations/current/`, which expires the credential and runs the same purge at once. If that purge is interrupted, the hourly cleanup finishes it. [Withdrawal](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/backend/rehearsals/services/public_retention.py#L24-L33) [Public access](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/public_access.py) · [Ownership scope](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/ownership.py) · [Retention](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/services/public_retention.py)

The original reviewer service keeps its single code and shared workspace for teammates and course staff. The local development API is available over loopback. [Azure deployment](../azure-hosting.md#access-and-data-boundary) · [Local development](../local-development.md)

Provider keys and raw transcription responses stay on the server. Each provider receives only what its task needs:

- **Scribe** receives recorded audio, and slide keywords as vocabulary hints when consent covers them.
- **OpenRouter, slide cues** receives rendered slide images and extracted slide text.
- **OpenRouter, Feedback v3** receives text only: the audience, target duration, slide summaries, transcript sentences and delivery measurements. [Cue payload](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/services/feedback_provider.py#L441-L460) · [Feedback inputs](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/feedback_v3/pipeline.py#L282-L323)

**Display translation** sends only generated coaching and question text to OpenRouter. Transcripts, evidence quotes, slide text and practice examples are never sent for translation. [Translation fields](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/services/localization.py)

The public service has a shared **US$50 lifetime limit** for all providers. Before each OpenRouter or Scribe call, including retries, translations and recording segments, the worker reserves the worst-case cost in the `public_billing` ledger. A verified receipt releases the unused amount. A request that would exceed the limit is not sent. New paid work stops after `OUTLOUD_PUBLIC_AI_UNTIL` (January 1, 2027 KST). [Budget ledger](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/public_billing/budget.py) · [Release guide](../one-store-release.md)

| Layer | Libraries and modules |
| --- | --- |
| Android UI | Expo SDK 57, React Native 0.86, TypeScript, Expo Router, Gesture Handler, Reanimated, React Native SVG |
| Local data and media | SQLite, Expo FileSystem, react-native-pdf, document picker, Expo Audio for After Stop |
| Live recorder | Local Expo module using Android AudioRecord, PCM16 mono at 16 kHz, and a sample-count clock |
| Backend | Django REST Framework, PostgreSQL 16, Celery, and Redis 7 |
| PDF and speech | pypdf, pypdfium2, Pillow, ElevenLabs Scribe v2, and the PyAV/Silero/ONNX speech-presence gate |
| Analysis | OpenRouter Responses API for Feedback v3, slide cues, Q&A and display translation. Feedback v3 defaults to `openai/gpt-6-luna` when enabled. |
| Public service | `public_billing` spending ledger, installation ownership (`ownership.py`, `public_access.py`) and retention cleanup |

### Architectural decisions

| Decision | Why |
| --- | --- |
| On-device rehearsal, server analysis | Local slides, recording, and saved playback work offline. Text extraction, transcription, and AI analysis use the server. |
| REST polling | The app can read saved job status after a restart. Updates arrive on the next poll. |
| Keep recordings separate from take choices | Retakes change which audio plays for a slide while preserving the original recording and evidence timestamps. |
| Save uploads and job progress | The phone retains audio during outages. The server saves job state before queuing work so recovery can reuse it. |
| Separate analysis jobs | Slide cues, feedback, audience questions and translations each track their own progress and retries. |
| One microphone stream for Live feedback | The recorder writes both a full playback WAV and uploadable segments. This uses more storage and requires the server to check that the audio matches. |
| Separate public stack instead of opening the reviewer service | Store users cannot see reviewer data, and the public service can be shut down without affecting it. |
| Per-installation tokens instead of accounts | There is no sign-up step, and each phone sees only its own uploads. |
| Reserve the cost before every provider call | A fixed course budget cannot be exceeded, even with retries or concurrent workers. |
| Request cues when rehearsal opens, not during import | Import stays fast, and no money is spent on cues for decks that are never rehearsed. |
| Claim-token fencing for background jobs | A worker claims a job with one conditional update that writes a fresh token, and every later save must match that token. Duplicate Celery deliveries and workers that finish after recovery restarted the job cannot overwrite newer results. A Redis lock could expire separately from the job row, and a row lock held during a provider call would keep a transaction open for minutes. |

## 3. Frontend Architecture

`AppShell` keeps a stack of screens. Opening a screen that is already on the stack returns to it with its local state intact. Rehearsal opens as its own page above **Home**, and rotating the phone switches it to a full-screen landscape view. Background hosts mounted in `AppShell` keep uploads, analysis and translation running while the presenter moves between screens. Every screen shows **Report a problem**, which opens the team's Google Form in the browser and is disabled while a recording is in progress. [AppShell](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/screens/AppShell.tsx) · [Screen names](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/screens/shared.ts#L19)

```mermaid
flowchart LR
    Home -->|Swipe up| Add[Add PDF and Setup]
    Add --> Rehearse
    Home -->|Tap a presentation| Rehearse
    Rehearse -->|First After Stop take| Wait[Processing]
    Rehearse -->|First Live take| Overall[Overall Review]
    Wait --> Overall
    Rehearse -->|Retake| Compare[Compare takes]
    Compare -->|Keep this take| Rehearse
    Overall --> Feedback
    Overall --> Slide[Slide Review]
    Overall --> Listen[Listen back]
    Overall -->|Swipe up| QA[Audience Q&A]
```

*Main screen flow in Build 99.*

The app saves audience and timing edits on the phone first, then syncs them to the server. For each recorded slide, it remembers which take and which audio intervals to play. [Settings draft](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/features/presentations/requirementsDraft.ts) · [Run model](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/domain/run.ts)

**Language.** One saved English/Korean setting controls the interface, accessibility labels and how AI results are shown. It is separate from the language spoken in the rehearsal. Translated wording for cues, coaching and Q&A is cached on the phone, so switching languages is immediate, even offline. Evidence quotes, transcripts and recorded answers always stay in the spoken language. [Language setting](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/design/language.ts) · [Translation cache](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/features/localization/translationCache.ts)

| Area | Main components | Responsibility |
| --- | --- | --- |
| First run and Home | `HomeTutorial`, `storePrivacyDialog`, `HomeScreen` | Show the eight-page guide and the "Keep on device" or allow-upload choice, then open saved presentations from the carousel. |
| Import and setup | `UploadScreen`, `PresentationSetup` | Add a PDF by swiping up from Home, show import progress, and set the audience and target duration. |
| Rehearsal | `RehearseScreen`, `LandscapeRehearse`, `CaptureEngine` | Navigate slides in either orientation, show cues, manage the microphone and record slide timestamps. |
| Background work | `AnalysisHost`, `IncrementalCaptureHost`, `FeedbackV3Host`, `SelectedPreparationHost` | Upload and transcribe After Stop takes, resume Live uploads while the app is active, request feedback, and prepare translated wording for the selected language. |
| Review | `WaitScreen`, `OverviewScreen`, `ReviewScreen`, `FeedbackScreen`, `TranscriptCorrections` | Show processing progress, overall and per-slide results, the audio cited in feedback, and confirmed transcript corrections. |
| Playback and retakes | `ListenBackKaraokeScreen`, `CompareScreen` | Play saved audio with a transcript that can be swiped or tapped to move the audio, and choose which take to keep for each slide. |
| Audience Q&A | `QAScreen` | Present questions and follow-ups, record answers, and show answer feedback. |
| Language and access | `language.ts`, `LanguageToggle`, `localization/*`, `storeAccess` | Keep the language setting and cached translations, and enroll the installation and attach its token only after the presenter allows uploads. |
| Problem reports | `ReportProblemButton`, `bugReport` | Open the report form, and block it while recording. |

## 4. Data Model

A **take** is one rehearsal recording. The server stores each recording, including each spoken Q&A answer, as an `Attempt`. On the phone, a `Run` records which attempt and which audio intervals to play for each slide. After a retake, the chosen slides use the new audio while the rest keep the earlier audio. [Run model](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/domain/run.ts)

### On the phone

| Store | What it holds |
| --- | --- |
| SQLite (one key-value `records` table) | Presentation metadata, saved runs, pending take choices, Live upload progress, the language setting, the upload choice and cached translations |
| App-private files | Imported PDFs, rendered slides and recorded audio |
| Secure storage | The installation token for the public service |

[Local storage](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/services/storage.ts) · [Live upload state](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/features/recording/incrementalState.ts) · [Installation token](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/services/storeAccess.ts)

### On the server

On the public service, every record belongs to one `Installation`, reached through its deck. Records created by the reviewer service have no installation. [Django models](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/models.py) · [Ownership scope](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/ownership.py) · [Migrations](https://github.com/snuhcs-course/swpp-2026-project-team-07/tree/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/migrations)

```mermaid
erDiagram
    Installation |o--o{ Deck : owns
    Deck ||--o{ Slide : contains
    Deck ||--o{ PresentationContext : has_settings
    Deck ||--o{ Attempt : records
    Attempt ||--o| CaptureSession : captures
    PresentationContext o|--o{ CaptureSession : configures
    CaptureSession ||--o{ CaptureSegment : segments
    CaptureSession ||--o{ CaptureAssessment : assesses
    Attempt ||--o{ FeedbackRun : receives
    PresentationContext o|--o{ FeedbackRun : configures
    Attempt ||--o| QaAnswer : answers
```

*Recordings, settings and feedback.*

```mermaid
erDiagram
    Deck ||--o{ DescriptionSet : cue_profiles
    DescriptionSet ||--o{ DescriptionJob : generations
    DescriptionJob ||--o{ ProfilePart : parts
    Installation |o--o{ PreparedDisplayResource : opts_in
    PreparedDisplayResource ||--o{ PreparedDisplayField : wording
    PreparedDisplayField }o--o| DisplayTranslation : en_or_ko
```

*Slide cues and translated display wording.*

| Records | What they store |
| --- | --- |
| `Installation` | The SHA-256 hash of one app installation's token, and when it was last seen. Installations inactive for 30 days, or whose upload consent was withdrawn, are purged. |
| `Deck`, `Slide` | A prepared PDF is reused by content hash and preparation version within one installation. Each slide stores its order, image and extracted text. |
| `PresentationContext` | Audience, target duration (1–30 minutes) and a settings revision. Several contexts can use the same deck. When a Live capture uses a context, the server snapshots its settings on the first capture declaration. |
| `Attempt` | Audio, duration, slide visits, transcript and processing state. Each recording gets a new UUID, and retries keep it. |
| `CaptureSession`, `CaptureSegment` | One session per Live recording holds the append-only manifest of segments and slide events, the Stop and finalization state, and the full-audio hash. Each segment has a unique sequence number and stores its slide, time range, audio hash and transcription state. |
| `CaptureAssessment` | A Live result keyed by session, slide and input hash, so a revisited slide adds a new result without replacing earlier ones. Slide index `-1` is the whole presentation. |
| `FeedbackRun` | Feedback v3 for one recording and one set of inputs, identified by a fingerprint. `selected_scope` marks a run that grades a combination of kept takes. A retry keeps finished parts, and changed inputs create a new run. |
| `DescriptionSet`, `DescriptionJob`, `ProfilePart` | Reusable slide cue profiles, each generation of them, and the 5-slide parts used for decks over 10 slides. |
| `FeedbackAnalysis`, `FeedbackJob`, `QaAnswer` | Earlier coaching and audience Q&A jobs. Each spoken answer has its own `Attempt` linked to its question and to the initial question or the follow-up. |
| `DisplayTranslation`, `PreparedDisplayResource`, `PreparedDisplayField` | Translated wording for a saved result. The source result is never modified. |
| `ProviderRequest`, `FeedbackRequest`, `FeedbackReservation`, `FeedbackQuotaBucket` | Private receipts for transcription and AI calls, plus provider rate-limit reservations. These are never sent to the app. |
| `TranscriptCorrection` | An optional overlay of confirmed corrections. The original words and timestamps stay on the `Attempt`. |
| `LifetimeBudget`, `ProviderCharge` (`public_billing`) | The public service's single spending total and each reserved or confirmed provider charge. |

`SlideReviewMembership` remains only for schema compatibility and is no longer written. Migrations `0014`–`0019` add translations, installation ownership, cue parts and selected-take scope without changing existing rows.

## 5. Backend API

All routes start with `/api/` (`/store/api/` on the public service). Deck, presentation context and attempt IDs are UUID strings. Slide indexes start at zero, and audio timestamps are integer milliseconds from the start of the recording. Errors return `{"error": {"code": "..."}}`. Work that is still running returns `202` and is polled with `GET`. [API contract](../reference/api-contract.md) · [Route definitions](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/urls.py)

### Access and health

| Route | Behavior |
| --- | --- |
| `POST installations/` | Public service only. Enroll an installation and return its token once. Limited to 12 enrollments per hour per network. All other public routes require `Authorization: Bearer <token>` and return only that installation's data. |
| `DELETE installations/current/` | Public service only. Withdraw upload consent: expire this installation's credential and delete all of its server data and media at once. Returns `204`. |
| `GET health/`, `GET ready/` | Liveness and readiness checks for the app and the deployment. |

### Presentations and setup

| Route | Behavior |
| --- | --- |
| `POST decks/`, `GET decks/{id}/` | Upload a PDF and read its slide images and extracted text. Slide cues are not generated here. |
| `POST presentation-contexts/`, `GET/PATCH presentation-contexts/{id}/` | Save or read the audience and target duration. An update must send the revision it was based on, or it returns `409`. |
| `GET decks/{id}/profiles/`, `POST decks/{id}/profiles/generate/` | Read cached slide cues, or request generation or recovery when rehearsal opens. |
| `GET/PATCH decks/{id}/descriptions/`, `POST decks/{id}/descriptions/generate/` | Read or edit the underlying cue profiles, or start their job. Earlier coaching, slide review and Q&A wait on these profiles. |

### Rehearsal and review

| Route | Behavior |
| --- | --- |
| `POST attempts/` | Upload an After Stop take or a Q&A answer. Upload retries reuse the recording UUID. |
| `POST attempts/{id}/process/` | Request transcription for an uploaded After Stop rehearsal. |
| `GET attempts/{id}/`, `GET decks/{id}/attempts/` | Read a recording or list a deck's rehearsals. Live attempts enter deck history after finalization. |
| `GET incremental/capabilities/` | Check Live availability and limits. |
| `GET/POST attempts/{id}/capture/` | Poll Live progress or submit an append-only manifest. Matching duplicates and older snapshots are safe to resend. Changes to earlier entries return `409`. |
| `POST attempts/{id}/segments/{sequence}/` | Upload a declared segment as multipart `file`. Identical bytes are safe to resend. Changed bytes return `409`. |
| `POST attempts/{id}/segments/{sequence}/retry/` | Retry eligible transcription after cooldown. An uncertain outcome or invalid provider receipt requires acknowledgement, because the retry may be charged again. |
| `POST attempts/{id}/capture/audio/` | Submit the full playback WAV after Stop. Finalization requires every segment transcript and matching PCM. A mismatch allows re-upload and keeps completed transcripts. |
| `GET/POST attempts/{id}/feedback-run/` | `GET` reads saved Feedback v3 results. `POST` starts, updates or retries eligible work. |
| `POST attempts/{id}/selected-feedback-run/`, `GET …/selected-feedback-run/{run_id}/` | Grade a combination of kept takes. The body's `scope` lists the source recordings and slides. The response reports whether the result is outdated. |
| `GET/POST attempts/{id}/presentation-score/`, `GET/POST attempts/{id}/slide-review/` | Read or request the overall score and the per-slide review used by earlier coaching. |
| `GET/PATCH attempts/{id}/corrections/`, `GET/POST attempts/{id}/correction-suggestions/` | Read or save confirmed transcript corrections, and request suggested corrections. |
| `GET attempts/{id}/feedback/`, `POST attempts/{id}/feedback/generate/` | Earlier coaching results, kept for compatibility. |

### Audience Q&A

| Route | Behavior |
| --- | --- |
| `GET/POST attempts/{id}/audience-qa/` | Use a rehearsal attempt ID to read or generate questions for the selected rehearsal sources and audience. |
| `GET/POST attempts/{id}/qa-answer/` | Use the answer's own attempt ID. `POST` links the uploaded recording to its question or follow-up and can start processing. `GET` reads its status or results. |
| `POST decks/{id}/qa/questions/`, `POST decks/{id}/qa/answers/` | Earlier deck-level Q&A, kept for compatibility. |

### Display translation

| Route | Behavior |
| --- | --- |
| `POST localization/`, `GET localization/{id}/` | Request a translation of specific generated fields of a saved result, then poll it. Text that does not match the saved result is rejected with `409`. |
| `POST localization/prepared/`, `GET localization/prepared/{kind}/{resource_id}/` | Opt one saved result into automatic English and Korean preparation, then read the prepared wording. |

[Live capture protocol](../reference/api-contract.md#continuous-capture-and-incremental-feedback-november-15-2026) · [Installation access](../reference/api-contract.md#one-store-installation-access)

## 6. Core Workflows

### First run

A fresh install opens the eight-page tutorial. **Home** then shows a consent dialog, **Allow uploads to use OutLoud**, that cannot be dismissed. Its only actions are **Privacy policy** and **Allow uploads**, and no presentation opens until uploads are allowed. That permission is also the consent for transcription and AI analysis. The dialog explains what is uploaded, which providers process it and the 30-day deletion of inactive data. Installs that chose "Keep on device" in Build 99 are asked again. The bundled seven-slide Seoul deck is then available to practice with.

To withdraw permission, long-press the OutLoud wordmark on **Home** and choose **Withdraw upload consent**. OutLoud immediately deletes the installation's server data and its credential: uploaded slides, settings, recordings, transcripts, feedback, scores, Q&A and translations. The app then forgets its token, the consent dialog returns, and the app cannot be used until permission is granted again. If the server does not confirm the deletion, the app says so and keeps consent so the user can retry. Local recordings stay on the phone. Data already sent to ElevenLabs and OpenRouter is kept under those providers' terms. [Tutorial](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/screens/HomeTutorial.tsx) · [Upload permission](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/screens/storePrivacyDialog.tsx)

### PDF import and setup

Swipe up on **Home** to add a PDF of up to 50 MiB. Android renders the slide images on the phone, and the PDF is sent to the server once to read each slide's text. If the phone is offline, that text is fetched later. A single progress ring shows the rendering, reading and timing stages in order.

**Setup** sets the audience (Students, Teachers, Colleagues, Clients, General public or Not sure) and the target duration. Edits are saved on the phone first, then synced. If the server copy changed meanwhile, **Use server** loads it and **Keep mine** resubmits the draft. Saving opens rehearsal, which then requests slide cues. [PDF import](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/features/presentations/importer.ts) · [Setup](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/screens/PresentationSetup.tsx)

### Rehearsal

While idle, tapping the slide counter switches between **Live feedback** and **After Stop**. Live is used only when the server reports it is available and the presenter allows it. Otherwise the app uses After Stop. Each take creates a recording with timestamped slide changes and is capped at 30 minutes. Rotating the phone switches to a full-screen landscape view, where a tap shows or hides the controls. [Capture engine](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/features/rehearsal/CaptureEngine.tsx) · [Landscape view](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/screens/LandscapeRehearse.tsx)

When the recording is saved, the next screen depends on the take:

- **First Live take** opens **Overall Review** while feedback can still arrive.
- **First After Stop take** opens **Processing**, where the recording can already be played. **Overall Review** opens when the results are ready or after three minutes, showing whatever has arrived. [Processing screen](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/screens/WaitScreen.tsx)
- **A retake** opens **Compare takes** in either mode.

#### Live feedback

One native `AudioRecord` writes a continuous 16 kHz WAV and closes an upload segment at each slide change, or every 60 seconds on a long slide. The microphone never restarts between segments. Segments wait on the phone until the deck and settings have synced. While recording, the app polls for feedback on completed slides. [Native recorder](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/modules/outloud-recorder/README.md) · [Capture protocol](../reference/api-contract.md#continuous-capture-and-incremental-feedback-november-15-2026)

```mermaid
sequenceDiagram
    participant App as Android app
    participant Native as Native recorder
    participant API as Django
    participant Worker as Celery
    App->>Native: Start capture
    loop As segments close
        Native-->>App: Sealed segment
        App->>API: Declare and upload segment
        API->>Worker: Queue transcription
        App->>API: Poll for slide feedback
    end
    App->>API: Send final manifest, remaining segments, and full WAV
    Note over API,Worker: Verify matching audio and assemble transcript
    Worker->>Worker: Assess the whole talk when eligible
```

#### After Stop

The app saves one AAC file, uploads it and requests transcription. No separate consent prompt is needed, because uploads were allowed at first run. The recording stays on the phone, so playback works even if the upload or analysis fails. [Recording limits](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/features/recording/limits.ts) · [Consent check](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/features/transcription/analysisStorage.ts#L22-L23)

```mermaid
sequenceDiagram
    participant User as Presenter
    participant App as Android app
    participant API as Django
    participant Worker as Celery
    User->>App: Stop recording
    App->>App: Save AAC for playback
    App->>API: Upload AAC
    App->>API: Request transcription
    API->>Worker: Transcribe and align visits
    Worker->>Worker: Start Feedback v3 if configured
    App->>API: Poll status
    opt Upload or analysis fails
        App-->>User: Keep playback available and offer retry
    end
```

#### Recording recovery

Saved audio stays playable whatever fails. Live keeps recording through a disconnect and resumes missing uploads when the app is active and online. Moving the app to the background stops the take and keeps it for recovery. On startup, unfinished recordings are marked as interrupted. When enough audio was saved, the app rebuilds an interrupted segment from the full WAV and the saved boundaries. An uncertain transcription request needs confirmation before retrying, because it may be charged again. [Upload recovery](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/features/recording/IncrementalCaptureHost.tsx) · [Segment recovery](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/features/recording/captureRecovery.ts)

### Review, playback, and retakes

**Overall Review** shows timing, the available scores and feedback status. Open **Feedback** or a recorded slide to read advice and play the audio it cites. A slide with no recorded audio shows only **Not recorded**. **Listen back** plays one recording in speaking order, or a combined run in slide order. Swiping the transcript browses it, and tapping the grey text above or below jumps there and moves the audio. [Overall Review](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/screens/OverviewScreen.tsx) · [Playback order](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/domain/listenTimeline.ts) · [Listen back](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/screens/ListenBackKaraokeScreen.tsx)

Tap Record on a slide that was already recorded to redo it, or press and hold for **Redo all**. In **Compare takes**, play **Old take** or **New take**, then **Keep this take** saves the choice for those slides and returns to rehearsal. The original recordings are kept. When takes are combined, the app requests a **selected-take score** that grades the combination as a whole while citing each original recording. [Compare takes](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/screens/CompareScreen.tsx) · [Selected-take feedback](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/features/feedback/useSelectedFeedback.ts)

On **Home**, pulling a presentation down and holding removes it, with **Undo** for a few seconds. This hides it and deletes the phone's PDF copy if no saved rehearsal needs it. Server data is not deleted. [Home](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/screens/HomeScreen.tsx#L182-L201)

### Audience Q&A

Swipe up from **Overall Review** to hear questions based on the synced audience and the selected takes. Record an answer to a question or its follow-up, then replay it and read the evaluation when it is ready. Questions and evaluations follow the language setting. Answers and quoted evidence stay in the spoken language. The answer is kept on the phone even if analysis fails. [Q&A screen](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/screens/QAScreen.tsx) · [Answer client](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/350e504c7f8307cdb61ffa4255a2e9e7a7600254/mobile/src/features/qa/client.ts)

## 7. AI and Analysis

| Task | Provider and model | What is sent | How the output is checked | If it fails |
| --- | --- | --- | --- | --- |
| Slide cues | OpenRouter, configured model | Slide images and extracted text | Schema validation; each suggestion must cite a slide fact | Rehearsal works without cues; retry from the cue panel |
| Transcription | ElevenLabs Scribe v2 | Audio, plus slide keywords for After Stop | Saved receipt per request; words aligned to slide visits | Playback still works; uncertain requests need confirmation |
| Feedback v3 | OpenRouter, `openai/gpt-6-luna` by default | Text only: settings, slide summaries, transcript sentences, measurements | Rubric levels only; unknown sentence IDs dropped; scores computed in code | Each slide and the whole-talk result retry separately |
| Audience Q&A | OpenRouter | Audience and selected transcript excerpts | Schema validation | The recorded answer is kept |
| Display translation | OpenRouter | Generated text only | Numbers, markers and target language verified per field | Original-language text is shown |

### Slide cues

Cues are requested when rehearsal first opens, not during import. A background job builds reusable slide profiles, cached by deck content and analysis settings. Decks with more than 10 slides are processed in parts of 5 slides, first for the slide facts and then for the speaking suggestions. Each part keeps its own receipt, so an interrupted deck resumes where it stopped. Every suggestion must cite a fact from its slide (the summary, a key idea or a visual fact). A suggestion that cannot is dropped, and the rest of the slide's cues are kept. [Slide profile parts](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/services/profile_parts.py) · [Cue schema](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/services/slide_profile_schema.py)

### Transcription and alignment

Both recording modes use **ElevenLabs Scribe v2**, and skip the provider call when speech detection finds no speech. After Stop transcribes the whole recording, with keywords from the visited slides as vocabulary hints. Live transcribes each non-overlapping segment without hints and shifts its word timestamps by the segment's start time. A retry can reuse a valid saved Scribe response. Words are assigned to slide visits by their start time, so a word that starts exactly at a slide change belongs to the new slide. [After Stop processing](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/services/processing.py) · [Live transcription](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/services/incremental.py) · [Alignment](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/services/alignment.py)

### Feedback and scoring

When enabled, **Feedback v3** sends text to the OpenRouter Responses API, using `openai/gpt-6-luna` unless another model is configured. Inputs are the saved audience and target duration, slide text and profile summaries, transcript sentences and delivery measurements. A blank audience is sent as "General audience (not specified by the speaker)", and slide text is used when a profile is missing. The model writes in the speaker's language and is told not to reward or penalize the language itself. Translation for display happens afterwards. [Model configuration](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/feedback_v3/llm.py) · [Prompts](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/feedback_v3/prompts.py)

| Step | Responsibility |
| --- | --- |
| Prepare | The backend builds timestamped sentences, measures delivery and decides which slides can be graded. It excludes opening and closing slides, unvisited slides and slides with too little speech. |
| Assess | One call per gradable slide and one for the whole talk. The model returns rubric levels, reasons and suggestions, citing transcript sentence IDs. Whole-talk feedback can also cite measurement IDs. |
| Verify and score | The backend maps known sentence IDs to excerpts and playback times, drops unknown IDs, converts levels to Rubric V2 points and trims text to the per-language length limits. |

Pace excludes pauses of one second or more. English uses words per minute, and Korean uses estimated syllables per minute. Silences of two seconds or more are reported as long pauses. Pace bands and filler rules are provisional. The overall score is **70% of the mean applicable slide score + 30% of the whole-talk score**, rounded half up once. It needs at least one applicable slide, a score for every applicable slide, and a whole-talk score. [Measurements](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/feedback_v3/measurements.py) · [Rubric V2](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/feedback_v3/rubric.py) · [Length limits](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/feedback_v3/limits.py)

Slide and whole-talk results are saved independently. During Live, a revisited slide shows its earlier advice as provisional while the new segments are processed. Retries keep finished parts, and matching inputs reuse saved results. Transcript corrections or settings changes mark saved feedback as outdated.

**Selected-take scoring.** When kept takes are combined, the backend composes their speech in slide order, as Listen back plays it, and runs the same pipeline over that combination. Measurement times follow the combined playback, while each citation keeps its original recording and timestamp. [Selected scope](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/feedback_v3/selected.py) · [Feedback pipeline](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/feedback_v3/pipeline.py) · [Live capture protocol](../reference/api-contract.md#continuous-capture-and-incremental-feedback-november-15-2026)

### Audience Q&A

A separate job generates questions and follow-ups from the selected transcript excerpts. It requires a synced, non-blank audience. Each recorded answer has its own attempt, linked to the question and to the initial question or the follow-up, and is evaluated from its own transcript. [Audience Q&A service](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/services/audience_qa.py)

### Display translation

Coaching, cues and questions are generated in the speaker's language. When the app language differs, the app asks the server to translate only the generated wording of that saved result. Evidence quotes, transcripts, slide text and practice examples are never sent. Each translated field must keep the same numbers and placeholders and be in the requested language, or it is rejected, and the original text is shown instead. Claim tokens make a late worker delivery harmless. The original result is never changed. [Translation fields](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/services/localization.py) · [Translator checks](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/services/display_translator.py)

## 8. Iteration 5 Changes and Remaining Design

### Released in Iteration 5

Iteration 5 turned the reviewer-code demo into a public ONE Store app. Each installation gets its own private workspace, AI use shares a US$50 lifetime limit, and data from installations inactive for 30 days is deleted. The app was redesigned around a Home carousel, an eight-page tutorial and a bundled Seoul sample deck. One setting shows the interface and AI results in English or Korean. Long decks get cues in 5-slide parts, interrupted PDF processing resumes, and combined takes are now scored. Build 99 is the managed-signing release ([PR #73](https://github.com/snuhcs-course/swpp-2026-project-team-07/pull/73)). The required upload consent described in §6 is [PR #74](https://github.com/snuhcs-course/swpp-2026-project-team-07/pull/74).

### Known limitations and future work

These items come from the Iteration 4 list, UAT Cycle 1 and the in-class alpha test on November 30.

| Area | Current Build 99 behavior | Future work |
| --- | --- | --- |
| Recording | Android Back is ignored while recording, so Stop is the only way out. Locking the screen or leaving the app stops the take and keeps it for recovery. Alpha testers reported recordings stopping when the screen locked. | On Back, ask whether to stop and save or discard. Decide whether recording should continue with the screen locked, or warn before recording that it will stop. |
| Setup | Saving Setup without picking an audience, before the default **General audience** is applied, saves a blank audience. Feedback then uses general-audience guidance, but Audience Q&A needs an audience. | Keep the **General audience** default when untouched Setup is saved. |
| Scores | Alpha testers found the scores unclear. The UAT usability work to explain scoring criteria before practice is still in progress, and the human vs AI scoring comparison is unfinished. | Show the rubric before practice. Finish the comparison and record whether totals differ by more than 10 points. Validate with presenters that the advice is useful. |
| Review and accessibility | Alpha testers saw conflicting transcript status between screens. Most text is capped at 1.1× system font scaling. The Iteration 4 report that **Next** can stall at some slide-visit boundaries has not been retested. | Show one transcript status everywhere, support larger text, and retest **Next** at visit boundaries. |
| UAT usability | After UAT Cycle 1, the Home carousel was slowed and swiping in Review and Q&A was made more predictable. | Make current-sentence highlighting in **Listen back** clearer. |
| Retakes | **Compare takes** plays either take and compares time, fillers, key points covered and pace. | Compare both takes' transcripts and AI feedback, add summaries of what was said, and add a checklist for choosing which slides to redo. |
| Deletion | Removing a presentation on **Home** hides it with **Undo** and deletes the phone's PDF copy if no saved rehearsal needs it. Its server data stays until the 30-day inactivity cleanup, unless upload consent is withdrawn, which deletes all of the installation's server data. | Confirm what will be deleted, delete the matching server data, and offer recovery if deletion is incomplete. |

[Recording stop on background](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/features/rehearsal/CaptureEngine.tsx#L110-L116) · [Text scaling](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/design/frame.tsx#L106) · [Compare takes](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/screens/CompareScreen.tsx) · [Requirements v6.0](../requirements/requirements-and-specifications.md) · [Testing Documentation](../testing/testing.md)

## 9. Design Patterns

These three patterns from the course's GoF catalog are implemented in Build 99. Each entry names the change the pattern is meant to absorb.

### Observer: one language setting, every screen

**Where it is used.** `mobile/src/design/language.ts` is the subject. `useUiText` (used in 33 files) and `useAppLanguage` are the observers, and `LanguageToggle` changes the state. The same subscribe-and-notify structure backs the upload-consent, presentation, recording, coaching and translation stores.

**Problem and change.** Switching between English and Korean must update every mounted screen, the native accessibility labels and the translated AI results at once. Consent works the same way: withdrawing it must lock Home and stop uploads wherever they are running.

**Why Observer, and alternatives.** Screens subscribe to the one stored choice, and a change notifies all of them. React's `useSyncExternalStore` acts as the observer interface, so each subscribed component re-renders with the new value. A React Context provider at the root would not reach the code that reads these stores outside components, such as upload workers and recovery. Passing the language down as props would have touched every screen.

| Component | Role |
| --- | --- |
| Subject (`language.ts`) | Holds the selected language and a set of listeners. Saves the choice to SQLite. |
| `subscribe` / unsubscribe | Adds or removes a listener. React calls it when a component mounts or unmounts. |
| Observers (`useAppLanguage`, `useUiText`) | Read the current value and re-render the component when notified. |
| Client (`LanguageToggle`) | Calls `setAppLanguage`, which notifies every listener only if the value changed. |

**Benefit.** The language toggle needs no knowledge of which screens exist. A new screen gets language switching by calling `useUiText`. If saving to storage fails, the choice still applies for the current session.

```ts
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function useAppLanguage(): AppLanguage {
  return useSyncExternalStore(subscribe, getAppLanguage, getAppLanguage);
}
export function setAppLanguage(language: AppLanguage): boolean {
  // ...save the choice...
  if (selected !== language) {
    selected = language;
    listeners.forEach(listener => listener());
  }
}
```

[Language subject](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/design/language.ts#L10-L52) · [Toggle](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/src/design/LanguageToggle.tsx#L73)

### Adapter: the native Live recorder

**Where it is used.** The local Expo module `mobile/modules/outloud-recorder`. Its Kotlin side wraps Android's `AudioRecord` and file writer. Its TypeScript side, `continuousRecorder`, is the target interface that `CaptureEngine` and `captureRecovery` call.

**Problem and change.** Live feedback needs one microphone stream that is never restarted, split into upload segments at slide changes, and recoverable after a crash. Android's `AudioRecord` offers only raw buffers. Segment rotation and crash recovery should be able to change without touching the rehearsal screens.

**Why Adapter, and alternatives.** The module converts `AudioRecord` into five calls shaped around rehearsal: `start(slide)`, `transition(slide)`, `status()`, `stop()` and `recover(uri)`. Each returns the same `CaptureManifest`, which lists the full WAV, slide events and segments. Calling `expo-audio` directly would not work, because restarting it for each segment drops audio between slides. Exposing raw buffers to JavaScript would have moved timing-critical work across the bridge. After Stop still uses `expo-audio`, because it needs only one file.

| Component | Role |
| --- | --- |
| Target (`continuousRecorder` in `index.ts`) | The interface the app depends on. Reports `available()` = false on builds without the native module. |
| Adapter (`OutloudRecorderModule.kt`) | Translates each target call into `AudioRecord` and file operations, and returns a manifest. |
| Adaptee (`AudioRecord`, `PcmCaptureFiles`) | Captures PCM16 mono at 16 kHz and writes the WAV and segment files. |
| Clients (`CaptureEngine`, `captureRecovery`) | Drive a take and recover one using only the target interface. |

**Benefit.** Segment rotation and recovery live in Kotlin, so changing them does not touch the rehearsal UI. The adaptee is tested in isolation by `PcmCaptureFilesTest`. Older app builds fall back to After Stop rather than crashing.

```ts
type NativeRecorder = {
  start(initialSlide: number): Promise<CaptureManifest>;
  transition(slide: number): CaptureManifest;
  status(): CaptureManifest;
  stop(): Promise<CaptureManifest>;
  recover(manifestUri: string): CaptureManifest;
};
const native = requireOptionalNativeModule<NativeRecorder>('OutloudRecorder');
export const continuousRecorder = {
  available: () => native !== null,
  start: (initialSlide: number) => recorder().start(initialSlide),
  transition: (slide: number) => recorder().transition(slide),
  // status, stop and recover delegate the same way
};
```

[Target interface](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/modules/outloud-recorder/index.ts#L22-L42) · [Kotlin adapter](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/modules/outloud-recorder/android/src/main/java/expo/modules/outloudrecorder/OutloudRecorderModule.kt#L15-L55) · [Recorder notes](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/mobile/modules/outloud-recorder/README.md)

### Proxy: installation-scoped data access

**Where it is used.** `backend/rehearsals/ownership.py`, and all 21 public-service models in `rehearsals/models.py`. This is a protection proxy built as a **Django custom manager**, not as a separate proxy class. `Model.objects` keeps the normal QuerySet interface, but every query passes through `InstallationManager`, which admits only the caller's rows.

**Problem and change.** The public ONE Store service shares one database across all installations. Every view, service and worker must see only the calling installation's data. Models are still being added, and a filter written by hand in each query would eventually be missed. One missed filter would expose another user's recordings.

**Why Proxy, and alternatives.** Callers keep using `Deck.objects` and `Attempt.objects` exactly as before, and the manager adds the access check. The installation comes from a context variable that the request middleware sets from the bearer token. Workers set it through `run_owned`. Passing the installation through every function would have changed hundreds of call sites. A database per installation would not fit the shared US$50 budget and the single worker queue. PostgreSQL row-level security would hide the rule from Django tests.

| Component | Role |
| --- | --- |
| Subject (`QuerySet` through `Model.objects`) | The interface every caller already uses. |
| Proxy (`InstallationManager`) | Returns the same QuerySet type, filtered by the model's `installation_lookup` path, such as `deck__installation_id`. |
| Access context (`installation_scope`) | Set by `InstallationMiddleware` for each request and by `run_owned` for each task. Unset on the reviewer service, which therefore runs unscoped. |
| Real subject (`_base_manager`) | Unfiltered access, used only inside the proxy and its ownership checks. |

**Benefit.** Isolation is enforced once, in the data layer. A new model is protected by inheriting `InstallationOwned` and naming its lookup path. Requests for another installation's IDs return `404`, as if the rows did not exist.

```python
class InstallationManager(models.Manager):
    def get_queryset(self):
        rows = super().get_queryset()
        installation_id = current_installation_id()
        if installation_id is None:
            return rows  # reviewer service: no proxy check
        owner = models.Q(**{self.model.installation_lookup: installation_id})
        return rows.filter(pk__in=self.model._base_manager.filter(owner).values("pk"))

class InstallationOwned(models.Model):
    objects = InstallationManager()

class Slide(InstallationOwned):
    installation_lookup = "deck__installation_id"
```

The code is shortened from the source, which also accepts alternate lookup paths. [Manager](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/ownership.py#L28-L49) · [Middleware](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/public_access.py#L124-L141) · [Worker scope](https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/dd20a7e023bc26ce7debbc01180de7b240d0fcf9/backend/rehearsals/ownership.py#L59-L68)
