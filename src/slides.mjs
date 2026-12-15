// ECMA-376 presentation, widescreen, with editable title and body shapes.
import {zip,xml} from './documents.mjs';
const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const ns=' xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="'+office+'" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
const prolog='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const links=entries=>prolog+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+entries.map(([type,file],i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+office+'/'+type+'" Target="'+file+'"/>').join('')+'</Relationships>';
const tags=['dk1','lt1','dk2','lt2','accent1','accent2','accent3','accent4','accent5','accent6','hlink','folHlink'];
const palette=['211E45','FFFFFF','413D66','F7F6FD','5C42BD','137668','A4462D','3654A5','7D418C','B88928','234BBB','713486'];
function theme(){
 const fonts=['major','minor'].map(t=>'<a:'+t+'Font><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:'+t+'Font>').join('');
 const fill='<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
 return prolog+'<a:theme'+ns+' name="LIA"><a:themeElements><a:clrScheme name="LIA">'+tags.map((t,i)=>'<a:'+t+'><a:srgbClr val="'+palette[i]+'"/></a:'+t+'>').join('')+'</a:clrScheme><a:fontScheme name="LIA">'+fonts+'</a:fontScheme><a:fmtScheme name="LIA"><a:fillStyleLst>'+fill.repeat(3)+'</a:fillStyleLst><a:lnStyleLst>'+('<a:ln w="12700">'+fill+'</a:ln>').repeat(3)+'</a:lnStyleLst><a:effectStyleLst>'+'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)+'</a:effectStyleLst><a:bgFillStyleLst>'+fill.repeat(3)+'</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>';
}
const tree='<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';
function box(id,x,y,w,h,size,color,lines,bold=false){
 const body=lines.map(t=>'<a:p><a:pPr><a:spcAft><a:spcPts val="1100"/></a:spcAft></a:pPr><a:r><a:rPr lang="pt-BR" sz="'+size+'" b="'+Number(bold)+'"><a:solidFill><a:srgbClr val="'+color+'"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>'+xml(t)+'</a:t></a:r></a:p>').join('');
 return '<p:sp><p:nvSpPr><p:cNvPr id="'+id+'" name="Texto '+id+'"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="'+x+'" y="'+y+'"/><a:ext cx="'+w+'" cy="'+h+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square"><a:normAutofit/></a:bodyPr><a:lstStyle/>'+body+'</p:txBody></p:sp>';
}
export function slides(text){
 const sections=[];
 for(const l of text.split(/\r?\n/)){
  const t=l.trim().replace(/^#+\s*/,'').replace(/\*\*/g,'').replace(/^[-*]\s+/,'• ');
  if(!t||/^---+$/.test(t))continue;
  if(!sections.length||/^#{1,4}\s+/.test(l.trim()))sections.push({title:t.slice(0,135),lines:t.length>135?[t.slice(135)]:[]});
  else sections.at(-1).lines.push(t);
 }
 const out=[];
 for(const {title,lines} of sections){
  let slide={title,lines:[]};out.push(slide);
  let used=0;
  for(let line of lines){
   while(line){
    let n=line.length>240?line.lastIndexOf(' ',240):line.length;
    if(n<30&&line.length>240)n=240;
    const cost=Math.ceil(n/66)+.6;
    if(used+cost>9||slide.lines.length===5){slide={title,lines:[]};out.push(slide);used=0;}
    slide.lines.push(line.slice(0,n));used+=cost;line=line.slice(n).trimStart();
   }
  }
 }
 if(!out.length||out.length>60)throw Error('SLIDE_LIMIT');
 return out;
}
export function pptx(text){
 const deck=slides(text),files={},types=[];
 function add(path,type,body){files['ppt/'+path]=prolog+body;types.push('<Override PartName="/ppt/'+path+'" ContentType="application/vnd.openxmlformats-officedocument.presentationml.'+type+'+xml"/>');}
 files['_rels/.rels']=links([['officeDocument','ppt/presentation.xml']]);
 files['ppt/theme/theme1.xml']=theme();
 files['ppt/_rels/presentation.xml.rels']=links([['slideMaster','slideMasters/slideMaster1.xml'],...deck.map((_,i)=>['slide','slides/slide'+(i+1)+'.xml'])]);
 files['ppt/slideMasters/_rels/slideMaster1.xml.rels']=links([['slideLayout','../slideLayouts/slideLayout1.xml'],['theme','../theme/theme1.xml']]);
 files['ppt/slideLayouts/_rels/slideLayout1.xml.rels']=links([['slideMaster','../slideMasters/slideMaster1.xml']]);
 const empty='<p:cSld>'+tree+'</p:spTree></p:cSld>';
 add('slideMasters/slideMaster1.xml','slideMaster','<p:sldMaster'+ns+'>'+empty+'<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" '+tags.slice(4).map(t=>t+'="'+t+'"').join(' ')+'/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle/></p:txStyles></p:sldMaster>');
 add('slideLayouts/slideLayout1.xml','slideLayout','<p:sldLayout'+ns+' type="blank" preserve="1">'+empty+'<p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>');
 add('presentation.xml','presentation.main','<p:presentation'+ns+'><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>'+deck.map((_,i)=>'<p:sldId id="'+(i+256)+'" r:id="rId'+(i+2)+'"/>').join('')+'</p:sldIdLst><p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>');
 deck.forEach(({title,lines},i)=>{
  const intro=i===0&&!lines.length;
  const bg=intro?'272051':'F8F7FF',fg=intro?'FFFFFF':'241E4D',accent=intro?'D6CDFF':'5C42BD';
  const header=box(2,600000,380000,10900000,480000,1400,accent,['LIA AI     /     '+String(i+1).padStart(2,'0')+'      DE      '+deck.length],true);
  const heading=box(3,600000,intro?2200000:940000,10900000,intro?3400000:1430000,intro?4100:title.length>84?2450:3000,fg,[title],true);
  const body=lines.length?box(4,600000,2450000,10800000,3880000,1950,'373452',lines):'';
  add('slides/slide'+(i+1)+'.xml','slide','<p:sld'+ns+'><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="'+bg+'"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>'+tree+header+heading+body+'</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>');
  files['ppt/slides/_rels/slide'+(i+1)+'.xml.rels']=links([['slideLayout','../slideLayouts/slideLayout1.xml']]);
 });
 files['[Content_Types].xml']=prolog+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>'+types.join('')+'</Types>';
 return zip(files);
}
