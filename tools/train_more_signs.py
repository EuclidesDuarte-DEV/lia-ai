"""Run from directory with minds.npz and both MIT source checkouts (see docs)."""
import csv, json, subprocess, re
from collections import defaultdict,Counter
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
root=Path(__file__).resolve().parents[1]
samples=[]
def add(label,test,frames):
    rows=[[h.round(5).tolist() for h in row if np.isfinite(h).all() and h[5,0]!=0 and h[0,0]!=0] for row in frames.astype(float)]
    samples.append((label,test,rows))
d=np.load('minds.npz')
for i,name in enumerate(d['names']):
    sid=int(re.search(r'Sinalizador(\d+)',name)[1])
    add(d['labels'][i],sid>8,d[str(i)][::3,33:].reshape(-1,2,21,3)*[16,9,16])
groups=defaultdict(list)
for p in sorted(Path('VisuAll2K26.github.io/computer/treino/pontos/palavras').glob('*/*meu*.npz')):
    groups[p.parent.name.lower()].append(p)
for label,files in groups.items():
    for i,p in enumerate(files):
        a=np.load(p)
        add(label,i>=int(.75*len(files)),a['corpo'][::3,33:].reshape(-1,2,21,3)*[a['aspecto'].item(),1,a['aspecto'].item()])
videos=defaultdict(list)
with open('libras-dataset-transform/words_dataset.csv',encoding='utf8') as f:
    for r in list(csv.reader(f))[1:]:
        if r[1] in ('Maça','None'):continue
        xy=np.array([float(v or 0) for v in r[31:35]+r[39:]]).reshape(-1,2)
        h=np.vstack((xy[:1],xy[2:22],xy[1:2],xy[22:]))*[int(r[5]),int(r[6])]
        videos[r[1].lower(),r[0],round(float(r[2])/10)].append(np.column_stack((h,np.zeros(42))).reshape(2,21,3))
seen=Counter()
for (label,name,stride),frames in sorted(videos.items()):
    seen[label]+=1
    add(label,seen[label]<=2,np.array(frames[::max(1,stride)]))
new=sorted((set(groups)-{'neutro'})|set(seen))
js="""import {sequence,word} from './public/static/js/lia-libras-core.mjs';
import fs from 'node:fs';
const old=JSON.parse(fs.readFileSync('public/static/libras/words.json'));
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(x=>[word(x,old),...[1,-1].map(k=>sequence(x.map(row=>row.map(h=>h.map(([a,b])=>[k*a,b,0]))),false))])));"""
def node(code,rows):
    return json.loads(subprocess.check_output(['node','--input-type=module','-e',code],cwd=root,input=json.dumps(rows),text=True))
results=node(js,[x[2] for x in samples])
vectors=[];labels=[];indices=[]
for i,(_,a,b) in enumerate(results):
    if a is None or samples[i][1]:continue
    vectors.extend([a,b]);labels.extend([samples[i][0]]*2)
sc=StandardScaler().fit(vectors)
sc.scale_[sc.scale_<1e-5]=1
x=sc.transform(vectors).clip(-4,4)
m=LogisticRegression(C=.12,max_iter=1000,class_weight='balanced').fit(x,labels)
patterns=np.array([x[np.array(labels)==l].mean(axis=0) for l in m.classes_])
def dump(a):return a.round(5).tolist()
conf=dict(labels=m.classes_.tolist(),added=[l for l in new if l!="sábado"],weights=dump(m.coef_),bias=dump(m.intercept_),center=dump(sc.mean_),scale=dump(sc.scale_),patterns=dump(patterns),threshold=2,radius=14)
(root/'public/static/libras/extra133.json').write_text(json.dumps(conf,separators=(',',':'),ensure_ascii=False)+'\n')
print(len(vectors),new)
for i,(label,test,rows) in enumerate(samples):
    if not test:continue
    old,a,b=results[i]
    if a is None:
        if label in new:print(label,'missing',old)
        continue
    z=sc.transform([a,b]).clip(-4,4)
    logits=m.decision_function(z)
    win=logits.mean(axis=0).argmax()
    guess=m.classes_[win]
    gap=np.diff(np.sort(logits.mean(axis=0))[-2:])[0]
    radius=np.linalg.norm(z-patterns[win],axis=1).mean()
    if label in new or guess in new:print(label,guess,round(gap,1),round(radius,1),old)
check="""import {extendedWord,phraseReader,suggest} from './public/static/js/lia-libras-core.mjs';
import fs from 'node:fs';
const load=name=>JSON.parse(fs.readFileSync('public/static/libras/'+name+'.json'));
const old=load('words'),extra=load('extra133'),az=load('az');
const read=phraseReader({letter:h=>suggest(h,az),onlyWords:true,detectOi:true,recognizeWord:f=>extendedWord(f,old,extra)});
let time=0;
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(rows=>{
 const events=rows.concat([[],[],[],[],[],[]]).map(r=>read(r,time+=100));
 return [extendedWord(rows,old,extra),events.map(e=>e.word).filter(Boolean).join(' ')];
})));"""
hold=[(l,r) for l,t,r in samples if t]
outputs=node(check,[r for l,r in hold])
for group in [conf['added'],['neutro','sábado'],list(d['labels'])]:
    for col in (0,1):
        print(group[0],col,Counter('skip' if not o[col] else 'ok' if l==o[col] else 'wrong' for (l,_),o in zip(hold,outputs) if l in group))
for (l,_),o in zip(hold,outputs):
    if l in new or o[1] and l!=o[1]:print('test',l,o)
# Second simulation adds a visible hold between clips, without removing hands.
for l in conf['added']:
    clips=[[row for row in rows if row] for label,rows in hold if label==l]
    clips=[r+r[-1:]*12 for r in clips if r]
    stream=check.replace('rows.concat([[],[],[],[],[],[]])','rows')
    print('hold',l,Counter(o[1] for o in node(stream,clips)))
