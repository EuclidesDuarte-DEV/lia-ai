// Spatial and temporal features shared by offline fitting and live inference.
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
export function motion(frames,body){
 const rows=[];
 for(const hands of frames){
  if(!hands.length)continue;
  const [h,b]=hands.slice().sort((a,b)=>a[9][1]-b[9][1]);
  const size=dist(h[0],h[9]);
  if(!(size>1e-6))continue;
  const p=hands.pose;
  if(body&&(!p||p.length!==5||dist(p[1],p[2])<size*.8))continue;
  const row=[b?1:0,...[4,8,12,16,20].flatMap(k=>[dist(h[k],h[0])/size,(h[k][1]-h[0][1])/size,dist(h[k],h[4])/size]),
    ...[4,8,12,16].map(k=>dist(h[k],h[k+4])/size),b?dist(h[9],b[9])/size:0];
  if(body){
   const [nose,l,r,e,f]=p,w=dist(l,r),c=[(l[0]+r[0])/2,(l[1]+r[1])/2];
   row.push(dist(h[9],nose)/w,dist(h[8],nose)/w,(h[9][1]-c[1])/w,Math.abs(h[9][0]-c[0])/w,
    Math.min(e[1],f[1])/w-c[1]/w,dist(e,f)/w,(nose[1]-c[1])/w,Math.abs(l[1]-r[1])/w);
  }
  rows.push({row,h,size});
 }
 if(rows.length<6)return null;
 const scale=avg(rows.map(x=>x.size)),cx=avg(rows.map(x=>x.h[9][0])),cy=avg(rows.map(x=>x.h[9][1]));
 const v=rows.map(({row,h},i)=>[...row,Math.abs(h[9][0]-cx)/scale,(h[9][1]-cy)/scale,i?dist(h[9],rows[i-1].h[9])/scale:0].map(x=>Math.max(-5,Math.min(x,5))));
 const pool=a=>a[0].map((_,i)=>avg(a.map(r=>r[i])));
 const m=pool(v);
 const result=[...m,...m.map((x,j)=>Math.sqrt(avg(v.map(r=>(r[j]-x)**2)))),...pool(v.slice(0,Math.floor(v.length/2))),...pool(v.slice(Math.floor(v.length/2)))];
 return result.every(Number.isFinite)?result:null;
}
function classify(x,m){
 if(!x)return '';
 const z=x.map((v,i)=>Math.max(-4,Math.min(4,(v-m.center[i])/m.scale[i])));
 const scores=m.weights.map((w,i)=>w.reduce((a,b,j)=>a+b*z[j],m.bias[i]));
 const best=Math.max(...scores),k=scores.indexOf(best);
 if(k<0)return '';
 scores[k]=-Infinity;
 const delta=best-Math.max(...scores);
 const d=Math.hypot(...z.map((a,i)=>a-m.means[k][i]));
 return delta>=m.margin&&d<m.radius?m.labels[k]:'';
}
export function recover(frames,models,prior=''){
 if(!models)return prior;
 const pose=classify(motion(frames,true),models.body);
 const hand=classify(motion(frames,false),models.hand);
 if(pose==='neutro'||hand==='neutro')return '';
 if(pose&&hand&&pose!==hand)return '';
 if(prior&&prior!==pose){
  if(pose&&models.allowed.includes(pose))return pose;
  if(hand&&hand!==prior)return '';
  return prior;
 }
 const choice=pose||hand;
 return prior||(models.allowed.includes(choice)?choice:'');
}

// Non-manual cues only offer edits. They never silently change a message.
export function cues(){
 let raised=null,previous=-Infinity,turns=[];
 return (result,now)=>{
  const face=result?.faceLandmarks?.[0];
  if(now-previous>450||!face){raised=null;turns=[];}
  previous=now;
  if(!face)return '';
  const weights=Object.fromEntries((result.faceBlendshapes?.[0]?.categories||[]).map(x=>[x.categoryName,x.score]));
  if(weights.browOuterUpLeft>.36&&weights.browOuterUpRight>.36&&weights.browInnerUp>.28)raised??=now;
  else raised=null;
  const l=face[33],r=face[263],nose=face[1];
  if(l&&r&&nose&&Math.abs(l.x-r.x)>.025){
   const yaw=(nose.x-(l.x+r.x)/2)/Math.abs(l.x-r.x);
   turns=turns.filter(t=>now-t.time<1400);
   if(Math.abs(yaw)>.19&&Math.sign(yaw)!==turns.at(-1)?.side)turns.push({side:Math.sign(yaw),time:now});
  }
  if(turns.length>=3){turns=[];return 'negative';}
  return raised!==null&&now-raised>=400?'question':'';
 };
}

const subjects=new Map([['pessoa','a pessoa'],['pessoa surdo','a pessoa surda'],['mãe','a mãe'],['professor','o professor'],['aluno','o aluno'],['filho','o filho']]);
const verbs=new Map([['conversar','conversa'],['ajudar','ajuda'],['dançar','dança'],['conhecer','conhece']]);
export function portuguese(raw,cue=''){
 const text=raw.trim().toLocaleLowerCase('pt-BR').replace(/\s+/g,' ');
 if(!text||/[.?!]/.test(text))return '';
 const pieces=text.split(' ');
 const index=pieces.findIndex(w=>verbs.has(w));
 const subject=subjects.get(pieces.slice(0,index).join(' '));
 let line='';
 if(subject&&index>0){
  const verb=pieces[index],tail=pieces.slice(index+1).join(' ');
  const object=subjects.get(tail);
  if(!tail||object&&verb!=='dançar'){
   line=subject+(cue==='negative'?' não ':' ')+verbs.get(verb)+(object?(verb==='conversar'?' com ':' ')+object:'');
  }
 }
 if(!line&&cue==='question')line=text;
 if(!line)return '';
 return line[0].toLocaleUpperCase('pt-BR')+line.slice(1)+(cue==='question'?'?':'.');
}
