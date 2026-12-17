#!/usr/bin/env python3
"""Local-only, passive ReconRelay data collector. No target ports are contacted."""
import json
import re
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

HOST, PORT = "127.0.0.1", 8765
USER_AGENT = "ReconRelay/0.2 (local passive research dashboard)"
DOMAIN_RE = re.compile(r"(?=^.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,63}$")


def get_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=8) as response:
        if response.status != 200:
            raise ValueError("Data source returned an error")
        return json.loads(response.read(2_000_000))


def normalize_ct_names(certs, domain):
    names = set()
    for cert in certs if isinstance(certs, list) else []:
        for raw in str(cert.get("name_value", "")).splitlines():
            host = raw.strip().lower().lstrip("*.").rstrip(".")
            if DOMAIN_RE.fullmatch(host) and (host == domain or host.endswith("." + domain)):
                names.add(host)
    return sorted(names)[:3000]


def discover(domain):
    out = {"scope": domain, "modules": {}, "findings": [], "collectedAt": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat(), "sources": []}
    errors = []
    # Certificate Transparency is a passive public dataset; results are strictly suffix-filtered.
    try:
        certs = get_json("https://crt.sh/?q=%25." + urllib.parse.quote(domain, safe="") + "&output=json")
        names = normalize_ct_names(certs, domain)
        out["modules"]["subdomains"] = [{"value": host, "source": "Certificate Transparency (crt.sh)"} for host in names]
        out["sources"].append("crt.sh (Certificate Transparency)")
    except Exception as exc:
        errors.append("Certificate Transparency lookup failed: " + type(exc).__name__)

    # DNS-over-HTTPS for records of the user-specified domain only.
    dns_rows = []
    for record_type in ("A", "AAAA", "MX", "NS", "TXT", "CAA"):
        try:
            data = get_json("https://cloudflare-dns.com/dns-query?name=" + urllib.parse.quote(domain) + "&type=" + record_type)
            for answer in data.get("Answer", [])[:100]:
                dns_rows.append({"type": record_type, "value": str(answer.get("data", ""))[:1000], "ttl": answer.get("TTL"), "source": "Cloudflare DNS over HTTPS"})
        except Exception as exc:
            errors.append("DNS " + record_type + " lookup failed: " + type(exc).__name__)
    out["modules"]["dns"] = dns_rows
    if dns_rows:
        out["sources"].append("Cloudflare DNS over HTTPS")

    # RDAP provides public registration data; no WHOIS socket query is made.
    try:
        rdap = get_json("https://rdap.org/domain/" + urllib.parse.quote(domain, safe=""))
        selected = {"handle": rdap.get("handle"), "ldhName": rdap.get("ldhName"), "status": rdap.get("status", []), "events": rdap.get("events", [])}
        selected["nameservers"] = [x.get("ldhName") for x in rdap.get("nameservers", []) if x.get("ldhName")]
        out["modules"]["domain"] = [{"title": "RDAP registration record", "details": json.dumps(selected, ensure_ascii=False), "source": "RDAP"}]
        out["sources"].append("RDAP")
    except Exception as exc:
        errors.append("RDAP lookup failed: " + type(exc).__name__)
    out["errors"] = errors
    out["modules"].setdefault("network", [])  # Placeholder for imported ASN/port data; never scan from this service.
    return out


class Handler(BaseHTTPRequestHandler):
    def send_json_headers(self, status=200):
        self.send_response(status)
        origin = self.headers.get("Origin", "") if self.headers else ""
        if origin.startswith("chrome-extension://"):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()

    def do_OPTIONS(self):
        self.send_json_headers(204)

    def do_GET(self):
        self.send_json_headers()
        self.wfile.write(json.dumps({"service": "ReconRelay passive collector", "ok": True}).encode())

    def do_POST(self):
        if self.path != "/api/discover":
            self.send_json_headers(404); self.wfile.write(b'{"error":"Not found"}'); return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if size > 4096: raise ValueError("Request too large")
            payload = json.loads(self.rfile.read(size))
            domain = str(payload.get("domain", "")).strip().lower().rstrip(".")
            if payload.get("authorized") is not True:
                raise ValueError("Confirm that you are authorized to assess this domain")
            if not DOMAIN_RE.fullmatch(domain):
                raise ValueError("Enter a valid public domain name (not an IP address or local hostname)")
            result = discover(domain)
            body = json.dumps(result).encode()
            self.send_json_headers(200); self.wfile.write(body)
        except (ValueError, json.JSONDecodeError) as exc:
            body = json.dumps({"error": str(exc)}).encode(); self.send_json_headers(400); self.wfile.write(body)
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            body = json.dumps({"error": "Data source unavailable: " + type(exc).__name__}).encode(); self.send_json_headers(502); self.wfile.write(body)

    def log_message(self, fmt, *args):
        print("[ReconRelay] " + fmt % args)

if __name__ == "__main__":
    print(f"ReconRelay passive collector listening at http://{HOST}:{PORT}")
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
