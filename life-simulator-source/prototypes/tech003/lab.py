"""Local test transport. Start with python lab.py DATABASE."""
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from engine import initialize, execute, read

class Handler(BaseHTTPRequestHandler):
    def respond(self, status, value):
        body=json.dumps(value,ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Cache-Control','no-store')
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        self.respond(200,read(self.server.db))

    def do_POST(self):
        if self.path!='/command' or self.headers.get('Content-Type')!='application/json':
            return self.respond(400,'invalid endpoint or content type')
        try:
            size=int(self.headers['Content-Length'])
            if not 0<size<=4096:
                raise ValueError('invalid request size')
            data=json.loads(self.rfile.read(size))
            result=execute(self.server.db,data['id'],data['revision'],data['action'])
        except (ValueError,TypeError,KeyError) as error:
            return self.respond(409,str(error))
        self.respond(200,result)

def server(path,port=0):
    initialize(path)
    app=ThreadingHTTPServer(('127.0.0.1',port),Handler)
    app.db=path
    return app

if __name__=='__main__':
    with server(sys.argv[1],8765) as app:
        print('http://127.0.0.1:8765/',flush=True)
        app.serve_forever()
