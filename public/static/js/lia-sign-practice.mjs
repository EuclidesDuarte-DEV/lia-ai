// Session-only vocabulary. Store normalized summaries, not video or raw frames.
import {posture} from './lia-libras-core.mjs?v=132';

const pairs=[[4,8],[4,12],[8,12],[12,16],[16,20],[20,17],[8,5]];
export function template(frames){
 const active=frames.filter(x=>x.length>0);
 if(active.length<6||active.length>80)return null;
 const ref=active.map(hands=>hands.slice().sort((a,b)=>a[9][1]-b[9][1]));
 const first=ref[0][0][9];
 const vectors=ref.map(([h,other])=>{
  const v=posture(h,pairs);
  const size=Math.hypot(...h[0].map((x,i)=>x-h[9][i]));
  if(!v||!(size>.001))return null;
  const relative=p=>[0,1].map(i=>Math.max(-3,Math.min(3,(p[i]-first[i])/size)));
  const secondary=other&&posture(other,pairs);
  return [...[4,8,12,16,20].flatMap(i=>v.slice(i*3,i*3+3)),...v.slice(-7),
   ...relative(h[9]),...(secondary?[2,...relative(other[9]),...secondary.slice(-7)]:Array(10).fill(0))];
 });
 if(vectors.some(v=>!v||v.some(x=>!Number.isFinite(x))))return null;
 return Array.from({length:8},(_,k)=>{
  const row=vectors.slice(Math.floor(k*vectors.length/8),Math.ceil((k+1)*vectors.length/8));
  return row[0].map((_,i)=>row.reduce((s,r)=>s+r[i],0)/row.length);
 }).flat();
}

function distance(a,b){
 return Math.sqrt(a.reduce((s,v,i)=>s+(v-b[i])**2,0)/a.length);
}
export function vocabulary(){
 const entries=new Map();
 let pending=null;
 function capture(frames){
  if(!pending)return '';
  const v=template(frames);
  if(!v)return 'Sinal muito curto. Repita por cerca de um segundo.';
  const {label,samples}=pending;
  if(samples.some(other=>distance(v,other)>.32))return 'O movimento mudou bastante. Repita o mesmo sinal.';
  if(samples.length<2){
   samples.push(v);
   return 'Agora repita “'+label+'” pela '+(samples.length+1)+'ª vez.';
  }
  // Verify a third repetition against both examples and competing labels.
  if(recognize(frames,label))return 'Sinal parecido com outro já ensinado. Tente uma variação mais distinta.';
  const radius=Math.max(.12,Math.min(.32,Math.max(...samples.map(x=>distance(v,x)),distance(...samples))*1.35));
  entries.set(label,{samples:[...samples,v],radius});pending=null;
  return 'Aprendi “'+label+'” nesta aba. Faça o sinal para testar.';
 }
 function recognize(frames,exclude=''){
  if(!entries.size)return '';
  const v=template(frames);
  if(!v)return '';
  const scores=[];
  for(const [name,{samples,radius}] of entries){
   if(name===exclude)continue;
   const d=samples.map(s=>distance(v,s)).sort((a,b)=>a-b);
   scores.push({name,score:d[1],radius});
  }
  scores.sort((a,b)=>a.score-b.score);
  const [first,second]=scores;
  return first&&first.score<=first.radius&&(!second||first.score+.04<second.score)?first.name:'';
 }
 return {
  begin(label){
   label=label.trim().normalize('NFC').toLocaleLowerCase('pt-BR');
   if(!/^[a-záàâãéêíóôõúüç][a-záàâãéêíóôõúüç -]{0,39}$/i.test(label))throw Error('Digite apenas letras, espaços e hífens.');
   if(!entries.has(label)&&entries.size>=50)throw Error('Limite de 50 sinais nesta aba.');
   pending={label,samples:[]};
  },
  capture,recognize,active:()=>!!pending,labels:()=>[...entries.keys()],
  cancel(){pending=null;},clear(){entries.clear();pending=null;}
 };
}
