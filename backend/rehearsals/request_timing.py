"""Beta telemetry: one log line per API request with its route template, status and duration.

The line never carries the installation, token, client address, query string or any path value:
`/api/attempts/<uuid>/feedback-run/` is logged as its route template, not as the requested URL.
"""
import json
import logging
import time

logger = logging.getLogger("outloud.timing")


def route_template(request):
    match = getattr(request, "resolver_match", None)
    if match is not None and match.route:
        return "/" + match.route.lstrip("/")
    if request.path.startswith("/store/media/"):
        return "media"
    return "unresolved"


class RequestTimingMiddleware:
    """First in MIDDLEWARE so the measured time includes the installation check."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        started = time.perf_counter()
        status = 500
        try:
            response = self.get_response(request)
            status = response.status_code
            return response
        finally:
            elapsed_ms = round((time.perf_counter() - started) * 1000, 1)
            logger.info(json.dumps({"route": route_template(request), "method": request.method,
                                    "status": status, "ms": elapsed_ms}, separators=(",", ":")))
