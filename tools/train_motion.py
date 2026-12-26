"""Run with the V133 datasets plus the MIT talking-hands checkout."""
import csv, json, re, subprocess, pickletools, h5py
from pathlib import Path
from collections import defaultdict,Counter
import numpy as np
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
root=Path(__file__).resolve().parents[1]
samples=[]
def add(label,test,rows):
    data=[]
    for a in rows.astype(float):
        hands=[h.round(6).tolist() for h in a[-42:].reshape(2,21,3) if np.isfinite(h).all() and h[0,0] and h[5,0]]
        if not hands:continue
        p=a[[0,11,12,13,14]] if len(a)==75 else None
        data.append([hands,p.round(6).tolist() if p is not None and np.isfinite(p).all() else None])
    samples.append((str(label),test,data))
d=np.load('minds.npz')
for i,n in enumerate(d['names']):
    sid=int(re.search(r'Sinalizador(\d+)',n)[1])
    add(d['labels'][i],sid>8,d[str(i)][::3]*[16,9,16])
base=Path('VisuAll2K26.github.io/computer/treino/pontos/palavras')
for folder in sorted(base.iterdir()):
    files=sorted(folder.glob('*meu*.npz'))
    for i,p in enumerate(files):
        a=np.load(p);w=a['aspecto'].item()
        add(folder.name.lower(),i>=int(.75*len(files)),a['corpo'][::3]*[w,1,w])
    for i,p in enumerate(sorted(folder.glob('20*.npz'))):
        if i%3==0:continue
        a=np.load(p);w=a['aspecto'].item()
        add(folder.name.lower(),False,a['corpo'][::max(1,round(float(a['fps'])/10))]*[w,1,w])
videos=defaultdict(list)
with open('libras-dataset-transform/words_dataset.csv',encoding='utf8') as f:
    for r in list(csv.reader(f))[1:]:
        if r[1] in ('Maça','None'):continue
        xy=np.array([float(v or 0) for v in r[9:]]).reshape(-1,2)
        h=np.vstack((xy[11:12],xy[15:35],xy[12:13],xy[35:]))
        a=np.zeros((75,3));a[33:,:2]=h;a[[0,11,12,13,14],:2]=xy[[0,7,8,9,10]]
        videos[r[1].lower(),r[0],round(float(r[2])/10)].append(a*[int(r[5]),int(r[6]),1])
seen=Counter()
for (label,name,stride),frames in sorted(videos.items()):
    seen[label]+=1
    add(label,seen[label]<=2,np.array(frames[::max(1,stride)]))
for stem,label in [('Adeus','adeus'),('Maquina','máquina'),('Aprendizado','aprendizado')]:
    with h5py.File('talking-hands/data/keypoints/'+stem+'.h5') as file:
        g=file['data'];ids=g['block0_values'][:,0]
        # Only read numeric byte literals, never deserialize Python objects.
        buffers=[np.frombuffer(v,'<f8') for op,v,_ in pickletools.genops(g['block1_values'][0].tobytes()) if op.name=='BYTEARRAY8']
        assert len(buffers)==len(ids)
    rows=np.array([np.vstack((v[:132].reshape(33,4)[:,:3],v[-126:].reshape(42,3))) if len(v)==1662 else v.reshape(42,3) for v in buffers])
    for i in sorted(set(ids)):
        add(label,i>int(.75*max(ids)),rows[ids==i][::2]*[4,3,4])
def node(code,rows):
    js="""import {motion,recover} from './public/static/js/lia-motion.mjs';
import {extendedWord} from './public/static/js/lia-libras-core.mjs';
import fs from 'node:fs';
const load=n=>JSON.parse(fs.readFileSync('public/static/libras/'+n+'.json'));
const clips=JSON.parse(fs.readFileSync(0,'utf8')).map(clip=>clip.map(([h,p])=>Object.assign(h,{pose:p})));
"""+code
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=root,input=json.dumps(rows),text=True))
features=node('console.log(JSON.stringify(clips.map(f=>[motion(f,false),motion(f,true)])))',[r for _,_,r in samples])
def export(x):return x.round(5).tolist()
def train(k):
    batch=[(l,f[k]) for (l,t,_),f in zip(samples,features) if not t and f[k]]
    y,x=zip(*batch);sc=StandardScaler().fit(x);sc.scale_[sc.scale_<1e-6]=1
    z=sc.transform(x).clip(-4,4)
    m=LogisticRegression(C=.24,class_weight='balanced',max_iter=900).fit(z,y)
    means=np.array([z[np.array(y)==l].mean(axis=0) for l in m.classes_])
    print(k,len(y),Counter(y))
    return dict(center=export(sc.mean_),scale=export(sc.scale_),labels=m.classes_.tolist(),weights=export(m.coef_),bias=export(m.intercept_),means=export(means),margin=1.2,radius=11)
conf=dict(hand=train(0),body=train(1),allowed=['ajudar','computador','conversar','pessoa','surdo','adeus','máquina','aprendizado'])
(root/'public/static/libras/motion134.json').write_text(json.dumps(conf,separators=(',',':'),ensure_ascii=False)+'\n')
hold=[(l,r) for l,t,r in samples if t]
res=node("""const m=load('motion134'),w=load('words'),e=load('extra133');
console.log(JSON.stringify(clips.map(f=>[extendedWord(f,w,e),recover(f,m),recover(f,{...m,body:{...m.body,margin:999}})])));""",[r for _,r in hold])
for l in conf['allowed']:
    print(l,Counter(tuple(out) for (label,_),out in zip(hold,res) if l==label))
print('confusions',Counter((l,r) for (l,_),(o,r,h) in zip(hold,res) if r and r!=l))
out=node("""const m=load('motion134'),w=load('words'),e=load('extra133'),az=load('az');
const {phraseReader,suggest}=await import('./public/static/js/lia-libras-core.mjs');
console.log(JSON.stringify(clips.map(f=>{
 const scan=phraseReader({letter:h=>suggest(h,az),onlyWords:true,detectOi:true,recognizeWord:r=>recover(r,m,extendedWord(r,w,e))});
 return f.concat([[],[],[],[],[],[]]).map((r,i)=>scan(r,i*100).word).filter(Boolean).join(' ');
})));""",[r for _,r in hold])
for label in ['adeus','máquina','aprendizado']:
    print('stream',label,Counter(result for (l,_),result in zip(hold,out) if label==l))
print('held clips',Counter('skip' if not result else 'ok' if l==result else 'wrong' for (l,_),result in zip(hold,out)))
