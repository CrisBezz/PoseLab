"""Only the Head Studio test job downloads official models; never Body Studio."""
import hashlib,pathlib,urllib.request,time,os
root=pathlib.Path(os.environ.get('GNM_HEAD_ASSETS','/tmp/headAssets'));root.mkdir(parents=True,exist_ok=True)
glr='https://huggingface.co/google/glr-v4/resolve/e7139c988ea7c1c6f0fc481fc0a5d7198f0f217a/v4_0/tflite/glr_head_small/'
head='https://huggingface.co/google/gnm-v4/resolve/8d61589a34a9d2edbaf29a36bf280421f3aab632/v4_0/gnm_head.npz'
sample='https://raw.githubusercontent.com/google/GNM/69a73d4e70c0daacdb2af9e71cc8e52260868781/gnm/prediction/fitter/sample_data/same_person_images/set_01/'
files=[('gnm_head.npz',head,'89bfb586614cf9baf7afbbe552877d6e96ea9d1877117fb8d01ebca0b0a2fc44'),('metadata.json',glr+'metadata.json','6e3426d4e9d84eeef0fc6fd29b00ed01ce7ea57d7da85e729a00c16bf41102b2'),('model.tflite',glr+'model.tflite','3bc19356b095dd4973e9781c771eb0838787f7dc5c3e1544b56c7670d01cb174')]+[(f'image_{i:02d}.jpg',sample+f'image_{i:02d}.jpg',None) for i in range(1,5)]
def get(spec):
 name,url,sha=spec;path=root/name
 if not path.exists():
  for attempt in range(4):
   try:
    with urllib.request.urlopen(url,timeout=150) as response:data=response.read()
    if sha:assert hashlib.sha256(data).hexdigest()==sha,name
    path.write_bytes(data);break
   except (OSError,AssertionError) as err:
    if attempt==3:raise
    print('Retrying',name,err,flush=True);time.sleep(2**attempt)
 if sha:assert hashlib.sha256(path.read_bytes()).hexdigest()==sha,name
 print(name,path.stat().st_size,flush=True)
for spec in files:get(spec)
