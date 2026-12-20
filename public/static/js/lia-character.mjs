// Live portrait for the companion. The browser draws it directly. No video,
// camera, microphone, canvas stream or external service is required.
let serial=0;
const eye=(right,tag)=>'<g transform="'+(right?'translate(240 0) scale(-1 1)':'translate(0 0)')+'">'+
 '<path class="lc-brow" d="M73 96Q83 84 103 91Q108 93 107 95Q85 91 73 97" fill="#37202c"/>'+
 '<path d="M77 106Q91 93 105 105" stroke="#bd7261" stroke-width="2" fill="none" opacity=".7"/>'+
 '<g class="lc-blink">'+
 '<clipPath id="'+tag+'"><path d="M76 107Q89 94 105 109Q93 119 80 112Z"/></clipPath>'+
 '<g clip-path="url(#'+tag+')"><path fill="#fffbf6" d="M72 98h37v19H72z"/>'+
 '<g class="lc-iris" style="--side:'+(right?-1:1)+'"><circle cx="92" cy="107" r="8.6" fill="#301d29"/><circle cx="92" cy="107" r="7.2" fill="#774030"/><circle cx="92" cy="107" r="4.9" fill="#211523"/>'+
 '<path d="M87 111q5 5 10 0" fill="none" stroke="#d49552" stroke-width="1.3"/>'+
 '<circle cx="'+(right?95:89)+'" cy="104" r="2.4" fill="white"/><circle cx="95" cy="109" r=".9" fill="white"/></g></g>'+
 '<path d="M105 109Q91 94 79 104l-6-2 4 4-6-1 8 6Q90 98 105 110" fill="#351e2c"/></g>'+
 '<path class="lc-lid" d="M76 108q14 11 28 0" fill="none" stroke="#492333" stroke-linecap="round" stroke-width="3"/></g>';
function drawing(prefix){
 return ('<svg viewBox="0 0 240 234" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">'+
 '<defs>'+
 '<linearGradient id="__hair" x2=".8" y2="1"><stop stop-color="#503239"/><stop offset=".48" stop-color="#301d2b"/><stop offset="1" stop-color="#181524"/></linearGradient>'+
 '<radialGradient id="__skin" cx=".48" cy=".48" r=".57"><stop stop-color="#ffd2ad"/><stop offset=".68" stop-color="#efa981"/><stop offset="1" stop-color="#bf6758"/></radialGradient>'+
 '<radialGradient id="__rose"><stop stop-color="#f46870" stop-opacity=".54"/><stop offset="1" stop-color="#f17271" stop-opacity="0"/></radialGradient>'+
 '<linearGradient id="__silk" x2=".3" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="#dcdcf3"/></linearGradient>'+
 '<linearGradient id="__gold" x2="1" y2=".8"><stop stop-color="#dc8738"/><stop offset=".5" stop-color="#ffecac"/><stop offset="1" stop-color="#cd7b30"/></linearGradient></defs>'+
 '<path d="M58 58C32 91 52 129 32 153Q7 181 27 204L12 234H229Q240 209 219 184C230 151 194 145 196 116Q202 62 164 37Z" fill="url(#__hair)"/>'+
 '<path d="M100 147L95 181 59 203 112 234H141L184 199 145 178 140 147Z" fill="#df916e"/>'+
 '<path d="M100 150l-3 29q24 18 46-13l-3-16Z" fill="#a04743" opacity=".5"/>'+
 '<path d="M16 235Q22 204 42 199L93 180 119 226 146 180 201 202Q220 207 224 235Z" fill="url(#__silk)"/>'+
 '<path d="M97 172l-24 14 3 31 19-11 20 28h7zM144 171l23 15-4 30-19-9-20 27h-5Z" fill="#fff"/>'+
 '<path d="M98 186Q118 211 144 186" stroke="url(#__gold)" stroke-width="2" fill="none"/><circle cx="120" cy="199" r="3.6" fill="url(#__gold)"/>'+
 '<g class="lc-head">'+
 '<path d="M54 108Q28 67 68 29Q87 6 125 15Q168 3 189 52Q205 79 186 130L168 146 73 139Z" fill="url(#__hair)"/>'+
 '<path d="M69 110C48 90 46 134 70 137M170 110C193 90 193 134 170 137" fill="#e09574" stroke="#a54e47" stroke-width="1.5"/>'+
 '<path d="M62 90C63 39 98 27 125 33Q182 34 177 99L170 129Q165 152 139 169Q121 182 101 170Q75 151 70 131Z" fill="url(#__skin)"/>'+
 '<ellipse cx="88" cy="126" rx="24" ry="15" fill="url(#__rose)"/><ellipse cx="153" cy="126" rx="24" ry="15" fill="url(#__rose)"/>'+
 eye(false,'__left')+eye(true,'__right')+
 '<path d="M118 114l-5 14q7 6 14 0" stroke="#c36a56" stroke-width="1.7" stroke-linecap="round" fill="none"/>'+
 '<path d="M118 125h4" stroke="#ffe2c0" stroke-width="2.8" stroke-linecap="round"/>'+
 '<g class="lc-smile"><path d="M101 141Q111 140 117 139L121 141Q125 138 130 140L139 141Q120 165 101 141Z" fill="#ae3e4d"/>'+
 '<path d="M104 142Q120 147 136 142Q120 155 104 142" fill="#fff6eb"/><path d="M112 151q8 3 15 0" fill="none" stroke="#f28c8b" stroke-width="2"/></g>'+
 '<g class="lc-say"><path d="M104 141Q121 136 136 141Q134 157 120 157Q107 156 104 141" fill="#ad3c4c"/>'+
 '<path d="M106 142Q120 144 134 142Q120 166 106 142" fill="#551e35"/><path d="M107 142Q120 141 133 142L130 145H110Z" fill="#fff"/><ellipse cx="120" cy="151" rx="6.8" ry="2.2" fill="#f97983"/></g>'+
 '<path d="M62 132c-16-3-12 28 1 24q8-2 7-18M178 132c16-3 12 28-1 24q-8-2-7-18" fill="none" stroke="url(#__gold)" stroke-width="3.5"/>'+
 '<path d="M132 29C119 76 58 51 67 114C41 70 64 11 126 17Q156 10 176 43Q202 81 175 111Q180 75 150 67Q133 57 132 29" fill="url(#__hair)"/>'+
 '<path d="M103 20C72 30 49 56 54 89S69 128 47 157Q21 192 43 217Q48 226 39 238L73 238C98 210 57 203 79 172C54 183 84 161 72 137C45 82 94 59 103 20" fill="url(#__hair)"/>'+
 '<path d="M173 39C207 72 171 117 188 142C231 182 186 200 207 234H177C156 205 200 186 171 156Q164 186 150 179Q173 174 167 146Q197 75 153 58Z" fill="url(#__hair)"/>'+
 '<g fill="none" stroke-linecap="round"><path d="M123 24C92 28 88 47 65 63M140 24Q178 36 182 71M58 78Q51 98 63 124T53 170Q27 207 58 222M184 114C172 155 207 148 201 184" stroke="#995c4c" stroke-width="3.1" opacity=".46"/>'+
 '<path d="M118 35Q113 44 89 53M76 47Q50 78 66 117M149 39Q166 54 171 78M55 155Q32 187 45 202M188 159Q203 178 187 200" stroke="#e3a17b" stroke-width="1.7" opacity=".37"/>'+
 '<path d="M50 84Q31 105 48 139T40 181M183 55Q208 86 193 121T218 177M126 18Q148 1 166 24" stroke="#372430" stroke-width="2.3"/></g></g></svg>').replaceAll('__',prefix);
}
export function createCharacter(doc=document){
 const node=doc.createElement('div');
 node.className='lia-character';node.setAttribute('aria-hidden','true');
 node.innerHTML=drawing('lia'+(++serial)+'-');
 function update(phase,vocal=false){
  const next=vocal?'speaking':phase==='listening'?'listening':phase==='thinking'?'thinking':'idle';
  if(node.dataset.mood!==next)node.dataset.mood=next;
 }
 update();
 return {node,update};
}
