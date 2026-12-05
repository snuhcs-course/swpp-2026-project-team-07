"""Ask Google Analytics to delete a withdrawn installation's beta diagnostics.

The app sends its Firebase app instance ID only when the person had turned beta diagnostics on and
then withdraws upload consent. The server keeps the ID only in this task's message and never stores it.
"""
import logging
import re

import httpx
from django.conf import settings

logger = logging.getLogger(__name__)
INSTANCE = re.compile(r"[A-Za-z0-9]{1,64}", re.ASCII)
SCOPE = "https://www.googleapis.com/auth/analytics.edit"
ENDPOINT = "https://analyticsadmin.googleapis.com/v1alpha/properties/{}:submitUserDeletion"


class TransientDeletionError(Exception):
    """Google could not take the request now; the task retries."""


def valid_instance(value):
    return value if isinstance(value, str) and INSTANCE.fullmatch(value) else None


def configured():
    return bool(settings.GA4_PROPERTY_ID and settings.GA4_SERVICE_ACCOUNT_FILE)


class _HttpxRequest:
    """google-auth transport for the token exchange, using the httpx client the server already ships."""

    def __call__(self, url, method="GET", body=None, headers=None, timeout=10, **kwargs):
        from google.auth import exceptions
        from google.auth.transport import Response
        try:
            reply = httpx.request(method, url, content=body, headers=headers, timeout=timeout)
        except httpx.HTTPError as error:
            raise exceptions.TransportError(error) from error

        class _Reply(Response):
            status = reply.status_code
            headers = reply.headers
            data = reply.content
        return _Reply()


def _access_token():
    from google.oauth2 import service_account
    credentials = service_account.Credentials.from_service_account_file(
        settings.GA4_SERVICE_ACCOUNT_FILE, scopes=[SCOPE])
    credentials.refresh(_HttpxRequest())
    return credentials.token


def submit_user_deletion(app_instance_id):
    """Return True when Google accepted the request, False when it is skipped or refused for good."""
    instance = valid_instance(app_instance_id)
    if instance is None or not configured():
        return False
    try:
        reply = httpx.post(ENDPOINT.format(settings.GA4_PROPERTY_ID),
                           headers={"Authorization": "Bearer " + _access_token()},
                           json={"appInstanceId": instance}, timeout=10)
    except Exception as error:  # token exchange or network failure
        raise TransientDeletionError(type(error).__name__) from error
    if reply.status_code == 429 or reply.status_code >= 500:
        raise TransientDeletionError(str(reply.status_code))
    if reply.status_code >= 400:
        # Never log the instance ID or Google's body, which may echo it.
        logger.warning("GA4 user deletion refused: HTTP %s", reply.status_code)
        return False
    return True
