"""Per-installation daily transcription limit (Build 102, 2026-12-12).

John: no one may send, say, a 100-hour recording to transcription. Each installation may send at most
OUTLOUD_DAILY_AUDIO_MINUTES (default 120) minutes of audio per Korean calendar day; "none" turns the limit off.
Checked and counted on the server right before the provider request, so the app cannot bypass it.
"""
import os
import re
from datetime import datetime
from zoneinfo import ZoneInfo

from django.db import IntegrityError, transaction
from django.db.models import F

DEFAULT_MINUTES = 120
KST = ZoneInfo('Asia/Seoul')
CODE = 'daily_audio_limit'
MESSAGE = "You've reached today's AI limit. Your recording is saved on this phone; try again tomorrow."


class DailyLimitReached(Exception):
    code = CODE

    def __init__(self):
        super().__init__(MESSAGE)


def limit_seconds():
    value = os.environ.get('OUTLOUD_DAILY_AUDIO_MINUTES', '').strip().lower()
    if value == 'none':
        return None
    if re.fullmatch(r'[0-9]{1,6}', value) and int(value) > 0:
        return int(value) * 60
    return DEFAULT_MINUTES * 60


def reserve(installation_id, duration_ms, now=None):
    """Count this clip for today or raise DailyLimitReached. No installation (local/dev data) is not limited."""
    limit = limit_seconds()
    if limit is None or installation_id is None:
        return
    seconds = max(0.0, float(duration_ms or 0) / 1000)
    day = (now or datetime.now(KST)).astimezone(KST).date()
    from .models import DailyAudioUsage
    with transaction.atomic():
        try:
            with transaction.atomic():
                DailyAudioUsage.objects.get_or_create(installation_id=installation_id, day=day)
        except IntegrityError:
            pass
        updated = DailyAudioUsage.objects.filter(installation_id=installation_id, day=day,
                                                 seconds__lte=limit - seconds).update(seconds=F('seconds') + seconds)
    if not updated:
        raise DailyLimitReached()
