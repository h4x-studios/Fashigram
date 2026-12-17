// Closed choices only. Never interpolate arbitrary stored values into SVG.
export const choices = {
  style:['bob','waves','buns','tails'],
  skin:['porcelain','peach','honey','almond','cocoa','umber'],
  eyes:['garnet','jade','ocean','hazel','violet','onyx'],
  lips:['rose','coral','wine','plum'],
  detail:['natural','freckles','blush','stars','beauty'],
  frames:['none','gold','ink'],
  scene:['blush','garden','dusk','pearl','lilac']
};
export const swatches = {
  skin:['#ffdfc1','#f5ba92','#e69965','#ba7453','#894e37','#593329'],
  eyes:['#a3345b','#237969','#3b689e','#895729','#8954af','#382b34'],
  lips:['#b44458','#db614c','#842342','#7d376c'],
  scene:['#f4c6cc','#a7cbb8','#786386','#f0e8d4','#c8bbee']
};
export function normalizeTraits(input) {
  return Object.fromEntries(Object.entries(choices).map(([key,values])=>
    [key,values.includes(input?.[key])?input[key]:key==='skin'?'honey':values[0]]));
}

// Map only the skin and facial features of the original 720 x 2148 rig.
// Each mask reuses the same source image, preserving the painted shading.
function featureDefs(){
  const skin=swatches.skin.map((hex,i)=>{
    const id=choices.skin[i];
    if(id==='honey') return '';
    const channels=['R','G','B'].map((c,j)=>{
      const target=parseInt(hex.slice(1+j*2,3+j*2),16)/255;
      const base=[230,153,101][j]/255;
      const power=target>base ? .73 : 1.08;
      return '<feFunc'+c+' type="gamma" amplitude="'+(target/Math.pow(base,power))+'" exponent="'+power+'"/>';
    }).join('');
    return '<filter id="skin-'+id+'" color-interpolation-filters="sRGB"><feComponentTransfer>'+channels+'</feComponentTransfer></filter>';
  }).join('');
  const tints={jade:[153,1.2],ocean:[-107,1.45],violet:[-56,1.23],hazel:[40,1.16],onyx:[0,.08],
    coral:[12,1.1],wine:[-9,1.1],plum:[-36,.85]};
  const tint=Object.entries(tints).map(([key,[hue,saturation]])=>
    '<filter id="tint-'+key+'" color-interpolation-filters="sRGB"><feColorMatrix type="hueRotate" values="'+hue+'"/>'+
    '<feColorMatrix type="saturate" values="'+saturation+'"/>'+
    (key==='wine'||key==='onyx'?'<feComponentTransfer><feFuncR type="linear" slope=".74"/><feFuncG type="linear" slope=".74"/><feFuncB type="linear" slope=".74"/></feComponentTransfer>':'')+'</filter>'
  ).join('');
  return skin+tint+`
    <radialGradient id="cheek"><stop stop-color="#eb486d" stop-opacity=".65"/><stop offset="1" stop-color="#ef5776" stop-opacity="0"/></radialGradient>
    <clipPath id="complexion"><path d="M350 126 Q422 121 449 179 L460 244 Q485 232 493 243 Q510 270 474 307 L454 313 Q438 344 396 366 L396 404 Q395 435 414 443 L467 456 L722 456 V2150 H0 V456 H253 Q318 449 319 416 L320 367 Q270 339 264 297 L273 249 L291 233 Q304 194 321 164 L350 126Z"/></clipPath>
    <clipPath id="eyes"><path d="M266 244 Q302 228 327 266 Q305 296 269 274Z M386 265 Q402 219 455 240 Q441 296 398 275Z"/></clipPath>
    <clipPath id="irises"><ellipse cx="296" cy="263" rx="21" ry="19"/><ellipse cx="418" cy="256" rx="22" ry="22"/></clipPath>
    <clipPath id="lip"><path d="M339 335 Q355 318 378 334 Q358 365 339 335Z"/></clipPath>
    <clipPath id="underlayer"><path d="M250 456 L264 456 L270 537 Q348 601 447 538 L455 456 L467 456 L460 537 L488 616 L467 764 L537 1015 L363 1044 L180 1014 L253 764 L228 606 L256 536Z"/></clipPath>`;
}

// Back hair sits behind the original bob, following its palette and light direction.
function lengths(colors){
  const palette=colors.map(({id,tones=['1c1018','311b20','4b2e2e','64403c','98645a','c69181','dfb39b']})=>
    '<linearGradient id="locks-'+id+'" x2="1" y2=".16">'+
    [0,2,3,2,4,3,2,3,1,0].map((i,n)=>'<stop offset="'+(n/9)+'" stop-color="#'+tones[i]+'"/>').join('')+
    '</linearGradient>').join('');
  return palette+`
    <g id="buns-lock">
      <path d="M238 177 C167 196 88 150 116 67 C134 2 249 -8 278 59 C305 110 263 168 238 177Z"/>
      <path d="M125 142 Q97 61 201 16 Q121 55 125 142 M136 164 Q143 56 248 32 Q159 69 136 164 M167 177 Q139 124 251 54 Q164 137 167 177" fill="#fff" fill-opacity=".18" stroke-width="2"/>
      <path d="M130 169 Q77 124 111 73 M107 94 Q125 4 213 12 M173 173 Q123 118 219 52 M154 152 Q102 70 203 21 M130 162 Q155 78 263 41" fill="none" stroke-width="2"/>
    </g>
    <g id="waves-lock">
      <path d="M357 137 C140 21 206 282 129 428 C64 549 176 603 102 739 Q56 823 173 884 Q99 806 180 767 Q263 951 157 1000 Q319 970 275 798 Q384 771 355 582Z"/>
      <path d="M160 332 C64 603 206 641 82 781 Q148 724 131 631 T160 332 M230 236 C14 723 311 556 173 881 Q271 769 190 585 Q145 466 230 236 M211 560 C319 754 261 910 208 969 Q320 865 211 560" stroke-width="1" fill="#fff" fill-opacity=".14"/>
      <path d="M148 404 C55 603 195 611 85 767 M145 484 C108 720 290 744 152 919 M239 734 Q304 941 176 979" fill="none" stroke-width="3"/>
    </g>
    <g id="tails-lock">
      <path d="M251 110 C118 25 33 125 83 303 C116 427 4 416 68 563 Q-5 491 53 427 C-38 498 56 645 102 540 Q113 639 52 676 Q171 645 151 483 C223 373 141 268 217 209Z"/>
      <path d="M196 109 C16 47 173 278 83 400 Q110 354 89 256 C66 151 112 80 196 109 M151 133 Q92 161 134 330 Q182 587 57 593 Q176 566 147 362 Q112 182 151 133" stroke-width="2" fill="#fff" fill-opacity=".18"/>
      <path d="M151 95 Q-1 64 60 288 Q96 348 11 445 M37 524 Q114 689 152 444 M101 654 Q181 591 168 498" fill="none" stroke-width="2"/>
    </g>`;
}
export function traitDefs(colors){return featureDefs()+lengths(colors);}

function accents({detail,frames}){
  const details={
    natural:'',
    freckles:'<path d="M295 301h1m12 5h1m8 -11h1m9 7h1m6 -9h1m11 7h1m27 -3h1m14 -4h1m8 9h1m11 -9h1m5 8h1m9 -11h1" stroke="#732c25" stroke-opacity=".7" stroke-width="4" stroke-linecap="round"/>',
    blush:'<g fill="url(#cheek)"><ellipse cx="309" cy="303" rx="34" ry="20"/><ellipse cx="413" cy="297" rx="34" ry="20"/></g>',
    stars:'<path fill="#ffeda6" stroke="#ab6b3d" stroke-width="1.4" d="M309 288q0 12 11 13q-11 1-11 13q-1-12-11-13q10-1 11-13M421 286q1 9 9 10q-8 1-9 10q-1-9-9-10q8-1 9-10"/>',
    beauty:'<circle cx="410" cy="296" r="3.6" fill="#4e2023"/>'
  };
  return details[detail]+(frames==='none'?'':`
    <g transform="rotate(-3 357 264)" stroke="${frames==='ink'?'#311a2d':'#9e5f23'}" stroke-width="${frames==='ink'?7:4}" fill="#fcedff" fill-opacity=".10">
      <ellipse cx="296" cy="264" rx="51" ry="42"/><ellipse cx="418" cy="264" rx="51" ry="42"/>
      <path d="M246 254l-15 -7M346 258q11 -9 22 0M468 254l17 -7" fill="none"/>
      <path d="M262 246q8 -11 21 -13M384 246q8 -11 21 -13" stroke="#fff9df" stroke-width="4" stroke-linecap="round"/>
    </g>`);
}

export function layers(input,hair){
  const t=normalizeTraits(input);
  const painted=(clip,effect)=>'<g clip-path="url(#'+clip+')"><use href="#base"'+
    (effect?' filter="url(#'+effect+')"':'')+'/></g>';
  const behind=t.style==='bob'?'':`<g stroke="#301d25" stroke-width="4" fill="url(#locks-${hair.id})">
    <use href="#${t.style}-lock"/><use href="#${t.style}-lock" transform="translate(710 0) scale(-1 1)"/></g>`;
  const tint=t.skin!=='honey';
  const base='<use href="#base"/>'+(tint?painted('complexion','skin-'+t.skin)+painted('underlayer'):'');
  const face=(tint?painted('eyes'):'')+
    (t.eyes==='garnet'?'':painted('irises','tint-'+t.eyes))+
    (tint||t.lips!=='rose'?painted('lip',t.lips==='rose'?'':'tint-'+t.lips):'')+accents(t);
  return {behind,base,face};
}
