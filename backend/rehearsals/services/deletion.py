"""Delete one deck or one attempt and everything derived from it (US-11, AC-11a to AC-11c).

Claude (Anthropic), 2026-12-12, prompted by Injoon: the presenter's own delete from the app. Rows are removed in the
same order as the retention purge (services/public_retention.py), because these relations use PROTECT; the queries
go through the installation-scoped managers, so a request can only reach its own installation's rows. Files are
removed inside the same transaction: if any file cannot be removed, the rows are kept, so the app's retry finds the
deck again and finishes the job, and the app never reports a deletion that did not happen.
"""
from django.core.files.storage import default_storage
from django.db import transaction
from django.db.models import Q

from .. import models


def _attempt_family(attempts):
    """The attempts plus the answer recordings of their audience questions (QaAnswer protects the question job)."""
    answers = models.QaAnswer.objects.filter(question_job__analysis__attempt__in=attempts).values_list('attempt_id', flat=True)
    return models.Attempt.objects.filter(Q(pk__in=attempts.values('pk')) | Q(pk__in=list(answers)))


def _attempt_files(attempts):
    names = list(attempts.exclude(audio='').values_list('audio', flat=True))
    names += models.CaptureSegment.objects.filter(capture__attempt__in=attempts).exclude(audio='').values_list('audio', flat=True)
    return names


def _delete_attempt_rows(attempts):
    requests = models.FeedbackRequest.objects.filter(coaching_job__analysis__attempt__in=attempts)
    models.FeedbackReservation.objects.filter(request__in=requests).delete()
    requests.delete()
    models.SlideReviewMembership.objects.filter(attempt__in=attempts).delete()
    models.QaAnswer.objects.filter(Q(attempt__in=attempts) | Q(question_job__analysis__attempt__in=attempts)).delete()
    models.TranscriptCorrection.objects.filter(attempt__in=attempts).delete()
    models.FeedbackJob.objects.filter(analysis__attempt__in=attempts).delete()
    models.FeedbackAnalysis.objects.filter(attempt__in=attempts).delete()
    attempts.delete()


class DeletionIncomplete(Exception):
    """Some files could not be removed; the rows were kept for a retry."""


def _remove_files(names):
    failed = []
    for name in dict.fromkeys(n for n in names if n):
        try:
            default_storage.delete(name)
        except OSError:
            failed.append(name)
    if failed:
        raise DeletionIncomplete(failed)


def delete_attempt(attempt):
    with transaction.atomic():
        attempts = _attempt_family(models.Attempt.objects.filter(pk=attempt.pk))
        files = _attempt_files(attempts)
        _delete_attempt_rows(attempts)
        _remove_files(files)


def delete_deck(deck):
    with transaction.atomic():
        decks = models.Deck.objects.filter(pk=deck.pk)
        attempts = _attempt_family(models.Attempt.objects.filter(deck__in=decks))
        files = _attempt_files(attempts)
        files += [deck.pdf.name] if deck.pdf else []
        files += list(models.Slide.objects.filter(deck__in=decks).exclude(image='').values_list('image', flat=True))
        _delete_attempt_rows(attempts)
        requests = models.FeedbackRequest.objects.filter(
            Q(job__description_set__deck__in=decks) | Q(profile_part__job__description_set__deck__in=decks))
        models.FeedbackReservation.objects.filter(request__in=requests).delete()
        requests.delete()
        models.FeedbackJob.objects.filter(description_set__deck__in=decks).delete()
        models.DescriptionJob.objects.filter(description_set__deck__in=decks).delete()
        models.DescriptionSet.objects.filter(deck__in=decks).delete()
        models.PresentationContext.objects.filter(deck__in=decks).delete()
        decks.delete()
        _remove_files(files)
