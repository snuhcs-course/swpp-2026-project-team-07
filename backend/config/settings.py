# AI-generated/modified with OpenAI Codex, Iteration 1 (2026-09-26 to 2026-10-09).
# Attribution/review scope: https://github.com/snuhcs-course/swpp-2026-project-team-07/blob/42c2154a54e209f4c9e931fd4db5777d6816c3d6/docs/history/ai-collaboration-validation-iteration-1-retired-2026-10-09.md#ai-code-markers
import os
from pathlib import Path

from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")
OUTLOUD_PUBLIC_SERVICE = os.getenv("OUTLOUD_PUBLIC_SERVICE", "0") == "1"
DEBUG = os.getenv("DJANGO_DEBUG", "1") == "1" and not OUTLOUD_PUBLIC_SERVICE
SECRET_KEY = os.getenv("DJANGO_SECRET_KEY", "outloud-local-development-only")
if not DEBUG and SECRET_KEY in {
    "outloud-local-development-only",
    "local-development-only-change-before-deployment",
}:
    raise RuntimeError("Set a private DJANGO_SECRET_KEY before deploying.")
ALLOWED_HOSTS = os.getenv(
    "DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1,10.0.2.2,testserver"
).split(",")
INSTALLED_APPS = ["django.contrib.contenttypes", "rest_framework", "rehearsals", "public_billing"]
MIDDLEWARE = [
    "rehearsals.request_timing.RequestTimingMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
    "rehearsals.public_access.InstallationMiddleware",
]
ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.getenv("POSTGRES_DB", "outloud"),
        "USER": os.getenv("POSTGRES_USER", "outloud"),
        "PASSWORD": os.getenv("POSTGRES_PASSWORD", "outloud-local-only"),
        "HOST": os.getenv("POSTGRES_HOST", "127.0.0.1"),
        "PORT": os.getenv("POSTGRES_PORT", "5432"),
        "OPTIONS": {"connect_timeout": 3},
    }
}
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
TIME_ZONE = "UTC"
USE_TZ = True
MEDIA_ROOT = BASE_DIR / "media"
if OUTLOUD_PUBLIC_SERVICE:
    MEDIA_URL = "/store/media/"
REST_FRAMEWORK = {
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_AUTHENTICATION_CLASSES": [],
    "UNAUTHENTICATED_USER": None,
}
# The reviewer edge and the installation middleware protect their respective hosted APIs.
CELERY_BROKER_URL = os.getenv("CELERY_BROKER_URL", "redis://127.0.0.1:6379/0")
if OUTLOUD_PUBLIC_SERVICE:
    # All Gunicorn workers share the enrollment limit. This Redis belongs to the store.
    CACHES = {"default": {"BACKEND": "django.core.cache.backends.redis.RedisCache",
                          "LOCATION": CELERY_BROKER_URL,
                          "OPTIONS": {"socket_connect_timeout": 2, "socket_timeout": 2}}}
CELERY_TASK_TRACK_STARTED = True
CELERY_TASK_TIME_LIMIT = 300
CELERY_BROKER_CONNECTION_RETRY_ON_STARTUP = True

# PostgreSQL rows are the queue authority; Beat only wakes the recovery task.
CELERY_BEAT_SCHEDULE = {"recover-processing": {"task": "rehearsals.tasks.recover_work", "schedule": 30.0}}
if OUTLOUD_PUBLIC_SERVICE:
    CELERY_BEAT_SCHEDULE["purge-expired-installations"] = {
        "task": "rehearsals.tasks.purge_store_installations", "schedule": 3600.0,
    }
CELERY_TASK_PUBLISH_RETRY = False

# Beta telemetry: request timing lines (route template, status, ms) go to stdout for `docker logs`.
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"timing": {"format": "%(asctime)s timing %(message)s"}},
    "handlers": {"timing": {"class": "logging.StreamHandler", "formatter": "timing"}},
    "loggers": {"outloud.timing": {"handlers": ["timing"], "level": os.getenv("OUTLOUD_TIMING_LOG", "INFO"),
                                   "propagate": False}},
}
# GA4 deletion on consent withdrawal. Unset in development: the server then skips the call.
GA4_PROPERTY_ID = os.getenv("GA4_PROPERTY_ID", "")
GA4_SERVICE_ACCOUNT_FILE = os.getenv("GA4_SERVICE_ACCOUNT_FILE", "")
CELERY_BROKER_TRANSPORT_OPTIONS = {"socket_connect_timeout": 2, "socket_timeout": 2}
