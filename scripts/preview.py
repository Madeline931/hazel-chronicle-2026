from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
import webbrowser, os, sys
from pathlib import Path

os.chdir(Path(__file__).resolve().parents[1])

class LocalServer(ThreadingHTTPServer):
    allow_reuse_address = False
    request_queue_size = 64
    daemon_threads = True

class Handler(SimpleHTTPRequestHandler):
    extensions_map = {
        **SimpleHTTPRequestHandler.extensions_map,
        '.webmanifest': 'application/manifest+json',
        '.js': 'text/javascript; charset=utf-8',
        '.mjs': 'text/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.webp': 'image/webp',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
    }
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
            pass
    def list_directory(self, path):
        self.send_error(403)
    def log_message(self, *args):
        pass

if __name__ == '__main__':
    url = 'http://127.0.0.1:39626/'
    try:
        server = LocalServer(('127.0.0.1', 39626), Handler)
    except OSError:
        from urllib.request import build_opener, ProxyHandler
        opener = build_opener(ProxyHandler({}))
        with opener.open(url + 'data/arcs.json', timeout=3) as response:
            if response.read() != Path('data/arcs.json').read_bytes():
                raise SystemExit('Port 39626 is in use by another application.')
        if '--no-open' not in sys.argv:
            webbrowser.open(url)
        print('Already running:', url)
        raise SystemExit(0)
    with server:
        print(url, '  Ctrl+C to stop')
        if '--no-open' not in sys.argv:
            webbrowser.open(url)
        server.serve_forever()
