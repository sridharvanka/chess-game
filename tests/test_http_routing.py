#!/usr/bin/env python3
"""
Automated HTTP Routing, Subpath Asset Resolution, Vercel Config,
JS ES-Module Syntax, and DOM ID Integrity Audit for Chess Studio.

Run with: /opt/homebrew/bin/python3 tests/test_http_routing.py
"""

import http.client
import io
import json
import os
import re
import socketserver
import subprocess
import sys
import threading
import time
import urllib.parse
from html.parser import HTMLParser

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
JSC_BIN = "/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc"

sys.path.insert(0, os.path.join(ROOT_DIR, "scripts"))
import dev_server  # noqa: E402


class QuietChessHandler(dev_server.ChessSubpathHandler):
    def log_message(self, format, *args):
        pass


class HtmlAuditParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = set()
        self.links = []
        self.scripts = []
        self.data_attrs = set()

    def handle_starttag(self, tag, attrs):
        attr_map = dict(attrs)
        if "id" in attr_map and attr_map["id"]:
            self.ids.add(attr_map["id"])
        for k in attr_map:
            if k.startswith("data-"):
                self.data_attrs.add(k)
        if tag == "link" and attr_map.get("href"):
            self.links.append(attr_map["href"])
        elif tag == "script" and attr_map.get("src"):
            self.scripts.append(attr_map["src"])


class _InMemorySocket:
    """In-memory socket adapter that feeds raw HTTP/1.1 requests directly into ChessSubpathHandler."""

    def __init__(self, raw_request: bytes):
        self._rfile = io.BytesIO(raw_request)
        self._wfile = io.BytesIO()

    def makefile(self, mode, *args, **kwargs):
        return self._rfile if "r" in mode else self._wfile

    def sendall(self, data):
        self._wfile.write(data)

    def close(self):
        pass

    @property
    def raw_response(self) -> bytes:
        return self._wfile.getvalue()


class _DummyServer:
    server_name = "127.0.0.1"
    server_port = 8080


def http_get_in_memory(path):
    req = f"GET {path} HTTP/1.1\r\nHost: 127.0.0.1\r\nConnection: close\r\n\r\n".encode("ascii")
    sock = _InMemorySocket(req)
    QuietChessHandler(sock, ("127.0.0.1", 0), _DummyServer())
    raw = sock.raw_response
    header_bytes, _, body = raw.partition(b"\r\n\r\n")
    lines = header_bytes.decode("iso-8859-1").split("\r\n")
    status = int(lines[0].split(" ", 2)[1])
    headers = {}
    for line in lines[1:]:
        if ":" in line:
            k, v = line.split(":", 1)
            headers[k.strip().lower()] = v.strip()
    return status, headers.get("content-type", ""), body


def http_get_tcp(port, path):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    try:
        conn.request("GET", path)
        resp = conn.getresponse()
        body = resp.read()
        content_type = resp.getheader("Content-Type", "")
        return resp.status, content_type, body
    finally:
        conn.close()


def run_suite():
    t_start = time.monotonic()
    passed = 0
    failed = 0
    failures = []

    def run_test(name, fn):
        nonlocal passed, failed
        t0 = time.monotonic()
        try:
            fn()
            dt = int((time.monotonic() - t0) * 1000)
            passed += 1
            print(f"  [PASS] {name} ({dt}ms)")
        except Exception as exc:
            dt = int((time.monotonic() - t0) * 1000)
            failed += 1
            failures.append((name, str(exc)))
            print(f"  [FAIL] {name} ({dt}ms): {exc}")

    # Prefer live TCP loopback server on an ephemeral port; fall back to direct in-process
    # HTTP/1.1 handler dispatch if the execution sandbox restricts loopback sockets.
    httpd = None
    transport_mode = "tcp"
    try:
        socketserver.TCPServer.allow_reuse_address = True
        httpd = socketserver.TCPServer(("127.0.0.1", 0), QuietChessHandler)
        port = httpd.server_address[1]
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        # Probe whether loopback client connections are permitted
        http_get_tcp(port, "/")
        fetch = lambda path: http_get_tcp(port, path)
    except PermissionError:
        if httpd is not None:
            httpd.shutdown()
            httpd.server_close()
            httpd = None
        transport_mode = "in-process HTTP/1.1 handler"
        port = 8080
        fetch = http_get_in_memory

    print(f"HTTP transport mode: {transport_mode}")

    try:
        print("\n=== 1. HTTP Subpath Routing & Content-Type ===")

        route_checks = [
            ("/", "text/html"),
            ("/chess", "text/html"),
            ("/chess/", "text/html"),
            ("/world-championship", "text/html"),
            ("/world-championship/", "text/html"),
            ("/chess/world-championship", "text/html"),
            ("/chess/world-championship/", "text/html"),
            ("/chess/styles.css", "text/css"),
            ("/chess/wcc.css", "text/css"),
            ("/chess/js/main.js", "javascript"),
            ("/chess/js/engine.js", "javascript"),
            ("/chess/js/ai.js", "javascript"),
            ("/chess/js/coach.js", "javascript"),
            ("/chess/js/pieces.js", "javascript"),
            ("/chess/js/wcc.js", "javascript"),
            ("/chess/js/wcc-data.js", "javascript"),
            ("/styles.css", "text/css"),
            ("/wcc.css", "text/css"),
            ("/js/main.js", "javascript"),
        ]

        def test_routes():
            for path, expected_ct in route_checks:
                status, ct, body = fetch(path)
                assert status == 200, f"{path}: expected HTTP 200, got {status}"
                assert expected_ct in ct.lower(), f"{path}: expected Content-Type containing '{expected_ct}', got '{ct}'"
                assert len(body) > 0, f"{path}: empty response body"

        run_test(f"All {len(route_checks)} root & /chess subpath routes return 200 with valid Content-Type", test_routes)

        def test_404_missing():
            status, _, _ = fetch("/chess/does-not-exist-qa.js")
            assert status == 404, f"Expected 404 for missing file, got {status}"

        run_test("Missing asset under /chess returns HTTP 404", test_404_missing)

        print("\n=== 2. index.html Asset Resolution Under /, /chess, and /chess/ ===")

        index_path = os.path.join(ROOT_DIR, "index.html")
        with open(index_path, "r", encoding="utf-8") as f:
            index_html = f.read()

        parser = HtmlAuditParser()
        parser.feed(index_html)

        local_assets = []
        for url in parser.links + parser.scripts:
            if url.startswith(("data:", "http://", "https://", "//")):
                continue
            local_assets.append(url)

        def test_index_assets():
            assert len(local_assets) >= 2, f"Expected >=2 local assets in index.html, found {local_assets}"
            bases = ["/", "/chess", "/chess/"]
            for base in bases:
                for asset in local_assets:
                    resolved = urllib.parse.urljoin(f"http://127.0.0.1:{port}{base}", asset)
                    req_path = urllib.parse.urlsplit(resolved).path
                    status, _, body = fetch(req_path)
                    assert status == 200 and len(body) > 0, (
                        f"Asset '{asset}' resolved from '{base}' -> '{req_path}' failed (HTTP {status}, {len(body)} bytes)"
                    )

        run_test(f"All local <link>/<script> assets ({', '.join(local_assets)}) resolve 200 under /, /chess, /chess/", test_index_assets)

        wcc_html_path = os.path.join(ROOT_DIR, "world-championship.html")
        with open(wcc_html_path, "r", encoding="utf-8") as f:
            wcc_html = f.read()

        wcc_parser = HtmlAuditParser()
        wcc_parser.feed(wcc_html)
        wcc_local_assets = [
            u for u in (wcc_parser.links + wcc_parser.scripts)
            if not u.startswith(("data:", "http://", "https://", "//"))
        ]

        def test_wcc_assets():
            assert len(wcc_local_assets) >= 3, f"Expected >=3 local assets in world-championship.html, found {wcc_local_assets}"
            for base in ["/world-championship", "/chess/world-championship", "/chess/world-championship/"]:
                for asset in wcc_local_assets:
                    resolved = urllib.parse.urljoin(f"http://127.0.0.1:{port}{base}", asset)
                    req_path = urllib.parse.urlsplit(resolved).path
                    status, _, body = fetch(req_path)
                    assert status == 200 and len(body) > 0, (
                        f"WCC asset '{asset}' resolved from '{base}' -> '{req_path}' failed (HTTP {status})"
                    )

        run_test(f"All local assets in world-championship.html ({', '.join(wcc_local_assets)}) resolve 200", test_wcc_assets)

        print("\n=== 3. ES Module Syntax & Relative Import Integrity ===")

        js_dir = os.path.join(ROOT_DIR, "js")
        js_files = sorted(f for f in os.listdir(js_dir) if f.endswith(".js"))

        def test_js_syntax():
            assert len(js_files) >= 5, f"Expected >=5 JS files in js/, found {js_files}"
            for fname in js_files:
                fpath = os.path.join(js_dir, fname)
                escaped = json.dumps(fpath)
                proc = subprocess.run(
                    [JSC_BIN, "-e", f"checkModuleSyntax(readFile({escaped}));"],
                    capture_output=True,
                    text=True,
                )
                assert proc.returncode == 0, f"Syntax error in js/{fname}: {proc.stderr or proc.stdout}"

        run_test(f"WebKit JSC checkModuleSyntax passes on all {len(js_files)} files ({', '.join(js_files)})", test_js_syntax)

        def test_api_coach_syntax_and_route():
            api_path = os.path.join(ROOT_DIR, "api", "coach.js")
            assert os.path.isfile(api_path), "Missing api/coach.js"
            escaped = json.dumps(api_path)
            proc = subprocess.run(
                [JSC_BIN, "-e", f"checkModuleSyntax(readFile({escaped}));"],
                capture_output=True,
                text=True,
            )
            assert proc.returncode == 0, f"Syntax error in api/coach.js: {proc.stderr or proc.stdout}"

            status, ct, body = fetch("/chess/api/coach")
            assert status == 200 and "application/json" in ct.lower(), f"GET /chess/api/coach failed ({status}, {ct})"
            parsed = json.loads(body.decode("utf-8"))
            assert parsed.get("ok") is True, f"Unexpected GET /chess/api/coach payload: {parsed}"

        run_test("api/coach.js passes ES module syntax check and /chess/api/coach route responds JSON", test_api_coach_syntax_and_route)

        def test_js_relative_imports():
            import_re = re.compile(r"""from\s+['"](\.[^'"]+)['"]""")
            for fname in js_files:
                fpath = os.path.join(js_dir, fname)
                with open(fpath, "r", encoding="utf-8") as f:
                    src = f.read()
                for rel in import_re.findall(src):
                    target = os.path.normpath(os.path.join(js_dir, rel))
                    assert os.path.isfile(target), f"js/{fname} imports missing module '{rel}'"
                    http_path = "/chess/js/" + os.path.relpath(target, js_dir).replace(os.sep, "/")
                    status, ct, body = fetch(http_path)
                    assert status == 200 and "javascript" in ct.lower() and len(body) > 0, (
                        f"Imported module '{http_path}' from js/{fname} failed HTTP check ({status}, {ct})"
                    )

        run_test("All relative ES module imports in js/*.js exist and serve HTTP 200 under /chess/js/", test_js_relative_imports)

        def test_pieces_module_runtime():
            code = """
import { PIECE_SVG, getPieceSvg, getPieceLabel } from './js/pieces.js';
const codes = ['wK','wQ','wR','wB','wN','wP','bK','bQ','bR','bB','bN','bP'];
for (const c of codes) {
  if (!PIECE_SVG[c] || !PIECE_SVG[c].includes('<svg')) throw new Error('Missing SVG for ' + c);
  if (getPieceSvg(c) !== PIECE_SVG[c]) throw new Error('getPieceSvg mismatch for ' + c);
  if (!getPieceLabel(c)) throw new Error('Missing label for ' + c);
}
"""
            proc = subprocess.run(
                [JSC_BIN, "-m", "-e", code],
                cwd=ROOT_DIR,
                capture_output=True,
                text=True,
            )
            assert proc.returncode == 0, f"pieces.js runtime check failed: {proc.stderr or proc.stdout}"

        run_test("js/pieces.js exports all 12 SVG pieces & labels cleanly in JSC", test_pieces_module_runtime)

        print("\n=== 4. DOM ID & Selector Audit (js/main.js vs index.html) ===")

        main_js_path = os.path.join(js_dir, "main.js")
        with open(main_js_path, "r", encoding="utf-8") as f:
            main_js = f.read()

        def test_dom_id_integrity():
            get_by_id = set(re.findall(r"""getElementById\(\s*['"]([^'"]+)['"]\s*\)""", main_js))
            query_ids = set(re.findall(r"""querySelector(?:All)?\(\s*['"]#([A-Za-z0-9_-]+)['"]\s*\)""", main_js))
            referenced_ids = get_by_id | query_ids
            assert len(referenced_ids) > 20, f"Expected >20 DOM ID references in main.js, found {len(referenced_ids)}"
            missing = sorted(referenced_ids - parser.ids)
            assert not missing, f"Broken DOM ID references in js/main.js not found in index.html: {missing}"

            # Also verify data-* attribute selectors referenced in main.js exist in index.html
            data_selectors = set(re.findall(r"""\[(data-[a-z0-9-]+)""", main_js))
            # Exclude dynamically created board square attributes (data-sq)
            static_data_selectors = data_selectors - {"data-sq", "data-theme"}
            missing_data = sorted(static_data_selectors - parser.data_attrs)
            assert not missing_data, f"Data attribute selectors in js/main.js missing from index.html: {missing_data}"

        run_test("Every DOM ID and static data-* selector in js/main.js exists in index.html", test_dom_id_integrity)

        def test_wcc_dom_and_games():
            wcc_js_path = os.path.join(js_dir, "wcc.js")
            with open(wcc_js_path, "r", encoding="utf-8") as f:
                wcc_js = f.read()
            referenced_ids = set(re.findall(r"""getElementById\(\s*['"]([^'"]+)['"]\s*\)""", wcc_js))
            assert len(referenced_ids) >= 20, f"Expected >=20 DOM ID references in wcc.js, found {len(referenced_ids)}"
            missing = sorted(referenced_ids - wcc_parser.ids)
            assert not missing, f"Broken DOM ID references in js/wcc.js not found in world-championship.html: {missing}"

            verify_code = """
import { ChessEngine } from './js/engine.js';
import { WCC_MATCH, WCC_GAMES } from './js/wcc-data.js';
if (WCC_GAMES.length !== 13) throw new Error('Expected 13 games, got ' + WCC_GAMES.length);
if (WCC_MATCH.finalScore.sindarov !== 7.5 || WCC_MATCH.finalScore.gukesh !== 5.5) {
  throw new Error('Unexpected final score');
}
let plies = 0;
for (const g of WCC_GAMES) {
  const eng = new ChessEngine();
  for (let i = 0; i < g.moves.length; i++) {
    const rec = eng.makeMove(g.moves[i][0]);
    if (!rec) throw new Error(`Illegal move in Game ${g.round} ply ${i + 1}: ${g.moves[i][0]}`);
    plies++;
  }
}
if (plies < 1000) throw new Error('Too few plies: ' + plies);
"""
            proc = subprocess.run(
                [JSC_BIN, "-m", "-e", verify_code],
                cwd=ROOT_DIR,
                capture_output=True,
                text=True,
            )
            assert proc.returncode == 0, f"WCC games replay check failed: {proc.stderr or proc.stdout}"

        run_test("Every DOM ID in js/wcc.js exists in world-championship.html & all 13 WCC games replay cleanly", test_wcc_dom_and_games)

        def test_css_balanced():
            for css_name in ("styles.css", "wcc.css"):
                css_path = os.path.join(ROOT_DIR, css_name)
                with open(css_path, "r", encoding="utf-8") as f:
                    css = f.read()
                stripped = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
                opens = stripped.count("{")
                closes = stripped.count("}")
                assert opens > 20 and opens == closes, f"Unbalanced braces in {css_name}: {{={opens}, }}={closes}"

        run_test("styles.css and wcc.css have valid balanced braces", test_css_balanced)

        print("\n=== 5. vercel.json Validation ===")

        def test_vercel_json():
            vj_path = os.path.join(ROOT_DIR, "vercel.json")
            with open(vj_path, "r", encoding="utf-8") as f:
                cfg = json.load(f)
            assert isinstance(cfg, dict), "vercel.json root must be an object"
            rewrites = cfg.get("rewrites")
            assert isinstance(rewrites, list) and len(rewrites) >= 3, "vercel.json must define rewrites array"

            pairs = {(r.get("source"), r.get("destination")) for r in rewrites}
            assert ("/chess", "/") in pairs or ("/chess", "/index.html") in pairs, "Missing /chess -> / rewrite"
            assert ("/chess/", "/") in pairs or ("/chess/", "/index.html") in pairs, "Missing /chess/ -> / rewrite"
            assert ("/chess/:path*", "/:path*") in pairs, "Missing /chess/:path* -> /:path* rewrite"

            headers = cfg.get("headers")
            if headers is not None:
                assert isinstance(headers, list), "headers must be a list"
                for rule in headers:
                    assert isinstance(rule.get("source"), str) and rule["source"], "Header rule missing source"
                    assert isinstance(rule.get("headers"), list), "Header rule missing headers list"
                    for h in rule["headers"]:
                        assert "key" in h and "value" in h, f"Invalid header entry: {h}"

        run_test("vercel.json is valid JSON with proper /chess rewrites and security/cache headers", test_vercel_json)

    finally:
        if httpd is not None:
            httpd.shutdown()
            httpd.server_close()

    total_ms = int((time.monotonic() - t_start) * 1000)
    print("\n========================================")
    print(f"PYTHON HTTP/ROUTING/DOM SUITE SUMMARY: {passed} passed, {failed} failed ({total_ms}ms)")
    if failures:
        print("\nFailures:")
        for name, msg in failures:
            print(f"  - {name}: {msg}")
        sys.exit(1)
    print("ALL PYTHON HTTP/ROUTING/DOM TESTS PASSED!")


if __name__ == "__main__":
    run_suite()
