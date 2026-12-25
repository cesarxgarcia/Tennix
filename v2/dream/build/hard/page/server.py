# TEST ONLY: serves my round-2 files to the loop page for my own headless shots. Reads the repo's v2/dream/r1 (never writes there).
#   python3 server.py 47211      /h2/<f> -> hard/out/r2/<f>,  /dpk/<f> -> hard/out/dpk/<f>,  /r1/<f> -> repo v2/dream/r1/<f>
import sys,os,http.server
H=os.path.dirname(os.path.abspath(__file__)); MAP={'h2':H+'/../out/r2/','dpk':H+'/../out/dpk/','r1':'/Users/cgair/Claude/Portfolio/Tennix/v2/dream/r1/'}
class S(http.server.BaseHTTPRequestHandler):
    def log_message(s,*a): pass
    def do_GET(s):
        p=s.path.split('?')[0].lstrip('/').split('/'); f=os.path.normpath(os.path.join(MAP.get(p[0],'/nowhere/'),*p[1:])) if p else ''
        if not p or p[0] not in MAP or not f.startswith(os.path.normpath(MAP[p[0]])) or not os.path.isfile(f): s.send_response(404); s.send_header('Access-Control-Allow-Origin','*'); s.end_headers(); return
        b=open(f,'rb').read(); s.send_response(200); s.send_header('Access-Control-Allow-Origin','*'); s.send_header('Content-Length',str(len(b))); s.send_header('Content-Type','application/octet-stream'); s.end_headers(); s.wfile.write(b)
class T(http.server.ThreadingHTTPServer): request_queue_size=512; daemon_threads=True
T(('127.0.0.1',int(sys.argv[1])),S).serve_forever()
