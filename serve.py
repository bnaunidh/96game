#!/usr/bin/env python3
"""Dev server: no-cache static files + POST /_save?name=x (writes into ./_out). Run from the served folder."""
import http.server, os, sys, urllib.parse
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8871
class H(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def do_POST(self):
        q = urllib.parse.urlparse(self.path)
        if q.path != '/_save': self.send_error(404); return
        name = os.path.basename(urllib.parse.parse_qs(q.query).get('name', ['out.bin'])[0])
        n = int(self.headers.get('Content-Length', 0)); os.makedirs('_out', exist_ok=True)
        with open(os.path.join('_out', name), 'wb') as f: f.write(self.rfile.read(n))
        self.send_response(200); self.end_headers(); self.wfile.write(b'ok')
    def log_message(self, *a): pass
H.extensions_map.update({'.js': 'text/javascript', '.mjs': 'text/javascript', '.m4a': 'audio/mp4', '.glb': 'model/gltf-binary', '.hdr': 'application/octet-stream'})
http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
