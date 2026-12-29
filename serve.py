"""本地预览服务：所有响应 no-store，JS 使用 text/javascript，支持 ?v= 版本参数。"""
import http.server
import os
import socketserver
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def guess_type(self, path):
        ext = os.path.splitext(path)[1].lower()
        if ext in (".js", ".mjs"):
            return "text/javascript; charset=utf-8"
        if ext == ".json":
            return "application/json; charset=utf-8"
        if ext == ".css":
            return "text/css; charset=utf-8"
        return super().guess_type(path)


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8766
    class Server(socketserver.ThreadingTCPServer):
        allow_reuse_address = True
        daemon_threads = True
        request_queue_size = 64

    with Server(("127.0.0.1", port), Handler) as httpd:
        print(f"serving http://127.0.0.1:{port}/")
        httpd.serve_forever()
