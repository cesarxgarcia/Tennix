"""Local server for the Tennix wireframe. Serves the folder with no caching, and lets the
page save its setup to setup.json, the paint view its looks to paint.json and the tuning page its values to landing/more.json (PUT). Run: python3 serve.py [port]"""
import functools
import http.server
import json
import os
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 4195
ROOT = os.path.dirname(os.path.abspath(__file__))
SETUP = os.path.join(ROOT, "setup.json")


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def do_PUT(self):
        name = self.path.split("?")[0].lstrip("/")
        if name not in ("setup.json", "paint.json", "landing/more.json"):  # more.json: the loop's additions, from the tuning page
            self.send_error(403)
            return
        target = os.path.join(ROOT, name)
        body = self.rfile.read(int(self.headers.get("Content-Length", 0)))
        try:
            json.loads(body)
        except ValueError:
            self.send_error(400, "not JSON")
            return
        tmp = target + ".tmp"
        with open(tmp, "wb") as f:
            f.write(body)
        os.replace(tmp, target)
        self.send_response(204)
        self.end_headers()

    def log_message(self, *a):
        pass


http.server.ThreadingHTTPServer.request_queue_size = 128  # the default 5 drops connections when a page asks for its files all at once
http.server.ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(Handler, directory=ROOT)).serve_forever()
