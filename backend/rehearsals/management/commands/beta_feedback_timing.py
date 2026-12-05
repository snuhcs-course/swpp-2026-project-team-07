"""Beta telemetry: aggregate feedback-run response times for the beta report. Prints totals only."""
import json
from datetime import datetime, time, timedelta, timezone as dt_timezone
from zoneinfo import ZoneInfo

from django.core.management.base import BaseCommand, CommandError

from rehearsals.models import FeedbackRun
from rehearsals.ownership import installation_scope

KST = ZoneInfo("Asia/Seoul")


def percentile(sorted_values, fraction):
    if not sorted_values:
        return None
    index = min(len(sorted_values) - 1, max(0, round(fraction * (len(sorted_values) - 1))))
    return round(sorted_values[index], 1)


def summarize(rows):
    """rows: (status, queued_at, finished_at). Seconds are queue-to-finish for completed runs."""
    counts = {status: 0 for status in FeedbackRun.Status.values}
    seconds = []
    for status, queued_at, finished_at in rows:
        counts[status] = counts.get(status, 0) + 1
        if status == FeedbackRun.Status.COMPLETED and queued_at and finished_at:
            seconds.append(max(0.0, (finished_at - queued_at).total_seconds()))
    seconds.sort()
    ended = counts["completed"] + counts["failed"]
    return {"runs": sum(counts.values()), "by_status": counts,
            "failure_rate": round(counts["failed"] / ended, 4) if ended else None,
            "completed_seconds": {"median": percentile(seconds, 0.5), "p90": percentile(seconds, 0.9),
                                  "max": round(seconds[-1], 1) if seconds else None}}


def kst_day(value, end=False):
    try:
        day = datetime.strptime(value, "%Y-%m-%d").date()
    except ValueError:
        raise CommandError("Dates use YYYY-MM-DD (KST).") from None
    if end:
        day += timedelta(days=1)
    return datetime.combine(day, time(), KST).astimezone(dt_timezone.utc)


class Command(BaseCommand):
    help = "Summarize feedback-run response times (queued to finished) between two KST dates."

    def add_arguments(self, parser):
        parser.add_argument("--since", required=True, help="First KST day, YYYY-MM-DD")
        parser.add_argument("--until", required=True, help="Last KST day, YYYY-MM-DD (inclusive)")

    def handle(self, *args, **options):
        start, end = kst_day(options["since"]), kst_day(options["until"], end=True)
        if end <= start:
            raise CommandError("--until must not be before --since.")
        with installation_scope(None):
            rows = FeedbackRun.objects.filter(queued_at__gte=start, queued_at__lt=end).values_list(
                "status", "queued_at", "finished_at")
            report = summarize(rows.iterator())
        report.update({"since_kst": options["since"], "until_kst": options["until"]})
        self.stdout.write(json.dumps(report, indent=2))
