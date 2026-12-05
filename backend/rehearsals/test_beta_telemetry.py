"""Beta telemetry on the server: timing lines, the feedback timing report and GA4 deletion."""
import json
import tempfile
from datetime import datetime, timedelta, timezone as dt_timezone
from io import StringIO
from unittest.mock import Mock, patch

import httpx
from django.core.cache import cache
from django.core.management import call_command
from django.test import SimpleTestCase, TestCase, override_settings
from rest_framework.test import APIClient

from .models import Attempt, Deck, FeedbackRun, Installation
from .services import analytics_deletion

INSTANCE = "0123456789abcdef0123456789abcdef"
GA4 = {"GA4_PROPERTY_ID": "567479403", "GA4_SERVICE_ACCOUNT_FILE": "/run/secrets/ga4.json"}


class RequestTimingTests(TestCase):
    def test_logs_the_route_template_without_ids_or_query(self):
        deck = "6f1c1d2e-0000-4000-8000-000000000001"
        with self.assertLogs("outloud.timing", "INFO") as logs:
            APIClient().get(f"/api/decks/{deck}/?name=private")
        line = json.loads(logs.records[-1].getMessage())
        self.assertEqual(line["route"], "/api/decks/<uuid:deck_id>/")
        self.assertEqual(line["method"], "GET")
        self.assertIsInstance(line["status"], int)
        self.assertGreaterEqual(line["ms"], 0)
        self.assertEqual(set(line), {"route", "method", "status", "ms"})
        self.assertNotIn(deck, logs.output[-1])
        self.assertNotIn("private", logs.output[-1])

    def test_unknown_paths_are_not_logged_verbatim(self):
        with self.assertLogs("outloud.timing", "INFO") as logs:
            APIClient().get("/nothing/here/abc123/")
        self.assertEqual(json.loads(logs.records[-1].getMessage())["route"], "unresolved")


@override_settings(OUTLOUD_PUBLIC_SERVICE=True, MEDIA_URL="/store/media/",
                   ROOT_URLCONF="rehearsals.test_public_installations",
                   CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache",
                                       "LOCATION": "beta-telemetry-tests"}})
class WithdrawalDeletesAnalyticsTests(TestCase):
    def setUp(self):
        cache.clear()
        media = tempfile.TemporaryDirectory()
        self.addCleanup(media.cleanup)
        self.enterContext(override_settings(MEDIA_ROOT=media.name))
        self.client = APIClient()
        token = self.client.post("/api/installations/").json()["token"]
        self.client.credentials(HTTP_AUTHORIZATION="Bearer " + token)
        self.queue = self.enterContext(patch("rehearsals.tasks.delete_analytics_user.delay"))

    def withdraw(self, instance=None):
        headers = {} if instance is None else {"HTTP_X_ANALYTICS_INSTANCE": instance}
        response = self.client.delete("/api/installations/current/", **headers)
        self.assertEqual(response.status_code, 204, response.content)
        self.assertFalse(Installation.objects.exists())

    @override_settings(**GA4)
    def test_withdrawal_with_diagnostics_queues_ga4_deletion(self):
        self.withdraw(INSTANCE)
        self.queue.assert_called_once_with(INSTANCE)

    @override_settings(**GA4)
    def test_no_header_or_a_malformed_one_queues_nothing(self):
        self.withdraw("not an id; drop table")
        self.queue.assert_not_called()

    @override_settings(**GA4)
    def test_withdrawal_succeeds_when_the_queue_is_down(self):
        self.queue.side_effect = ConnectionError
        with self.assertLogs("rehearsals.public_access", "WARNING"):
            self.withdraw(INSTANCE)

    @override_settings(GA4_PROPERTY_ID="", GA4_SERVICE_ACCOUNT_FILE="")
    def test_unconfigured_server_skips_ga4(self):
        self.withdraw(INSTANCE)
        self.queue.assert_not_called()


@override_settings(**GA4)
class SubmitUserDeletionTests(SimpleTestCase):
    def setUp(self):
        self.enterContext(patch.object(analytics_deletion, "_access_token", return_value="token"))
        self.post = self.enterContext(patch.object(analytics_deletion.httpx, "post"))

    def test_sends_the_instance_to_the_property(self):
        self.post.return_value = Mock(status_code=200)
        self.assertTrue(analytics_deletion.submit_user_deletion(INSTANCE))
        url = self.post.call_args.args[0]
        self.assertEqual(url, "https://analyticsadmin.googleapis.com/v1alpha/properties/567479403:submitUserDeletion")
        self.assertEqual(self.post.call_args.kwargs["json"], {"appInstanceId": INSTANCE})
        self.assertEqual(self.post.call_args.kwargs["headers"], {"Authorization": "Bearer token"})

    def test_rate_limits_server_errors_and_network_failures_retry(self):
        for outcome in (Mock(status_code=429), Mock(status_code=503), httpx.ConnectError("down")):
            self.post.reset_mock(return_value=True, side_effect=True)
            if isinstance(outcome, Exception):
                self.post.side_effect = outcome
            else:
                self.post.return_value = outcome
            with self.assertRaises(analytics_deletion.TransientDeletionError):
                analytics_deletion.submit_user_deletion(INSTANCE)

    def test_permanent_refusal_is_logged_without_the_instance(self):
        self.post.return_value = Mock(status_code=403)
        with self.assertLogs("rehearsals.services.analytics_deletion", "WARNING") as logs:
            self.assertFalse(analytics_deletion.submit_user_deletion(INSTANCE))
        self.assertNotIn(INSTANCE, "".join(logs.output))

    def test_invalid_or_unconfigured_never_calls_google(self):
        self.assertFalse(analytics_deletion.submit_user_deletion("../etc"))
        with override_settings(GA4_PROPERTY_ID=""):
            self.assertFalse(analytics_deletion.submit_user_deletion(INSTANCE))
        self.post.assert_not_called()


class FeedbackTimingReportTests(TestCase):
    def test_reports_aggregate_times_and_failures_for_kst_days(self):
        deck = Deck.objects.create(title="Synthetic deck", page_count=1)
        attempt = Attempt.objects.create(deck=deck, duration_ms=1000)
        start = datetime(2026, 12, 7, 0, 30, tzinfo=dt_timezone.utc)  # 09:30 KST, Dec 7
        for seconds in (10, 20, 30, 40):
            FeedbackRun.objects.create(attempt=attempt, fingerprint=f"r{seconds}", queued_at=start,
                                       finished_at=start + timedelta(seconds=seconds), status="completed")
        FeedbackRun.objects.create(attempt=attempt, fingerprint="failed", queued_at=start,
                                   finished_at=start, status="failed")
        FeedbackRun.objects.create(attempt=attempt, fingerprint="before", status="completed",
                                   queued_at=datetime(2026, 12, 6, 14, 59, tzinfo=dt_timezone.utc))
        out = StringIO()
        call_command("beta_feedback_timing", "--since", "2026-12-07", "--until", "2026-12-11", stdout=out)
        report = json.loads(out.getvalue())
        self.assertEqual(report["runs"], 5)
        self.assertEqual(report["by_status"]["failed"], 1)
        self.assertEqual(report["failure_rate"], 0.2)
        self.assertEqual(report["completed_seconds"], {"median": 30.0, "p90": 40.0, "max": 40.0})
        self.assertNotIn(str(attempt.pk), out.getvalue())
