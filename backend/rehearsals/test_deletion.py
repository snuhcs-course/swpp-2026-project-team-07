"""US-11: the presenter deletes a deck or an attempt (Claude (Anthropic), 2026-12-12). Invented fixtures only."""
import hashlib
import tempfile
import uuid
from pathlib import Path
from unittest.mock import patch

from django.core.cache import cache
from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from .models import (Attempt, CaptureSegment, CaptureSession, Deck, FeedbackAnalysis, Installation,
                     PresentationContext, Slide, TranscriptCorrection)
from .test_public_installations import urlpatterns  # noqa: F401  (ROOT_URLCONF below)


@override_settings(OUTLOUD_PUBLIC_SERVICE=True, MEDIA_URL="/store/media/", ROOT_URLCONF="rehearsals.test_public_installations",
                   CACHES={"default": {"BACKEND": "django.core.cache.backends.locmem.LocMemCache",
                                       "LOCATION": "deletion-tests"}})
class PresenterDeletionTests(TestCase):
    def setUp(self):
        cache.clear()
        self.media = tempfile.TemporaryDirectory()
        self.addCleanup(self.media.cleanup)
        self.enterContext(override_settings(MEDIA_ROOT=self.media.name))
        self.a, self.a_owner = self.enroll()
        self.b, self.b_owner = self.enroll()
        self.deck, self.attempts, self.files = self.fixture(self.a_owner, "a")
        self.other_deck, self.other_attempts, self.other_files = self.fixture(self.a_owner, "a-other")
        self.b_deck, self.b_attempts, self.b_files = self.fixture(self.b_owner, "b")

    def enroll(self):
        client = APIClient()
        token = client.post("/api/installations/").json()["token"]
        client.credentials(HTTP_AUTHORIZATION="Bearer " + token)
        return client, Installation.objects.get(token_hash=hashlib.sha256(token.encode()).hexdigest())

    def file(self, owner, name):
        relative = f"i/{owner.pk}/{name}"
        path = Path(self.media.name, relative)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(b"synthetic deletion fixture")
        return relative

    def fixture(self, owner, tag):
        files = [self.file(owner, f"decks/{tag}.pdf"), self.file(owner, f"slides/{tag}-0.png")]
        deck = Deck.objects.create(installation=owner, title=f"Deck {tag}", page_count=1, pdf=files[0])
        Slide.objects.create(deck=deck, slide_index=0, image=files[1])
        context = PresentationContext.objects.create(deck=deck)
        attempts = []
        for index in range(2):
            audio = self.file(owner, f"recordings/{tag}-{index}.m4a")
            segment = self.file(owner, f"segments/{tag}-{index}.m4a")
            files += [audio, segment]
            attempt = Attempt.objects.create(deck=deck, audio=audio, duration_ms=1000, slide_events=[])
            capture = CaptureSession.objects.create(attempt=attempt, context=context)
            CaptureSegment.objects.create(capture=capture, sequence=0, slide_index=0, start_ms=0, end_ms=1000, audio=segment)
            FeedbackAnalysis.objects.create(attempt=attempt)
            TranscriptCorrection.objects.create(attempt=attempt, base_transcript_id='synthetic')
            attempts.append(attempt)
        return deck, attempts, files

    def exists(self, files):
        return [Path(self.media.name, name).exists() for name in files]

    def test_deleting_a_deck_removes_its_attempts_media_and_results_and_nothing_else(self):
        response = self.a.delete(f"/api/decks/{self.deck.pk}/")
        self.assertEqual(response.status_code, 204, response.content)
        self.assertFalse(Deck.objects.filter(pk=self.deck.pk).exists())
        self.assertFalse(Attempt.objects.filter(pk__in=[a.pk for a in self.attempts]).exists())
        self.assertFalse(FeedbackAnalysis.objects.filter(attempt__in=self.attempts).exists())
        self.assertFalse(CaptureSegment.objects.filter(capture__attempt__in=self.attempts).exists())
        self.assertEqual(self.exists(self.files), [False] * len(self.files))
        # Other decks, on this phone and on another one, stay intact (AC-11b).
        self.assertTrue(Deck.objects.filter(pk=self.other_deck.pk).exists())
        self.assertEqual(Attempt.objects.filter(deck=self.other_deck).count(), 2)
        self.assertEqual(self.exists(self.other_files), [True] * len(self.other_files))
        self.assertEqual(self.exists(self.b_files), [True] * len(self.b_files))
        self.assertEqual(self.a.delete(f"/api/decks/{self.deck.pk}/").status_code, 404, "deleting again finds nothing")

    def test_deleting_one_attempt_keeps_the_deck_and_its_other_attempts(self):
        first, second = self.attempts
        self.assertEqual(self.a.delete(f"/api/attempts/{first.pk}/").status_code, 204)
        self.assertFalse(Attempt.objects.filter(pk=first.pk).exists())
        self.assertTrue(Attempt.objects.filter(pk=second.pk).exists())
        self.assertTrue(Deck.objects.filter(pk=self.deck.pk).exists())
        self.assertEqual(self.exists(self.files[2:4]), [False, False])
        self.assertEqual(self.exists(self.files[:2] + self.files[4:]), [True] * 4)
        self.assertEqual(self.a.get(f"/api/attempts/{first.pk}/").status_code, 404, "it can no longer be reopened")

    def test_another_installation_cannot_delete(self):
        self.assertEqual(self.b.delete(f"/api/decks/{self.deck.pk}/").status_code, 404)
        self.assertEqual(self.b.delete(f"/api/attempts/{self.attempts[0].pk}/").status_code, 404)
        self.assertEqual(self.b.delete(f"/api/decks/{uuid.uuid4()}/").status_code, 404)
        self.assertEqual(APIClient().delete(f"/api/decks/{self.deck.pk}/").status_code, 401)
        self.assertTrue(Deck.objects.filter(pk=self.deck.pk).exists())
        self.assertEqual(self.exists(self.files), [True] * len(self.files))

    def test_a_file_that_cannot_be_removed_reports_incomplete_deletion(self):
        with patch("rehearsals.services.deletion.default_storage.delete", side_effect=OSError):
            response = self.a.delete(f"/api/decks/{self.deck.pk}/")
        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.json()["error"]["code"], "deletion_incomplete")
        self.assertTrue(Deck.objects.filter(pk=self.deck.pk).exists(), "rows stay so a retry can finish")
        self.assertEqual(self.a.delete(f"/api/decks/{self.deck.pk}/").status_code, 204, "the retry finishes")
        self.assertFalse(Deck.objects.filter(pk=self.deck.pk).exists())
