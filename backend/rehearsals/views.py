# AI-generated/modified with OpenAI Codex, Iteration 1 (2026-09-26 to 2026-10-09).
# Attribution/review scope: https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/42c2154a54e209f4c9e931fd4db5777d6816c3d6/docs/history/ai-collaboration-validation-iteration-1-retired-2026-10-09.md#ai-code-markers
from django.conf import settings
from django.db import connection
from django.shortcuts import get_object_or_404
import json
from redis import Redis
from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from .models import Deck, Attempt
from .serializers import AttemptMetadataSerializer, ProcessSerializer
from .services.processing import admit, ProcessConflict
from django.utils import timezone
from .services.storage import store_deck, store_attempt
from .services.deletion import DeletionIncomplete, delete_attempt, delete_deck
from .services.coaching import read as read_feedback, transcript_identity


def deck_data(deck, request):
    return {"id": str(deck.id), "title": deck.title, "page_count": deck.page_count,
            "pdf_url": request.build_absolute_uri(deck.pdf.url),
            "slides": [{"deck_id": str(deck.id), "slide_index": slide.slide_index,
                        "image_url": request.build_absolute_uri(slide.image.url),
                        "extracted_text": slide.extracted_text} for slide in deck.slides.all()]}


def attempt_data(attempt, request):
    # Explicit public whitelist: never serialize private request bodies or hashes.
    transcript = attempt.transcript
    if isinstance(transcript, dict):
        transcript = {"text": transcript.get("text", ""), "words": [
            {key: word.get(key) for key in ("text", "start_ms", "end_ms")}
            for word in transcript.get("words", []) if isinstance(word, dict)]}
    received = attempt.provider_requests.filter(raw_received_at__isnull=False).order_by('-generation').first()
    latest = attempt.provider_requests.order_by('-generation').first()
    return {"attempt_id": str(attempt.id), "deck_id": str(attempt.deck_id),
            "status": attempt.status, "transcript": transcript,
            "transcript_id": transcript_identity(attempt), "feedback_analysis": read_feedback(attempt.pk),
            "feedback": attempt.feedback, "feedback_state": attempt.feedback_state, "error": attempt.error,
            "duration_ms": attempt.duration_ms, "slide_events": attempt.slide_events,
            "audience": attempt.audience, "created_at": attempt.created_at,
            "audio_url": request.build_absolute_uri(attempt.audio.url) if attempt.audio else None,
            "processing_state": attempt.processing_state, "processing_revision": attempt.processing_revision,
            "failed_stage": attempt.failed_stage or None,
            "retry_available": attempt.status == 'failed' and (not attempt.retry_at or attempt.retry_at <= timezone.now()),
            "retry_at": attempt.retry_at, "requires_confirmation": attempt.processing_state == 'needs_confirmation',
            "partial_available": {"transcript": transcript is not None, "alignment": attempt.visits is not None},
            "visits": attempt.visits, "metrics": attempt.metrics, "analysis_outcome": attempt.analysis_outcome or None,
            "provenance": {"provider": received.provider if received else latest.provider if latest else None,
                "model": received.model if received else latest.model if latest else None,
                "generation": received.generation if received else latest.generation if latest else None,
                "outcome": received.outcome if received else latest.outcome if latest else None,
                "speech_gate": 'silero-vad' if attempt.analysis_outcome == 'no_speech' or received else None}}


@api_view(["POST"])
def process_attempt(request, attempt_id):
    serializer = ProcessSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    get_object_or_404(Attempt, pk=attempt_id)
    try:
        attempt = admit(attempt_id, serializer.validated_data)
    except ProcessConflict as error:
        return Response({"error": {"code": error.code, "message": error.message}}, status=409)
    return Response(attempt_data(attempt, request), status=200 if attempt.status == 'completed' else 202)


@api_view(["POST"])
def decks(request):
    title = request.data.get("title", "Presentation")
    if not isinstance(title, str) or not 1 <= len(title.strip()) <= 255:
        raise ValidationError("Title must contain 1 to 255 characters.")
    deck = store_deck(request.FILES.get("file"), title.strip())
    data = deck_data(deck, request)
    slides = data.pop("slides")
    return Response({"deck": data, "slides": slides}, status=201)


@api_view(["GET", "DELETE"])
def deck_detail(request, deck_id):
    deck = get_object_or_404(Deck, id=deck_id)
    if request.method == "DELETE":
        return _deleted(delete_deck, deck)
    return Response(deck_data(deck, request))


def _deleted(delete, target):
    """204 once rows and files are gone; 500 with a retryable code if a file could not be removed (AC-11c)."""
    try:
        delete(target)
    except DeletionIncomplete:
        return Response({"error": {"code": "deletion_incomplete",
                                   "message": "Some saved files could not be removed. Try again."}}, status=500)
    return Response(status=204)


@api_view(["GET"])
def deck_attempts(request, deck_id):
    deck = get_object_or_404(Deck, id=deck_id)
    # Live capture uses its progress API until full playback and transcript exist.
    return Response([attempt_data(a, request) for a in deck.attempts.filter(qa_answer__isnull=True)
                     .exclude(capture__finalized=False).order_by("-created_at")])


@api_view(["POST"])
def attempts(request):
    try:
        metadata = json.loads(request.data.get("metadata", ""))
    except (TypeError, ValueError) as exc:
        raise ValidationError("Provide JSON recording metadata.") from exc
    serializer = AttemptMetadataSerializer(data=metadata)
    serializer.is_valid(raise_exception=True)
    attempt = store_attempt(request.FILES.get("audio"), serializer.validated_data)
    if attempt is None:
        return Response({"error": {"code": "attempt_conflict", "message": "This attempt ID already belongs to different content."}}, status=409)
    return Response({"attempt_id": str(attempt.id), "status": attempt.status}, status=201)


@api_view(["GET", "DELETE"])
def attempt_detail(request, attempt_id):
    attempt = get_object_or_404(Attempt, id=attempt_id)
    if request.method == "DELETE":
        return _deleted(delete_attempt, attempt)
    return Response(attempt_data(attempt, request))


@api_view(["GET"])
def health(request):
    # Liveness only; this never claims that PostgreSQL, Redis, or a worker is ready.
    return Response(
        {
            "service": "outloud-api",
            "status": "ok",
            "api_version": "v1",
            "scaffold": True,
        }
    )


@api_view(["GET"])
def ready(request):
    dependencies = {}
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        dependencies["database"] = "reachable"
    except Exception:
        dependencies["database"] = "unavailable"
    try:
        with Redis.from_url(
            settings.CELERY_BROKER_URL, socket_connect_timeout=2, socket_timeout=2
        ) as client:
            client.ping()
        dependencies["broker"] = "reachable"
    except Exception:
        dependencies["broker"] = "unavailable"
    ok = all(value == "reachable" for value in dependencies.values())
    return Response(
        {"dependencies": dependencies, "worker": "not_checked"},
        status=200 if ok else 503,
    )


@api_view(["GET", "POST"])
def feature_pending(request, feature, attempt_id=None):
    return Response(
        {
            "error": {
                "code": "not_implemented",
                "message": f"{feature} is a teammate implementation task.",
            }
        },
        status=501,
    )
