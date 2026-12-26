export const ABC='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
export function posture(hand,pairs){
 if(hand?.length!==21)return null;
 const xyz=hand.map(p=>p.map((v,i)=>v-hand[0][i]));
 const scale=Math.sqrt(xyz.reduce((n,p)=>n+p.reduce((s,x)=>s+x*x,0),0)/21);
 if(!Number.isFinite(scale)||scale<1e-6)return null;
 const v=xyz.map(p=>p.map(x=>x/scale));
 const ds=pairs.map(([a,b])=>1.2*Math.hypot(...v[a].map((x,i)=>x-v[b][i])));
 return [...v.flatMap(([x,y,z])=>[x,y,.55*z]),...ds];
}
export function suggest(hand,model){
 const v=posture(hand,model.pairs);
 if(!v)return '';
 const scores=model.centers.map(group=>Math.sqrt(Math.min(...group.map(c=>{
   let d=0,mirror=0;
   for(let i=0;i<c.length;i++){
    d+=(v[i]-c[i])**2;
    mirror+=((i<63&&i%3===0?-v[i]:v[i])-c[i])**2;
   }
   return Math.min(d,mirror);
 }))));
 const first=Math.min(...scores),i=scores.indexOf(first);
 scores[i]=Infinity;
 return first<model.limits[i]&&first<model.ratio*Math.min(...scores)?ABC[i]:'';
}

// Count only uninterrupted observations. Hold a letter once until the hand
// leaves for a moment, or another stable letter is observed.
export function stabilizer(){
 let pending='',since=0,count=0,held='',last=-Infinity,absent=null;
 return (label,time,visible)=>{
  if(time-last>450){pending='';count=0;}
  last=time;
  if(!visible){
   absent??=time;
   if(time-absent>=350)held='';
  }else absent=null;
  if(!label||!visible){pending='';count=0;return '';}
  if(label!==pending){pending=label;since=time;count=1;return '';}
  if(++count>=5&&time-since>=600&&held!==label){held=label;return label;}
  return '';
 };
}

const mean=xs=>xs.reduce((a,b)=>a+b,0)/xs.length;
const pairs=[[4,8],[4,12],[8,12],[12,16],[16,20],[4,5],[8,5],[12,9],[16,13],[20,17]];
// Each sample is a sequence of frames containing 0..2 detected hands, in
// pixel space. Trim resting frames before pooling the trajectory into bins.
export function sequence(frames,requireMovement=false){
 const valid=frames.map(hands=>hands.filter(h=>h[0][0]||h[0][1])
   .sort((a,b)=>a[9][1]-b[9][1])).filter(h=>h.length);
 if(valid.length<6)return null;
 const height=valid.map(([h])=>h[9][1]);
 const scale=mean(valid.map(([h])=>Math.hypot(...h[9].map((x,i)=>x-h[0][i]))));
 if(!(scale>0))return null;
 const top=Math.min(...height);
 const active=valid.filter(([h])=>h[9][1]<top+scale*2.7);
 if(active.length<5)return null;
 if(requireMovement){
  const variance=[0,1].map(axis=>{
   const wrist=active.map(([h])=>h[0][axis]),center=mean(wrist);
   return mean(wrist.map(v=>(v-center)**2));
  });
  if(Math.sqrt(variance[0]+variance[1])<.25*scale)return null;
 }
 const cx=mean(active.map(([h])=>h[9][0])),cy=mean(active.map(([h])=>h[9][1]));
 const vs=active.map(([h,second])=>{
   const v=posture(h,pairs);
   if(!v)return null;
   return [...[4,8,12,16,20].flatMap(i=>v.slice(i*3,i*3+3)),...v.slice(63),
    (h[9][0]-cx)/scale,(h[9][1]-cy)/scale,second?1:0];
 }).filter(Boolean);
 if(vs.length<5)return null;
 const pool=a=>a[0].map((_,i)=>mean(a.map(v=>v[i])));
 const avg=pool(vs);
 const std=avg.map((m,i)=>Math.sqrt(mean(vs.map(v=>(v[i]-m)**2))));
 const bins=Array.from({length:4},(_,i)=>pool(vs.slice(Math.floor(i*vs.length/4),Math.floor((i+1)*vs.length/4))));
 return [...avg,...std,...bins.flat()];
}

export function word(frames,model){
 const x=sequence(frames,true);
 if(!x||x.some(v=>!Number.isFinite(v)))return '';
 const norm=x.map((a,i)=>Math.min(4,Math.max(-4,(a-model.center[i])/model.scale[i])));
 const scores=model.weights.map((weights,i)=>weights.reduce((s,w,j)=>s+w*norm[j],model.bias[i]));
 const best=Math.max(...scores),i=scores.indexOf(best);
 if(i<0||!Number.isFinite(best))return "";
 scores[i]=-Infinity;
 if(Math.hypot(...norm.map((x,j)=>x-model.patterns[i][j]))>model.radius)return '';
 return best-Math.max(...scores)>=model.threshold?model.labels[i]:'';
}

// Compatibility with reviewed two-hand sequence models from V129.
export function legacy(model){
 if(model?.schema!=='lia-libras-sequence-v1'||model.approved_for_live_inference!==true||
    !Array.isArray(model.examples)||model.examples.length<2||!Number.isFinite(model.max_distance)||
    model.max_distance<=0||!Number.isFinite(model.min_separation)||model.min_separation<0||
    model.examples.some(e=>!e||typeof e.label!=='string'||!e.label||e.label.length>32||
    !Array.isArray(e.vector)||e.vector.length!==2016||e.vector.some(v=>!Number.isFinite(v))))throw Error('Modelo incompatível');
 const history=[];
 return result=>{
  if(!result.landmarks.length){history.length=0;return '';}
  const row=Array(126).fill(0);
  result.landmarks.forEach((h,i)=>{
   const offset=result.handednesses[i][0].categoryName==='Right'?63:0;
   const scale=Math.max(.001,Math.hypot(...['x','y','z'].map(k=>h[9][k]-h[0][k])));
   h.forEach((p,j)=>['x','y','z'].forEach((k,a)=>row[offset+j*3+a]=Math.round((p[k]-h[0][k])/scale*1e5)/1e5));
  });
  history.push(row);
  if(history.length<16)return '';
  if(history.length>16)history.shift();
  const v=history.flat(),scores=new Map();
  for(const {label,vector} of model.examples){
   const d=vector.reduce((s,x,i)=>s+(x-v[i])**2,0);
   scores.set(label,Math.min(d,scores.get(label)??Infinity));
  }
  const [best,next]=[...scores].sort((a,b)=>a[1]-b[1]);
  return next&&best[1]<=model.max_distance&&next[1]-best[1]>=model.min_separation?best[0]:'';
 };
}

// 30 fps. First included frame, end exclusive. Labels denote source order.
const original=[[15,82],[18,83],[26,83],[35,82],[30,82],[26,84],[29,82],[10,81],[19,83],[11,79],[8,31],[21,82],[24,82],[29,82],[29,82],[31,80],[30,79],[23,82],[29,81],[34,84],[26,81],[24,79],[19,81],[28,80],[22,46],[20,80]];
export function cuts(hash){
 const archive=hash==='f2df903a311e73b4634b801982115cb966c9573710a495af3645d7a9a9c874d0'||hash==='78aeb795ffa0c1eb2f8cecd7f8b6dffde4b73824688a3b43466d3d8001a6550c';
 if(!archive&&hash!=='d1e4e659b0b889d9fab9ce5bf1cfdee20fd0b26a55eba1af3863cb45d2a73863')return null;
 let offset=0;
 return Object.fromEntries(original.map(([a,b],i)=>{
   const first=archive?offset:90*i+a;
   offset+=b-a;
   return [ABC[i],[first/30,(first+b-a)/30]];
 }));
}
export function spelling(text){
 return text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z]+/g,' ').trim();
}

// Never classify the two hands used to start the camera session.
export function readiness(){
 let started=null,last=-Infinity,reference,ready=false;
 return (hands,time,skip=false)=>{
  if(skip)ready=true;
  if(ready)return 'reading';
  const palms=hands.map(h=>[h[0],h[9],h[8],h[12],h[20]]).sort((a,b)=>a[0][0]-b[0][0]);
  if(reference){
   // A drop or a deliberate change starts a new gesture, including two-hand words.
   const moved=palms.length!==2||palms.some((h,i)=>{
    const initial=reference[i];
    const scale=Math.max(1,Math.hypot(initial[0][0]-initial[1][0],initial[0][1]-initial[1][1]));
    return h.some((p,j)=>Math.hypot(p[0]-initial[j][0],p[1]-initial[j][1])>scale*.58);
   });
   if(moved)ready=true;
   return ready?'reading':'ready';
  }
  if(hands.length!==2||time-last>450)started=null;
  last=time;
  if(hands.length!==2)return 'waiting';
  started??=time;
  if(time-started<450)return 'holding';
  reference=palms;
  return 'ready';
 };
}

// An isolated sign ends after a short pause without hands or at the 4 s limit.
// A sequence that already contributed letters must never also emit a word.
// Short moving O -> I. Use palm-relative distances, independent of handedness.
// Two observations at each endpoint and a change of position or hand shape
// are required. The initial two-hand camera prompt never enters this buffer.
export function greeting(){
 let first=null,rounds=0,ends=0,last=-Infinity,latched=false;
 return (hands,now,prediction)=>{
  if(now-last>330){first=null;rounds=ends=0;latched=false;}
  if(hands.length!==1)return false;
  const h=hands[0];
  last=now;
  const dist=(i,j)=>Math.hypot(...h[i].map((v,k)=>v-h[j][k]));
  const scale=dist(0,9);
  if(!Number.isFinite(scale)||scale<.001)return false;
  const ratio=(a,b)=>dist(a,b)/scale;
  const lift=(h[17][1]-h[20][1])/scale;
  const ring=ratio(4,8)<.44&&ratio(4,12)<.58&&ratio(8,5)>.48&&ratio(12,9)>.47&&lift<.49;
  const pinky=lift>.42&&ratio(20,17)>.55&&ratio(20,0)>1.18&&ratio(4,8)<.7&&
              ratio(8,5)<.72&&ratio(12,9)<.8&&ratio(16,13)<.78;
  const o=ring||prediction==='O',i=pinky||prediction==='I';
  if(o&&!i){
   if(!first||now-first.time>1550||now-first.seen>330){
    first={time:now,wrist:h[0],lift,classified:false};rounds=0;
   }
   first.seen=now;first.classified||=prediction==='O';
   rounds++;ends=0;latched=false;
   return false;
  }
  if(latched||!first||rounds<2||now-first.seen>950)return false;
  if(!i){ends=0;return false;}
  const motion=Math.hypot(h[0][0]-first.wrist[0],h[0][1]-first.wrist[1])/scale;
  if(++ends<2||now-first.time<150)return false;
  if((first.classified&&prediction==='I')||(motion>.24&&motion<4&&lift-first.lift>.19)){
   latched=true;first=null;return true;
  }
  return false;
 };
}

export function signReader({letter,recognizeWord,detectOi=false,onlyWords=false,maxDuration=4000}){
 const oi=greeting();
 let lastLetter='',suppressI=false;
 const stable=stabilizer();
 let clip=null,previous=-Infinity,blocked=false,missingSince=null;
 return (hands,now)=>{
  if(now-previous>650){clip=null;blocked=false;}
  previous=now;
  const visible=hands.length>0;
  const candidate=hands.length===1?letter(hands[0]):'';
  if(!visible&&missingSince!==null&&now-missingSince>=350){lastLetter='';suppressI=false;}
  if(detectOi&&oi(hands,now,candidate)){
   if(clip)clip.spelled=true;
   suppressI=true;
   const prefix=lastLetter==='O';lastLetter='I';
   return prefix?{letter:'I',greeting:true}:{word:'oi',greeting:true};
  }
  const accepted=stable(onlyWords?'':candidate,now,visible);
  if(!visible){
   missingSince??=now;
   if(now-missingSince>=400)blocked=false;
  }else missingSince=null;
  if(visible&&!clip&&!blocked)clip={start:now,last:now,frames:[],spelled:false};
  if(clip&&visible){
   clip.last=now;
   if(!clip.spelled)clip.frames.push(hands);
  }
  if(accepted){
   if(suppressI&&accepted==='I')return {};
   suppressI=false;lastLetter=accepted;
   if(clip)clip.spelled=true;
   return {letter:accepted};
  }
  if(clip&&(now-clip.last>=400||now-clip.start>=maxDuration)){
   const finished=clip;clip=null;blocked=visible;
   if(!finished.spelled&&finished.frames.length>=6&&recognizeWord){
    const label=recognizeWord(finished.frames);
    return label?{word:label}:{uncertain:true};
   }
  }
  return {candidate:onlyWords||suppressI?'':candidate};
 };
}

// The additional sources share 2D points. Average both orientations before
// choosing a class. Original words and rest are competing negative classes.
export function extendedWord(frames,model,extra){
 if(!extra)return word(frames,model);
 const v=sequence(frames.map(row=>row.map(h=>h.map(([x,y])=>[x,y,0]))));
 if(!v)return '';
 const features=[1,-1].map(sign=>v.map((x,j)=>{
  const k=j%28;
  const flip=(j<28||j>=56)&&(k===25||k<15&&k%3===0);
  return Math.max(-4,Math.min(4,((flip?sign*x:x)-extra.center[j])/extra.scale[j]));
 }));
 const scores=extra.weights.map((w,i)=>w.reduce((a,x,j)=>a+x*(features[0][j]+features[1][j])/2,extra.bias[i]));
 const best=Math.max(...scores),i=scores.indexOf(best);
 if(i<0||!Number.isFinite(best))return '';
 const label=extra.labels[i];
 scores[i]=-Infinity;
 const gap=best-Math.max(...scores);
 if(label==='neutro'&&gap>=1)return '';
 if(extra.added.includes(label)){
  const d=mean(features.map(z=>Math.hypot(...z.map((x,j)=>x-extra.patterns[i][j]))));
  if(gap>=extra.threshold&&d<=extra.radius)return label;
  if(gap>=1)return '';
 }
 return word(frames,model);
}

function changed(a,b,limit){
 if(a.length!==b.length)return true;
 const sorted=x=>x.slice().sort((u,v)=>u[0][0]-v[0][0]);
 const prev=sorted(a);
 return sorted(b).some((hand,i)=>{
  const scale=Math.max(.001,Math.hypot(hand[0][0]-hand[9][0],hand[0][1]-hand[9][1]));
  return [0,4,8,12,16,20].some(k=>Math.hypot(hand[k][0]-prev[i][k][0],hand[k][1]-prev[i][k][1])>scale*limit);
 });
}

// Deliberate holds act as boundaries. Wait for an explicit pause of nearly a
// second. Wait for renewed motion to avoid repeats.
export function phraseReader(options){
 options={...options,maxDuration:8500};
 let scan=signReader(options),anchor=null,still=0,locked=false,started=0,last=-Infinity;
 return (hands,now)=>{
  if(now-last>650){anchor=null;locked=false;scan=signReader(options);}
  last=now;
  if(!hands.length){
   anchor=null;locked=false;
   return scan(hands,now);
  }
  if(locked){
   if(!changed(anchor,hands,.42))return {};
   locked=false;anchor=null;
  }
  if(!anchor){anchor=hands;still=started=now;}
  else if(changed(anchor,hands,.20)){anchor=hands;still=now;}
  const event=scan(hands,now);
  if(event.word||event.uncertain||event.greeting){
   locked=true;anchor=hands;scan=signReader(options);return event;
  }
  if(now-still>=900&&now-started>=1200){
   const end=scan([],now+410);
   locked=true;anchor=hands;scan=signReader(options);
   return event.letter?event:end;
  }
  return event;
 };
}
