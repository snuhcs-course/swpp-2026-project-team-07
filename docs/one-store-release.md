# OutLoud public ONE Store release

Build 88 opens the tutorial on first launch, then shows the English or Korean upload disclosure. Users can rehearse locally or enable online coaching without a login or access code. The public API is `https://outloud-team07.koreacentral.cloudapp.azure.com/store/api`. Each installation receives its own credential through the app. Upgrading preserves recordings on the phone. Uploaded reviewer history belongs to the original reviewer service.

## Check provider coverage and set the spending limit

OutLoud uses OpenRouter for scoring and Q&A and ElevenLabs for transcription. The public service enforces a combined **US$50 lifetime limit on its requests**. The course beta ends on December 11, 2026 in Seoul. Public AI can accept new paid requests under the existing cap through December 31, 2026 KST. The production API, worker, and scheduler use `OUTLOUD_PUBLIC_AI_UNTIL=2027-01-01T00:00:00+09:00`. Azure hosting and requests made outside the public service have their own billing. Store provider credentials only in the private server environment.

The public PostgreSQL ledger reserves money before each provider call, including retries, translations and recording segments. OpenRouter requests pin the model and provider, disable tools and web search, and reserve for the full input context, requested output and possible routing charges. A verified final bill releases the unused reservation, including when the provider reports it stopped at its output-token limit. Unexpected tool or separately billed routing activity stops new work. Scribe uses the length of the normalized mono recording and rounds each call up to a whole minute at the configured hourly ceiling. A request that exceeds the remaining allowance stops before dispatch. Keep the ledger across releases and reconcile outstanding charges after any database restore.

Check the selected model's context and both providers' rates when changing the deployment. The store's rates must cover the model's most expensive input and output tiers and Scribe's vocabulary hints and minimum billing. A provider-side limit can provide additional protection for activity outside OutLoud. [OpenRouter routing](https://openrouter.ai/docs/guides/routing/provider-selection) · [ElevenLabs speech-to-text](https://elevenlabs.io/docs/overview/capabilities/speech-to-text)

To suspend both providers, clear both keys in the private store environment and recreate the store API, worker and scheduler. The feedback flags control coaching features. Full-recording transcription also checks its own ElevenLabs credential.

## Start the isolated service on Azure

Use a separate checkout at `/srv/outloud-store`. It has its own PostgreSQL, Redis, media volume and worker. The Compose project is `outloud-store`. Only the store nginx joins the additional `outloud-store-ingress` network. The store stack publishes no host ports.

1. In the separate checkout, copy `deploy/store.env.example` to `deploy/.env.store` only on first setup, with mode `600`. Generate unique Django and PostgreSQL secrets on the server. Keep the preexisting tester and study environments in their own directories.
2. Populate the model, verified price ceilings and restricted keys directly in the private store environment. Enable `FEEDBACK_ENABLED`, `FEEDBACK_V3_ENABLED`, `FEEDBACK_V3_AUTO_START` and `INCREMENTAL_CAPTURE_ENABLED` when the accounts are ready. Running with empty credentials permits infrastructure and ownership testing.
3. Apply migrations and start the stack. Use the candidate's reviewed image tag. On a shared VM, check available memory, disk space and the health of the tester and study workloads before and after starting it.

```sh
cd /srv/outloud-store
store() { sudo docker compose --env-file deploy/.env.store -f compose.production.yaml -f compose.store.yaml "$@"; }
store build api
store up -d --wait db redis
store run --rm --no-deps -T api python manage.py migrate
store up -d --wait api worker scheduler proxy
store ps
store exec -T worker celery -A config inspect ping
```

4. Connect the existing Caddy to the store nginx with the additional network and route mount in `compose.store-edge.yaml`. Add `import /etc/caddy/store-route/*.caddy` inside the existing live HTTPS site, before its catch-all. Preserve the live study routes and reviewer authentication. Validate the merged Caddyfile with the running Caddy version and retain its previous configuration for rollback. Recheck the existing services after enabling the route. Removing the store route and disconnecting its ingress network rolls back public access while preserving its data and spending ledger.
5. Check the public `/store/privacy/` and `/store/api/health/` URLs over trusted HTTPS. Verify two installations can upload the same PDF independently and only access their own recordings, slide images, scores and Q&A. Check that the original reviewer URL still requires its existing code. The automated edge check is `python3 deploy/test_public_edge.py` on a workstation with Docker.

## Installable QA build

The build 89 release includes the ARM64 tester APK, the unsigned four-architecture APK for the team signer, and a SHA-256 checksum for each. On a phone, install `OutLoud-QA-0.1.0-89-arm64.apk` and open **OutLoud QA**. [GitHub beta release](https://github.com/snuhcs-course/swpp-2026-project-team-07/releases/tag/outloud-beta-v89-20261129)

To reproduce the QA package, check out `outloud-beta-v89-20261129` separately. In `mobile/app.json`, set the Expo name to `OutLoud QA`, slug to `outloud-team07-bugqa`, scheme to `outloud-bugqa`, version to `0.1.0` and Android package to `com.team07.outloud.bugqa`. Keep Android version code 89. Use the store environment and Expo prebuild commands below. From `mobile/android`, run `./gradlew :app:assembleRelease -PreactNativeArchitectures=arm64-v8a`. The generated project's release configuration uses its Android debug key for this QA package. Android needs the same QA certificate to update an existing QA installation.

## Build and sign the Android App Bundle

This candidate uses Android package `com.team07.outloud.store`, version `0.1.0` and version code `99`. The original ONE Store app uses `com.team07.outloud`. Android gives each package its own local library and online coaching installation. Build the new package with Node 24 and Android SDK Platform 36. The bundle build was verified with JDK 21.

The beta diagnostics build (version code `100`) needs the Firebase config for project `outloud-team07`. Download `google-services.json` for app `com.team07.outloud.store` from the Firebase console (Project settings, Your apps) and copy it to `mobile/google-services.json` before prebuild. The file is ignored by git. Crashlytics needs no extra step for ONE Store-managed signing, because re-signing does not change the JavaScript or R8 mapping it uploads.

```sh
cd mobile
npm ci
cp /path/to/google-services.json ./google-services.json
export EXPO_PUBLIC_ACCESS_MODE=store
export EXPO_PUBLIC_REQUIRE_DEMO_CODE=0
export EXPO_PUBLIC_API_URL=https://outloud-team07.koreacentral.cloudapp.azure.com/store/api
npx expo prebuild --platform android --no-install
npm run check
npm run bundle:android
cd android
./gradlew --init-script ../one-store-release.init.gradle :app:bundleRelease \
  -PreactNativeArchitectures=armeabi-v7a,arm64-v8a,x86,x86_64
```

The build produces `app/build/outputs/bundle/release/app-release.aab`. For this new listing, choose ONE Store-managed app signing. ONE Store generates and holds the app signing key. Sign the bundle with the separate upload key and enroll its public certificate when ONEconsole requests it. The upload credential can be reissued if it is lost. Keep the encrypted upload keystore and its password in approved team storage. [ONE Store key management](https://dev.onestore.net/devpoc/support/news/noticeView.omp?noticeId=33127)

```sh
jarsigner -keystore "$TEAM07_UPLOAD_KEYSTORE" -storetype PKCS12 \
  -signedjar OutLoud-Managed-0.1.0-99.aab app/build/outputs/bundle/release/app-release.aab "$TEAM07_UPLOAD_ALIAS"
jarsigner -verify OutLoud-Managed-0.1.0-99.aab
shasum -a 256 OutLoud-Managed-0.1.0-99.aab > OutLoud-Managed-0.1.0-99.aab.sha256
```

Use bundletool to validate the signed bundle and confirm the package, version, and all four Android architectures. Save the public upload certificate and the store-managed signing certificate fingerprints with the listing record. Store updates use the same package and a higher version code.

## Beta telemetry on the server

Each API request writes one `timing` line to stdout with the route pattern, method, status and milliseconds. Read them with `docker compose logs backend | grep ' timing '`. For feedback response times during the beta, run `python manage.py beta_feedback_timing --since 2026-12-07 --until 2026-12-11` (KST days); it prints counts, failure rate, and median, p90 and max seconds.

To delete a tester's Google Analytics records when they withdraw upload consent, create a service account in the Firebase project, add its email to the GA4 property with the Editor role, and mount its key file on the backend and worker. Set `GA4_PROPERTY_ID=567479403` and `GA4_SERVICE_ACCOUNT_FILE=/run/secrets/ga4.json`. Without these variables the server skips the request; the app still resets its own analytics data.

## Verify the signed file and submit

- On a clean Android install, cold-launch the signed APK without a tester code. Decline uploads, open Seoul, record and play back locally. Open the privacy policy and explicitly enable coaching.
- In a fresh workspace, open the bundled seven-slide Seoul deck and check the title, middle and last slides. Confirm that content slides show grounded cues. A title-only slide can have none. Import a different multi-slide PDF, record a short rehearsal, wait for a real transcript and grounded score, then generate and answer a Q&A question. Check the provider receipts and lifetime ledger. Keep recordings and keys out of release evidence.
- Verify a generated APK launches under the new package, then test the ONE Store-delivered build when review allows it. Existing users install the new package separately and start with a fresh local library.
- Upload the signed bundle to the new ONEconsole product with the current privacy-policy URL and matching listing disclosures. Select manual application after review to control the launch date.
