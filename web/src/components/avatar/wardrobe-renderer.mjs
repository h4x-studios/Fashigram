import { fits, hairColors } from './portrait-parts.mjs';
import { layers, traitDefs } from './traits.mjs';
const ns = 'http://www.w3.org/2000/svg';
const baseArt = '/avatar-art/' + 'images/base.webp';
const assets = {"cherry":{"uri":"images/cherry.webp","size":[895,1031]},"gothic":{"uri":"images/gothic.webp","size":[875,1067]},"plaid":{"uri":"images/plaid.webp","size":[465,1324]},"mary":{"uri":"images/mary.webp","size":[372,209]},"boots":{"uri":"images/boots.webp","size":[389,509]},"rose":{"uri":"images/rose.webp","size":[551,492]},"ribbon":{"uri":"images/ribbon.webp","size":[560,482]},"bag":{"uri":"images/bag.webp","size":[542,582]},"ivory":{"uri":"images/ivory.webp","size":[638,645]},"noir":{"uri":"images/noir.webp","size":[640,635]},"cuff":{"uri":"images/cuff.webp","size":[573,458]},"bag-handle":{"uri":"images/bag-handle.webp","size":[542,582]},"bag-front":{"uri":"images/bag-front.webp","size":[542,582]}};
assets.collar={uri:'images/collar.webp',size:[264,160]};
const hairToneArt = '/avatar-art/' + 'images/hair-tones.webp';
function hairDefinitions(){
 const gradients = hairColors.filter(color=>color.tones).map(color=>{
   const channels = ['R','G','B'].map((channel,index)=>{
     const values = color.tones.map(hex=>(parseInt(hex.slice(index*2,index*2+2),16)/255).toFixed(4)).join(' ');
     return '<feFunc'+channel+' type="table" tableValues="'+values+'"/>';
   }).join('');
   return '<filter id="tone-'+color.id+'" color-interpolation-filters="sRGB"><feComponentTransfer>'+channels+'</feComponentTransfer></filter>';
 }).join('');
 return gradients+'<image id="hair-tones" href="'+hairToneArt+'" x="130" y="0" width="440" height="411"/>';
}
for (const sprite of Object.values(assets)) sprite.uri = '/avatar-art/' + sprite.uri;
const styles = [
 ['ivory','Ivory pintuck blouse','Top','Starter wardrobe'],
 ['noir','Ink poet blouse','Top','Starter wardrobe'],
 ['cherry','Cherry sprig JSK','Jumper skirt','Starter wardrobe'],
 ['gothic','Midnight rose JSK','Jumper skirt','Starter wardrobe'],
 ['plaid','Oxblood tartan trousers','Bottom','Starter wardrobe'],
 ['mary','Ruby Mary Janes','Shoes','Starter wardrobe'],
 ['boots','Platform boots','Shoes','Starter wardrobe'],
 ['ribbon','Cherry hair ribbon','Hair accessory','Starter wardrobe'],
 ['rose','Ivory rosette','Hair accessory','Starter wardrobe'],
 ['cuffs','Lace wrist cuffs','Cuffs','Coordex milestone'],
 ['collar','Detachable rose collar','Collar','Coordex milestone'],
 ['bag','Chocolate-box bag','Bag','Collection item']
].map(([id,name,slot,source])=>({id,name,slot,source}));
const catalog=Object.fromEntries(styles.map(item=>[item.id,item]));
const initial=['ivory','cherry','mary','ribbon'];
const paintOrder=['Top','Bottom','Jumper skirt','Shoes','Cuffs','Bag','Hair accessory'];
const svgPart=id=>'<use href="#'+id+'"/>';
const rigBounds='-170 -37 1060 2240',faceCrop='55 -85 600 600';

function fittedImage(asset, frame, transform=''){
 const [x,y,w,h]=frame;
 return '<g transform="'+transform+'"><use href="#art-'+asset+'" transform="translate('+x+' '+y+') scale('+w+' '+h+')"/></g>';
}
function fittedItem(id){
 if(id==='cuffs')return fittedImage('cuff',[46,979,108,81],'rotate(14 100 1019)')+fittedImage('cuff',[-674,979,108,81],'scale(-1 1) rotate(14 -620 1019)');
 return fittedImage(id,fits[id]);
}
function icon(id){
 const asset=id==='cuffs'?'cuff':id;
 return '<svg aria-hidden="true" viewBox="0 0 '+assets[asset].size.join(' ')+'">'+fittedImage(asset,[0,0,...assets[asset].size])+'</svg>';
}
function doll(ids,portrait=false,hairId='espresso',traits={}){
 const color=hairColors.find(entry=>entry.id===hairId);
 const {behind,base,face}=layers(traits,color||hairColors[0]);
 const hair=color && color.tones ? '<g filter="url(#tone-'+color.id+')">'+svgPart('hair-tones')+'</g>' : '';
 const top=ids.find(id=>catalog[id].slot==='Top');
 const body=ids.filter(id=>['Top','Bottom','Jumper skirt','Shoes'].includes(catalog[id].slot)).sort((a,b)=>paintOrder.indexOf(catalog[a].slot)-paintOrder.indexOf(catalog[b].slot));
 const arms='<g clip-path="url(#hand-plane)">'+base+'</g>';
 const sleeves=top?'<g clip-path="url(#sleeve-plane)">'+svgPart('item-'+top)+'</g>':'';
 const hasBag=ids.includes('bag');
 const foreground=ids.filter(id=>['Cuffs','Collar','Hair accessory'].includes(catalog[id].slot)).map(id=>svgPart('item-'+id)).join('');
 return '<svg aria-hidden="true" viewBox="'+(portrait?(traits?.style==='tails'?'-20 -136 750 750':faceCrop):rigBounds)+'" preserveAspectRatio="xMidYMid meet">'+behind+base+hair+face+body.map(id=>svgPart('item-'+id)).join('')+(hasBag?svgPart('bag-handle'):'')+arms+sleeves+foreground+(hasBag?svgPart('bag-front'):'')+'</svg>';
}
function makeDefs(){
 const images=Object.entries(assets).map(([id,art])=>'<image id="art-'+id+'" href="'+art.uri+'" width="1" height="1" preserveAspectRatio="none"/>').join('');
 const clip='<clipPath id="hand-plane"><path d="M116 694L225 702L195 850L145 1003L140 1242L44 1242L47 1020Z M495 702L604 695L676 1020L676 1242L580 1242L572 997L526 849Z"/></clipPath>';
 const sleeveClip='<clipPath id="sleeve-plane"><path d="M-80 640L230 640L212 770L191 865L159 983L155 1170L-80 1170Z M490 640L790 640L790 1170L566 1170L560 983L529 865L508 770Z"/></clipPath>';
 const bagParts='<g id="bag-handle">'+fittedImage('bag-handle',fits.bag)+'</g><g id="bag-front">'+fittedImage('bag-front',fits.bag)+'</g>';
 return '<svg xmlns="'+ns+'" width="0" height="0" class="definitions" aria-hidden="true"><defs>'+hairDefinitions()+traitDefs(hairColors)+images+clip+sleeveClip+bagParts+'<image id="base" href="'+baseArt+'" x="0" y="0" width="720" height="2148" preserveAspectRatio="none"/>'+styles.map(item=>'<g id="item-'+item.id+'">'+fittedItem(item.id)+'</g>').join('')+'</defs></svg>';
}

export {makeDefs,doll,icon,styles,initial,fits,hairColors};
