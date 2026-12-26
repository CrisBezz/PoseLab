"""Reproduce optional browser inference evidence; never modifies Studio."""
import concurrent.futures, functools, hashlib, http.server, json, os, pathlib, shutil, subprocess, tempfile, threading, urllib.request
from PIL import Image, ImageOps
from playwright.sync_api import sync_playwright
HERE=pathlib.Path(__file__).resolve().parent
MODEL_ROOT="https://huggingface.co/google/glr-v4/resolve/e7139c988ea7c1c6f0fc481fc0a5d7198f0f217a/v4_0/tflite/glr_head_small/"
SAMPLE_ROOT="https://raw.githubusercontent.com/google/GNM/69a73d4e70c0daacdb2af9e71cc8e52260868781/gnm/prediction/fitter/sample_data/same_person_images/set_01/"
ASSETS={"model.tflite":"3bc19356b095dd4973e9781c771eb0838787f7dc5c3e1544b56c7670d01cb174","metadata.json":"6e3426d4e9d84eeef0fc6fd29b00ed01ce7ea57d7da85e729a00c16bf41102b2"}
def download(url):return urllib.request.urlopen(url,timeout=90).read()
with tempfile.TemporaryDirectory(prefix='poselab-glr-') as work:
 root=pathlib.Path(work)
 for filename,expected in ASSETS.items():
  data=download(MODEL_ROOT+filename)
  assert hashlib.sha256(data).hexdigest()==expected
  (root/filename).write_bytes(data)
 for i in range(1,5):
  name=f'image_{i:02d}'
  p=root/(name+'.jpg');p.write_bytes(download(SAMPLE_ROOT+p.name))
  im=ImageOps.fit(Image.open(p).convert('RGB'), (448,448))
  im.save(root/(name+'.png'));(root/(name+'.rgb')).write_bytes(im.tobytes())
 for file in ['probe.js','index.html']:shutil.copyfile(HERE/file,root/file)
 subprocess.run(['npm','install','--cache',str(root/'npm-cache'),'--no-audit','--no-fund','@litertjs/core@2.6.0','esbuild@0.28.2'],cwd=root,check=True)
 subprocess.run([str(root/'node_modules/.bin/esbuild'),'probe.js','--bundle','--format=esm','--outfile=bundle.js'],cwd=root,check=True)
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=root))
 thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
 try:
  with sync_playwright() as p:
   b=p.chromium.launch(executable_path=os.environ.get('POSELAB_CHROMIUM') or None,args=['--no-sandbox'])
   pg=b.new_page(viewport={'width':930,'height':980});pg.goto(f'http://127.0.0.1:{server.server_port}/')
   pg.wait_for_function('window.result || window.error',timeout=120000)
   if pg.evaluate('window.error'):raise RuntimeError(pg.locator('#status').inner_text())
   result=pg.evaluate('window.result')
   print({k:v for k,v in result.items() if k!='results'})
   for r in result['results']:print(r['label'],r['ms'],len(r['points'])//2,min(r['variance']),max(r['variance']))
   b.close()
 finally:server.shutdown();server.server_close()
