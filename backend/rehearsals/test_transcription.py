from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest import TestCase
from unittest.mock import patch

import httpx
from .services.alignment import align_words
from .services.transcription import MAX_AUDIO_BYTES, TranscriptionError, transcribe, _normalize


HttpClient = httpx.Client


class TranscriptionTests(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / "sample.wav"
        self.path.write_bytes(b"synthetic mocked audio")
        self.raw = {"text": " Hello, world!", "language_code": "eng", "duration": 2.0,
                    "words": [{"type": "word", "text": "Hello,", "start": 0.0005, "end": 0.9995},
                              {"type": "word", "text": "world!", "start": 1.0, "end": 2.0}]}
        env = patch.dict("os.environ", {"ELEVENLABS_API_KEY": "test-only-key"})
        env.start()
        self.addCleanup(env.stop)

    def request(self, status=200, failure=None, keyterms=()):
        self.calls = []
        def handler(request):
            self.calls.append(request)
            if failure:
                raise failure("private provider detail", request=request)
            return httpx.Response(status, json=self.raw)
        def client(**kwargs):
            self.assertEqual(kwargs["timeout"], 120.0)
            self.assertFalse(kwargs["follow_redirects"])
            return HttpClient(**kwargs, transport=httpx.MockTransport(handler))
        with patch("rehearsals.services.transcription.httpx.Client", side_effect=client):
            return transcribe(self.path, keyterms=keyterms)

    def test_keyterms_are_repeated_multipart_fields_and_fillers_remain(self):
        self.raw = {'text': 'Uh, SNU Buddy', 'words': [
            {'type': 'word', 'text': 'Uh,', 'start': 0, 'end': .2},
            {'type': 'word', 'text': 'SNU', 'start': .3, 'end': .5},
            {'type': 'word', 'text': 'Buddy', 'start': .5, 'end': 1}]}
        result = self.request(keyterms=['SNU Buddy', 'OutLoud'])
        body = self.calls[0].content
        self.assertEqual(body.count(b'name="keyterms"'), 2)
        self.assertIn(b'SNU Buddy', body)
        self.assertIn(b'OutLoud', body)
        self.assertIn(b'name="no_verbatim"\r\n\r\nfalse', body)
        self.assertEqual(result['words'][0]['text'], 'Uh,')

    def test_empty_keyterms_are_omitted_and_invalid_terms_fail_before_network(self):
        self.request()
        self.assertNotIn(b'name="keyterms"', self.calls[0].content)
        for terms in ['text', ['a' * 50], ['one two three four five six'], ['one-two-three-four-five-six'],
                      ['  '], ['bad\\term'], ['word'] * 101, [42]]:
            with self.subTest(terms=terms), patch('rehearsals.services.transcription.httpx.Client') as client:
                with self.assertRaises(TranscriptionError) as caught:
                    transcribe(self.path, keyterms=terms)
                self.assertEqual(caught.exception.code, 'invalid_keyterms')
                client.assert_not_called()

    def test_scribe_request_normalization_and_alignment(self):
        result = self.request()
        self.assertEqual(len(self.calls), 1)
        self.assertEqual(str(self.calls[0].url), "https://api.elevenlabs.io/v1/speech-to-text")
        for value in [b'scribe_v2', b'timestamps_granularity', b'no_verbatim', b'false',
                      b'word', b'filename="sample.wav"', self.path.read_bytes()]:
            self.assertIn(value, self.calls[0].content)
        self.assertEqual(result["text"], self.raw["text"])
        self.assertEqual(result["raw_response"]["words"], self.raw["words"])
        self.assertEqual(result["raw_response"]["language_code"], "eng")
        self.assertEqual(result["words"], [
            {"text": "Hello,", "start_ms": 1, "end_ms": 1000},
            {"text": "world!", "start_ms": 1000, "end_ms": 2000}])
        visits = align_words(result["words"], [
            {"slide_index": 0, "at_ms": 0}, {"slide_index": 1, "at_ms": 1000}], 2000)
        self.assertEqual([v["words"][0]["text"] for v in visits], ["Hello,", "world!"])

    def test_silence(self):
        self.raw = {"text": "", "words": []}
        self.assertEqual(self.request()["words"], [])

    def test_invalid_normalized_responses(self):
        bad = [{"text": "speech"}, {"text": "speech", "words": []}, {"text": 42, "words": []}]
        for field, value in [("start", -1), ("start", 3), ("start", "0"),
                             ("end", None), ("start", True), ("text", None),
                             ("start", float("nan")), ("end", float("inf"))]:
            raw = deepcopy(self.raw)
            raw["words"][0][field] = value
            bad.append(raw)
        for raw in bad:
            with self.subTest(raw=raw), self.assertRaises(TranscriptionError):
                _normalize(raw)

    def test_non_object_provider_response_is_a_safe_error(self):
        original = self.path.read_bytes()
        for payload in [[], None, "bad", 1]:
            self.raw = payload
            with self.subTest(payload=payload), self.assertRaises(TranscriptionError) as caught:
                self.request()
            self.assertEqual(caught.exception.code, "invalid_response")
            self.assertEqual(len(self.calls), 1)
            self.assertEqual(self.path.read_bytes(), original)

    def test_missing_provider_words(self):
        self.raw = {"text": "speech"}
        with self.assertRaises(TranscriptionError) as caught:
            self.request()
        self.assertEqual(caught.exception.code, "invalid_response")

    def test_http_failures_no_retry_and_preserved_audio(self):
        original = self.path.read_bytes()
        self.raw = {"error": {"message": "private provider detail"}}
        for status, code in [(401, "provider_auth"), (403, "provider_auth"),
                             (429, "provider_rate_limit"), (500, "provider_error")]:
            with self.subTest(status=status), self.assertRaises(TranscriptionError) as caught:
                self.request(status=status)
            self.assertEqual(caught.exception.code, code)
            self.assertNotIn("private", str(caught.exception))
            self.assertEqual(len(self.calls), 1)
            self.assertEqual(self.path.read_bytes(), original)

    def test_network_failures(self):
        for failure, code in [(httpx.ReadTimeout, "provider_timeout"),
                              (httpx.ConnectError, "provider_connection")]:
            with self.subTest(code=code), self.assertRaises(TranscriptionError) as caught:
                self.request(failure=failure)
            self.assertEqual(caught.exception.code, code)
            self.assertEqual(len(self.calls), 1)

    def test_missing_key(self):
        with patch.dict("os.environ", {"ELEVENLABS_API_KEY": ""}), \
             patch("rehearsals.services.transcription.httpx.Client") as client:
            with self.assertRaises(TranscriptionError) as caught:
                transcribe(self.path)
            self.assertEqual(caught.exception.code, "missing_api_key")
            client.assert_not_called()

    def test_invalid_files_before_network(self):
        with patch("rehearsals.services.transcription.httpx.Client") as client:
            for path, code in [(self.path.with_suffix(".txt"), "unsupported_audio"),
                               (self.path.with_name("missing.wav"), "audio_unavailable")]:
                with self.assertRaises(TranscriptionError) as caught:
                    transcribe(path)
                self.assertEqual(caught.exception.code, code)
            for size in [0, MAX_AUDIO_BYTES + 1]:
                with self.path.open("wb") as audio:
                    audio.truncate(size)
                with self.assertRaises(TranscriptionError) as caught:
                    transcribe(self.path)
                self.assertEqual(caught.exception.code, "invalid_audio_size")
            client.assert_not_called()

    def test_extreme_finite_timestamps_are_safe_invalid_responses(self):
        raw = deepcopy(self.raw)
        raw['words'][0].update(start=1e100, end=1e101)
        with self.assertRaises(TranscriptionError) as caught:
            _normalize(raw)
        self.assertEqual(caught.exception.code, 'invalid_response')

    def test_retry_after_and_ambiguous_server_errors_use_one_request(self):
        from .services.transcription import retry_time
        from datetime import datetime, timezone
        self.assertGreater(retry_time({'retry-after': '120'}), datetime.now(timezone.utc))
        self.assertEqual(retry_time({'retry-after': 'Fri, 09 Oct 2026 10:00:00 GMT'}), datetime(2026, 10, 9, 10, tzinfo=timezone.utc))
        self.assertIsNone(retry_time({'retry-after': 'invalid'}))
        for status, uncertain in [(401, False), (429, False), (408, True), (503, True)]:
            with self.assertRaises(TranscriptionError) as caught:
                self.request(status=status)
            self.assertEqual(caught.exception.uncertain, uncertain)
            self.assertEqual(len(self.calls), 1)

    def test_nonfinite_json_is_retained_as_private_text_before_normalization(self):
        from .services.transcription import prepare_request, request_raw
        body = '{"text":"invalid", "words":[{"type": "word", "text":"invalid", "start":NaN,"end":1}]}'
        def client(**kwargs):
            return HttpClient(**kwargs, transport=httpx.MockTransport(
                lambda request: httpx.Response(200, content=body, headers={'content-type': 'application/json'})))
        with patch('rehearsals.services.transcription.httpx.Client', side_effect=client), prepare_request(self.path) as prepared:
            raw = request_raw(prepared)
        self.assertEqual(raw, body)
        with self.assertRaises(TranscriptionError):
            _normalize(raw)

    def test_scribe_keeps_fillers_and_ignores_spacing_and_audio_event_tokens(self):
        self.raw = {"text": "Um, hello", "words": [
            {"type": "word", "text": "Um,", "start": 0, "end": .2},
            {"type": "spacing", "text": " ", "start": .2, "end": .3},
            {"type": "audio_event", "text": "(laugh)", "start": .3, "end": .4},
            {"type": "word", "text": "hello", "start": .4, "end": 1}]}
        result = self.request()
        self.assertEqual([w["text"] for w in result["words"]], ["Um,", "hello"])
        self.assertEqual(self.calls[0].headers["xi-api-key"], "test-only-key")
        self.assertNotIn("authorization", self.calls[0].headers)
        self.assertEqual(len(result["raw_response"]["words"]), 4)

    def test_openrouter_word_format_is_read_and_malformed_words_still_fail(self):
        # Build 102: {word, start, end} is OpenRouter's verbose_json shape for Scribe v2.
        self.assertEqual(_normalize({"text": "hello", "words": [{"word": "hello", "start": 0, "end": 1}]})["words"],
                         [{"text": "hello", "start_ms": 0, "end_ms": 1000}])
        for word in ({"word": "hello", "start": 0}, {"word": "hello", "start": 2, "end": 1}, {"word": "hello", "start": 0, "end": 1, "type": "x"}):
            with self.subTest(word=word), self.assertRaises(TranscriptionError):
                _normalize({"text": "hello", "words": [word]})

    def test_spacing_only_and_unknown_token_types_fail_closed(self):
        for kind in ["spacing", "audio_event", "unknown", None]:
            with self.subTest(kind=kind), self.assertRaises(TranscriptionError):
                _normalize({"text": "speech", "words": [{"type": kind, "text": "speech", "start": 0, "end": 1}]})


# Claude (Opus 5.5), 2026-12-12, Build 102: Scribe v2 through OpenRouter.
class OpenRouterTranscriptionTests(TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.path = Path(temp.name) / "sample.wav"
        self.path.write_bytes(b"synthetic mocked audio")
        env = patch.dict("os.environ", {"TRANSCRIPTION_PROVIDER": "openrouter", "OPENROUTER_API_KEY": "test-only-router-key",
                                        "ELEVENLABS_API_KEY": ""})
        env.start()
        self.addCleanup(env.stop)

    def run_request(self, raw, status=200, keyterms=()):
        self.calls = []

        def handler(request):
            self.calls.append(request)
            return httpx.Response(status, json=raw)

        def client(**kwargs):
            return HttpClient(**kwargs, transport=httpx.MockTransport(handler))
        with patch("rehearsals.services.transcription.httpx.Client", side_effect=client):
            return transcribe(self.path, keyterms=keyterms)

    def test_openrouter_request_and_verbose_json_words(self):
        raw = {"text": "Test test, um, test.", "language": "en", "duration": 2.0,
               "words": [{"word": "Test", "start": 0.1, "end": 0.4}, {"word": " test,", "start": 0.5, "end": 0.8},
                         {"word": "(laughs)", "start": 0.8, "end": 0.9, "type": "audio_event"},
                         {"word": "um,", "start": 0.9, "end": 1.1, "type": "word"}, {"word": "test.", "start": 1.2, "end": 1.6}]}
        result = self.run_request(raw, keyterms=["Seoul"])
        request = self.calls[0]
        self.assertEqual(str(request.url), "https://openrouter.ai/api/v1/audio/transcriptions")
        self.assertEqual(request.headers["authorization"], "Bearer test-only-router-key")
        self.assertNotIn("xi-api-key", request.headers)
        body = request.content.decode("latin-1")
        for field in ('name="model"\r\n\r\nelevenlabs/scribe-v2', 'name="response_format"\r\n\r\nverbose_json',
                      'name="timestamp_granularities[]"\r\n\r\nword', 'name="keyterms[]"\r\n\r\nSeoul'):
            self.assertIn(field, body)
        self.assertEqual([w["text"] for w in result["words"]], ["Test", "test,", "um,", "test."])
        self.assertEqual(result["words"][1], {"text": "test,", "start_ms": 500, "end_ms": 800})
        self.assertEqual(result["raw_response"], raw)

    def test_openrouter_missing_key_and_out_of_credits(self):
        with patch.dict("os.environ", {"OPENROUTER_API_KEY": ""}), self.assertRaises(TranscriptionError) as missing:
            self.run_request({"text": ""})
        self.assertEqual(missing.exception.code, "missing_api_key")
        self.assertIn("OPENROUTER_API_KEY", str(missing.exception))
        with self.assertRaises(TranscriptionError) as broke:
            self.run_request({"error": {"message": "private"}}, status=402)
        self.assertEqual(broke.exception.code, "provider_auth")
        self.assertNotIn("private", str(broke.exception))
