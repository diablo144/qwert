import json
import threading
import unittest
from http.server import ThreadingHTTPServer
from urllib.request import Request, urlopen
from unittest.mock import patch

import server


class PassiveApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.httpd = ThreadingHTTPServer(("127.0.0.1", 0), server.Handler)
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f"http://127.0.0.1:{cls.httpd.server_port}"

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.thread.join()

    def post(self, body):
        request = Request(self.base + "/api/discover", data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
        return urlopen(request)

    def test_requires_authorization_confirmation(self):
        with self.assertRaises(Exception) as context:
            self.post({"domain": "example.com", "authorized": False})
        self.assertIn("400", str(context.exception))

    def test_rejects_local_or_malformed_targets(self):
        with self.assertRaises(Exception) as context:
            self.post({"domain": "127.0.0.1", "authorized": True})
        self.assertIn("400", str(context.exception))

    def test_authorized_request_returns_passive_results(self):
        fixture = {"scope": "example.com", "modules": {"dns": []}, "findings": [], "errors": []}
        with patch.object(server, "discover", return_value=fixture) as discover:
            response = self.post({"domain": "example.com", "authorized": True})
            self.assertEqual(json.loads(response.read()), fixture)
            discover.assert_called_once_with("example.com")

    def test_subdomain_filter_is_suffix_bounded(self):
        names = server.normalize_ct_names([
            {"name_value": "www.example.com\napi.example.com"},
            {"name_value": "example.com.evil.test"},
            {"name_value": "*.example.com"},
        ], "example.com")
        self.assertEqual(names, ["api.example.com", "example.com", "www.example.com"])



if __name__ == "__main__":
    unittest.main()
