import numpy as np,zipfile,pickletools,hashlib
from pathlib import Path
# Read literal floats only. Never unpickle a third-party dataset.
assert hashlib.sha256(Path('minds.zip').read_bytes()).hexdigest()=='f441b0e923779f78f49d6221f6f25cd76764221ecc55216fa8243896eca46bd2'
names=[];labels=[];clips=[];clip=[];frame=[]
for op,v,p in pickletools.genops(zipfile.ZipFile('minds.zip').read('processed_data.pkl')):
 if op.name=='SHORT_BINUNICODE':
  if v.endswith('.mp4'):names.append(v)
  elif len(names)==800 and len(labels)<800: labels.append(v)
 if op.name=='BINFLOAT':frame.append(v)
 if op.name=='APPENDS':
  if frame:
   assert len(frame)==225,len(frame)
   clip.append(frame);frame=[]
  elif clip:
   clips.append(np.array(clip,dtype='f').reshape(-1,75,3));clip=[]
assert len(names)==len(labels)==len(clips)==800
np.savez_compressed('minds.npz',names=names,labels=labels,**{str(i):v for i,v in enumerate(clips)})
