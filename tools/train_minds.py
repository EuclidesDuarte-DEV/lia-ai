"""Train on isolated signs, holding out complete signers. See docs/LIBRAS_AZ.md."""
import numpy as np, json, re, subprocess
from pathlib import Path
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
root=Path(__file__).resolve().parents[1]
d=np.load('minds.npz')
ids=np.array([int(re.search('Sinalizador([0-9]+)',s,re.I)[1]) for s in d['names']])
labels,y=np.unique(d['labels'],return_inverse=True)
js="""import {sequence} from './public/static/js/lia-libras-core.mjs';
import fs from 'node:fs';
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(x=>sequence(x,true))));"""
def features(i):
    # video frames sampled at ~10 Hz
    hands=d[str(i)][::3,33:].reshape(-1,2,21,3)*[16,9,16]
    return hands.round(5).tolist()
vectors=[]
for i in range(0,len(y),20):
    batch=json.dumps([features(j) for j in range(i,i+20)])
    vectors+=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],cwd=root,input=batch,text=True))
ok=np.array([v is not None for v in vectors])
X=np.array([v or [0]*168 for v in vectors])
fit=ok & (ids<=8); val=ids==10; test=ids>10
sc=StandardScaler().fit(X[fit])
sc.scale_[sc.scale_<1e-5]=1
xx=sc.transform(X).clip(-4,4)
m=LogisticRegression(C=.1,max_iter=1000).fit(xx[fit],y[fit])
def export(a):return a.round(6).tolist()
conf=dict(labels=labels.tolist(),weights=export(m.coef_),bias=export(m.intercept_),center=export(sc.mean_),scale=export(sc.scale_))
scores=xx@np.array(conf['weights']).T+conf['bias']
pred=scores.argmax(axis=1)
# Extra rejection for hand shapes unlike the training vocabulary.
means=np.array([xx[fit&(y==i)].mean(axis=0) for i in range(len(labels))])
conf['patterns']=export(means)
distance=np.linalg.norm(xx-means[pred],axis=1)
conf['radius']=round(float(np.quantile(distance[val&ok&(pred==y)],.95)),5)
print('radius',conf['radius'])
inlier=distance<=conf['radius']
gap=np.diff(np.sort(scores)[:,-2:],axis=1).ravel()
def report(mask,t):
 keep=mask&ok&inlier&(gap>=t)
 return sum(keep&(y==pred)),sum(keep&(y!=pred)),sum(mask&~keep)
threshold=5
for t in np.arange(1.,6,.5):
 a,b,c=report(val,t)
 if a>=15 and b<=a*.10:
    threshold=t;break
print(set(ids[fit]),fit.sum(),set(ids[val]),set(ids[test]),threshold,report(val,threshold))
print('test',report(test,threshold))
for i,l in enumerate(labels):print(l,*report(test&(y==i),threshold))
conf['threshold']=float(threshold)
(root/'public/static/libras/words.json').write_text(json.dumps(conf,separators=(',',':'))+'\n')
# Run the shipped JS including live motion and rejection gates, not just the classifier.
check="""import {word} from './public/static/js/lia-libras-core.mjs';
import fs from 'node:fs';
const model=JSON.parse(fs.readFileSync('public/static/libras/words.json'));
console.log(JSON.stringify(JSON.parse(fs.readFileSync(0,'utf8')).map(x=>word(x,model))));"""
results=[]
indices=np.flatnonzero(test)
for start in range(0,len(indices),20):
 batch=json.dumps([features(i) for i in indices[start:start+20]])
 results.extend(json.loads(subprocess.check_output(['node','--input-type=module','-e',check],cwd=root,input=batch,text=True)))
actual=labels[y[test]]
out=np.array(results)
print('palavra,acertos,erros,sem sugestao')
for label in list(labels)+['Total']:
 mask=actual==label if label!='Total' else np.ones(len(actual),bool)
 print(label,sum(mask&(out==actual)),sum(mask&(out!=actual)&(out!='')),sum(mask&(out=='')),sep=',')
