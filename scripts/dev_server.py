#!/usr/bin/env python3
"""
Local static dev server mirroring Vercel's /chess subpath rewrites.
Serves the Chess Studio app cleanly at both http://localhost:<port>/ and http://localhost:<port>/chess
"""

import http.server
import os
import socketserver
import sys
from urllib.parse import urlsplit

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080


class ChessSubpathHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "application/javascript; charset=utf-8",
        ".mjs": "application/javascript; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".svg": "image/svg+xml",
        ".json": "application/json; charset=utf-8",
        ".html": "text/html; charset=utf-8",
    }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def _rewrite_path(self):
        parsed = urlsplit(self.path)
        path = parsed.path
        if path in ("/chess", "/chess/", "/"):
            rewritten = "/index.html"
        elif path in (
            "/world-championship",
            "/world-championship/",
            "/chess/world-championship",
            "/chess/world-championship/",
        ):
            rewritten = "/world-championship.html"
        elif path.startswith("/chess/"):
            rewritten = "/" + path[len("/chess/"):]
        else:
            rewritten = path

        if parsed.query:
            self.path = f"{rewritten}?{parsed.query}"
        else:
            self.path = rewritten

    def _send_json(self, status_code, payload_str):
        body = payload_str.encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self._rewrite_path()
        if urlsplit(self.path).path == "/api/coach":
            self._send_json(200, '{"ok":true,"configured":false}')
            return
        return super().do_GET()

    def do_POST(self):
        self._rewrite_path()
        content_len = int(self.headers.get("Content-Length", "0") or "0")
        if content_len > 0:
            self.rfile.read(min(content_len, 1_048_576))
        if urlsplit(self.path).path == "/api/coach":
            self._send_json(503, '{"ok":false,"fallback":true,"reason":"static_dev_server"}')
            return
        self._send_json(404, '{"ok":false,"error":"not_found"}')

    def do_HEAD(self):
        self._rewrite_path()
        return super().do_HEAD()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.TCPServer(("127.0.0.1", PORT), ChessSubpathHandler) as httpd:
        print(f"Chess Studio dev server running at:")
        print(f"  http://127.0.0.1:{PORT}/chess")
        print(f"  http://127.0.0.1:{PORT}/")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nStopping server.")


if __name__ == "__main__":
    main()
