// Standalone interaction study. No APIs, account data, cookies or browser storage.
const $=id=>document.getElementById(id);
const arrow='<span class="arrow"><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class=""><path d="M6 18 18 6M7 6h11v11"/></svg></span>';
const items=[
 ['Hair','Candy star clips',71,7,59,8],
 ['Jewellery','Heart & star chains',25,20,51,21],
 ['Tee','Safety-pin cat tee',80,28,58,31],
 ['Layer','Striped mesh top',20,34,34,35],
 ['Belt','Double eyelet belt',82,40,62,42],
 ['Skirt','Tartan & lace layers',16,52,35,51],
 ['Bag','Plush star bag',91,58,82,63],
 ['Legwear','Striped leg warmers',70,77,55,80],
 ['Shoes','Red-laced platforms',12,88,22,91]
].map(([category,name,x,y,u,v],id)=>({
  category,name,x,y,u,v,id,
  label:['Star clips','Heart chains','Cat tee','Mesh top','Eyelet belt','Tartan skirt','Star bag','Leg warmers','Platforms'][id]
}));
let approved=items.map(i=>({...i})),linked=true,pins=true,draft=null,photo=0;
const escapeHtml=t=>t.replace(/[&<>"']/g,s=>'&#'+s.charCodeAt(0)+';');
const obj=(i,extra='')=>`<i class="obj ${extra}" aria-hidden="true" style="--place:${i%3*50}% ${Math.floor(i/3)*50}%"></i>`;
const num=n=>`<span class="num">${n+1}</span>`;

const book=$('wardrobe');
let opener=null, savedY=0, current=null, preview=false;
const publicName=item=>item.label===items[item.id].label ? item.name : item.label;
const countText=()=>approved.length+(approved.length===1?' piece':' pieces');
const coordTitle='<span class="coordName"><small>Coordinate name</small><strong>Lucky Star</strong></span>';
$('coordOnly').insertAdjacentHTML('beforeend',coordTitle);
const dialogAttrs='aria-haspopup="dialog" aria-controls="wardrobe"';

function draw(){
 const showCredits=approved.length>0||linked;
 $('credits').hidden=!showCredits;
 $('recover').hidden=showCredits;
 $('edit').hidden=!showCredits;
 $('list').hidden=!approved.length;
 $('list').innerHTML=approved.map((i,n)=>`<li><button class="piece" data-id="${i.id}" ${dialogAttrs}>${num(n)}<span class="label">${escapeHtml(i.label)}</span></button></li>`).join('');
 $('jump').innerHTML=linked?`<button id="fullcoord" ${dialogAttrs}>${coordTitle}</button>`:'';
 if(linked)$('fullcoord').onclick=e=>openBook(e.currentTarget);
 $('markers').innerHTML=`<svg viewBox="0 0 1000 1500" aria-hidden="true">${approved.map(i=>`<g stroke="#16121977" stroke-width="6"><path id="line${i.id}" d="M${10*i.x} ${15*i.y} L${10*i.u} ${15*i.v}"/><use href="#line${i.id}" stroke="white" stroke-width="3"/><circle cx="${10*i.u}" cy="${15*i.v}" r="8" fill="white" stroke-width="3"/></g>`).join('')}</svg>`+
 approved.map((i,n)=>`<button type="button" class="pin" data-id="${i.id}" style="left:${i.x}%;top:${i.y}%" aria-label="${n+1}. ${escapeHtml(i.label)}" ${dialogAttrs}>${num(n)}</button>`).join('');
 showPins();
 document.querySelectorAll('[data-id]').forEach(a=>{
  const related=document.querySelectorAll('[data-id="'+a.dataset.id+'"]');
  const highlight=active=>related.forEach(other=>other.classList.toggle('active',active));
  a.onclick=()=>openBook(a,approved.find(i=>i.id===Number(a.dataset.id)));
  a.onmouseenter=a.onfocus=()=>highlight(true);
  a.onmouseleave=a.onblur=()=>highlight(false);
 });
}
function showPins(){
 $('show').disabled=photo!==0||!approved.length;
 $('markers').hidden=!pins||$('show').disabled;
 $('show').title=pins?'Hide numbers':'Show numbers';
 $('show').setAttribute('aria-label',$('show').title);
 $('show').setAttribute('aria-pressed',String(pins));
}
$('show').onclick=()=>{pins=!pins;showPins()};

// One dialog for the outfit, individual pieces and offline Coordex previews.
// The underlying snap stays mounted. No route changes or history entries.
function openBook(trigger,item=null){
 opener=trigger;
 savedY=window.scrollY;
 $('coordOnly').hidden=!!approved.length;
 $('tiles').hidden=!approved.length;
 $('tiles').innerHTML=approved.map((i,n)=>`<li><button class="tile" data-piece="${i.id}">
  <span class="art">${obj(i.id)}${num(n)}</span><span>${escapeHtml(i.label)}</span>
 </button></li>`).join('');
 display(item);
 book.showModal();
}
function display(item=null, external=false){
 current=item;
 preview=external;
 const index=approved.indexOf(item);
 const number=String(index+1).padStart(2,'0');
 $('overview').hidden=external||!!item;
 $('pieceView').hidden=external||!item;
 $('destination').hidden=!external;
 $('destination').replaceChildren();
 $('spot').hidden=!item;
 $('lookTitle').textContent=external?'Coordex':'What I wore';
 $('bookNotes').textContent=external?'Offline preview':approved.length?'@mika · '+countText():'@mika';
 if(item){
  $('spot').style.left=item.u+'%';
  $('spot').style.top=item.v+'%';
  $('spot').textContent=index+1;
  $('product').innerHTML=obj(item.id);
  $('itemName').textContent=publicName(item);
  $('itemKind').textContent=number+' / '+String(approved.length).padStart(2,'0')+'  ·  '+item.category;
  $('earlier').hidden=$('later').hidden=approved.length<2;
 }
 if(external){
  // A separate action lets the reviewer try the linked destination
  // without sending data to Coordex or opening another page.
  const art=item?obj(item.id,'large'):`<div class="board">${items.map(i=>approved.some(s=>s.id===i.id)?`<button aria-label="${i.label}" data-go="${i.id}">${obj(i.id)}</button>`:obj(i.id)).join('')}</div>`;
  $('destination').innerHTML=`${art}<small>${item?'Public item · '+item.category:'Coordinate name'}</small>
    <h3>${item?escapeHtml(publicName(item)):'Lucky Star'}</h3>
    ${item&&linked?'<button class="textAct" data-go="coord">Worn in · Lucky Star</button>':''}`;
  $('bookFoot').innerHTML=`<button id="return" class="textAct">Back to outfit</button><button id="withdraw">${item?'Make item private':'Unpublish coord'}</button>`;
 }else{
  const name=linked&&approved.length?(item?`<button id="wornIn" title="See the full coordinate">${coordTitle}</button>`:coordTitle):'';
  const action=item?'View item in Coordex':'View in Coordex';
  $('bookFoot').innerHTML=name+(linked||item?`<button id="openItem" class="primary">${action}${arrow}</button>`:'');
 }
 $('bookFoot').hidden=!$('bookFoot').childElementCount;
 $('bookPages').scrollTop=0;
}
$('sectionTitle').onclick=e=>openBook(e.currentTarget);
$('closeBook').onclick=()=>book.close();
function step(n){
 if(!current||approved.length<2)return;
 const inFooter=$('bookFoot').contains(document.activeElement)?document.activeElement.id:null;
 display(approved[(approved.indexOf(current)+n+approved.length)%approved.length]);
 if(inFooter)$(inFooter)?.focus({preventScroll:true});
}
$('earlier').onclick=()=>step(-1);
$('later').onclick=()=>step(1);
book.onkeydown=e=>{
 if(!current||preview||!['ArrowRight','ArrowLeft'].includes(e.key))return;
 e.preventDefault();
 step(e.key==='ArrowRight'?1:-1);
};
function focusInside(el){
 el.focus({preventScroll:true});
 el.scrollIntoView({block:'nearest'});
}
$('allPieces').onclick=()=>{
 const id=current.id;
 display();
 focusInside(document.querySelector('[data-piece="'+id+'"]'));
};
$('tiles').onclick=e=>{
 const tile=e.target.closest('[data-piece]');
 if(!tile)return;
 display(approved.find(i=>i.id===Number(tile.dataset.piece)));
 focusInside($('allPieces'));
};
$('bookFoot').onclick=e=>{
 const b=e.target.closest('button');
 if(!b)return;
 if(b.id==='withdraw'){
  coordUnavailable=true;linked=false;
  if(current){
   approved=approved.filter(i=>i.id!==current.id);
   items[current.id].private=true;
  }
  draw();
  opener=$('credits').hidden?$('expand'):$('sectionTitle');
  book.close();
 }else if(b.id==='openItem'){
  display(current,true);focusInside($('return'));
 }else if(b.id==='return'){
  display(current);focusInside($('openItem'));
 }else if(b.id==='wornIn'){
  display();focusInside($('closeBook'));
 }
};
$('destination').onclick=e=>{
 const target=e.target.closest('[data-go]');
 if(!target)return;
 display(target.dataset.go==='coord'?null:approved.find(i=>i.id===Number(target.dataset.go)),true);
 focusInside($('return'));
};
book.onclick=e=>{
 if(e.target!==book)return;
 const rect=book.getBoundingClientRect();
 if(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom)book.close();
};
book.onclose=()=>{
 if(book.open)return;
 current=null;preview=false;
 opener?.focus({preventScroll:true});
 window.scrollTo(0,savedY);
 opener=null;
};
$('edit').onclick=()=>{
 $('choices').innerHTML=items.filter(i=>!i.private).map(i=>{
  const credit=approved.find(a=>a.id===i.id);
  return `<div class="choose" data-choice="${i.id}"><input type="checkbox" aria-label="Include ${i.label}" ${credit?'checked':''}>${obj(i.id)}<input type="text" aria-label="Public label for ${i.category}" maxlength="56" value="${escapeHtml(credit?.label||i.label)}"></div>`;
 }).join('');
 $('linkCoord').checked=linked;
 $('linkCoord').disabled=items.some(i=>i.private)||coordUnavailable;
 editMode(true);$('editor').showModal();
};
let coordUnavailable=false;

function editMode(edit){
 $('picker').hidden=!edit;$('review').hidden=edit;$('back').hidden=edit;
 $('approve').textContent=edit?'Review credits →':'Apply to demo';
 $('editor').scrollTop=0;
}
$('cancel').onclick=()=>$('editor').close();
$('back').onclick=()=>editMode(true);
$('draft').onsubmit=e=>{
 e.preventDefault();
 if(!$('review').hidden){
   approved=draft;linked=$('linkCoord').checked;draw();$('editor').close();if($('credits').hidden)$('recover').focus();return;
 }
 draft=[];
 for(const row of $('choices').children){
  const [check,text]=row.querySelectorAll('input');
  if(!check.checked)continue;
  if(!text.value.trim()){
    check.onchange=()=>text.setCustomValidity('');text.setCustomValidity('Enter a public name or remove this credit.');text.reportValidity();text.oninput=()=>text.setCustomValidity('');return;
  }
  draft.push({...items[Number(row.dataset.choice)],label:text.value.trim()});
 }
 $('review').innerHTML=`<h2>Reader preview</h2><p>${draft.length} item links. ${$('linkCoord').checked?'Lucky Star links to all nine pieces in the published coord, even if you left some off this list.':'No full coord link.'}</p>${draft.map((i,n)=>`<div class="choose">${num(n)}${obj(i.id)}<span style="overflow-wrap:anywhere">${escapeHtml(i.label)}</span></div>`).join('')}<p>Applying this preview changes only your local sample.</p>`;
 editMode(false);$('back').focus({preventScroll:true});
};
$('reset').onclick=()=>{location.hash='';location.reload()};

// Local interactions for the existing post shell.
const star='<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class=""><path d="M12 2q1 9 10 10-9 1-10 10Q11 13 2 12q9-1 10-10Z"/></svg>', check='<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class=""><path d="m4 12 5 5L20 6"/></svg>';
const captions=[$('expand').querySelector('img').alt,'Mika’s star clips and silver chains','The yellow plush star handbag and tartan skirt'];
const thumbnails=[...document.querySelectorAll('[data-photo]')];
function selectPhoto(index) {
 photo=(index+3)%3;
 thumbnails.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===photo)));
 $('photoCount').textContent=$('zoom').querySelector('.steps span').textContent=(photo+1)+' / 3';
 $('expand').setAttribute('aria-label','View Punk photo '+(photo+1)+' of 3 full screen');
 document.querySelectorAll('#expand img,.stage img').forEach(img=>{
   img.className='snap photo'+photo;
   img.alt=captions[photo];
 });
 showPins();
}
thumbnails.forEach((btn,i)=>btn.onclick=()=>selectPhoto(i));
$('expand').onclick=e=>{

 $('zoom').showModal();
};
$('next').onclick=()=>selectPhoto(photo+1);
$('prev').onclick=()=>selectPhoto(photo-1);
$('zoom').onkeydown=e=>{
 if(e.key==='ArrowRight')selectPhoto(photo+1);
 if(e.key==='ArrowLeft')selectPhoto(photo-1);
};
let start=null;
$('zoom').ontouchstart=e=>start=e.touches.length===1?e.touches[0]:null;
$('zoom').ontouchend=e=>{
 if(!start)return;
 const dx=e.changedTouches[0].clientX-start.clientX, dy=e.changedTouches[0].clientY-start.clientY;
 if(Math.abs(dx)>Math.max(45,Math.abs(dy)*1.5))selectPhoto(photo+(dx>0?-1:1));
 start=null;
};
document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>b.closest('dialog').close());
const goToPhoto=()=>{window.scrollTo(0,0);$('expand').focus({preventScroll:true})};
$('recover').onclick=()=>$('edit').click();
const styles=[{name:'Punk',count:12,voted:true},{name:'Decora',count:4,voted:false}];
function drawVotes(){
 $('votes').innerHTML=styles.map(({name,count,voted},i)=>{
   const size=count>50?'Large':count>10?'Medium':'Small';
   return `<button class="chipContainer size${size} ${i?'':'declared'} ${voted?'voted':''}" data-vote="${i}" aria-label="${i?'Suggested':'Declared'} style ${name}, ${count} ${count===1?'vote':'votes'}" aria-pressed="${voted}"><span class="styleBubble">${i?'':star}${name}</span><span class="voteBubble">${voted?check:''}${count}</span></button>`;
 }).join('')+(styles.length<3?'<button class="suggestButton" data-panel="suggest" aria-label="Suggest a style">+</button>':'');
}
$('votes').onclick=e=>{
 const b=e.target.closest('[data-vote]');
 if(!b)return;
 const id=Number(b.dataset.vote),v=styles[id];
 v.voted=!v.voted;v.count+=v.voted?1:-1;
 if(id>0&&!v.count)styles.splice(id,1);
 drawVotes();$('votes').children[id].focus({preventScroll:true});
};
let featured=false;
const samplePost=()=> $('layout').hidden?'<p>Post removed from preview.</p>':`<button class="previewPost" data-act="open"><img src="assets/snap.png" alt="Mika's Punk outfit"><span><b>Punk</b><small>@mika · Japan</small><span class="textAct">View look →</span></span></button>`;
const act=(id,label)=>`<button class="primary" data-act="${id}">${label}</button>`;
const titles={home:'Home',profile:'@mika',style:'Punk',create:'Share a look',circles:'Circles',spotlight:'Add to Circle Spotlight',suggest:'Suggest a style',delete:'Delete post?'};
function openPanel(id){
 $('panelName').textContent=titles[id];
 $('paneltitle').firstElementChild.toggleAttribute('hidden',id!=='circles' && id!=='spotlight');
 const sample=samplePost();
 const panels={
   home:'<p>Latest looks · Offline preview</p>'+sample,
   profile:'<p>Archive · December 2026</p>'+sample,
   style:'<p>Latest Punk looks · Offline preview</p>'+sample,
   create:'<p>Try the What I wore step with Mika’s sample outfit. Changes stay in this preview.</p>'+($('layout').hidden?act('restore','Restore sample'):act('edit','Choose pieces')),
   delete:'<p>This removes the sample post from the preview only. You can undo it.</p>'+act('remove','Remove from preview'),
   spotlight:'<p>Tokyo street style · Sample circle</p>'+act('feature',featured?'Remove from Spotlight':'Add to Spotlight'),
   circles:'<p>Tokyo street style · Sample circle</p>'+(featured?sample:'<p>No looks in Spotlight yet.</p>'+($('layout').hidden?'':act('feature','Add this look to Spotlight'))),
   suggest:['Goth','Visual Kei','Grunge','Streetwear','Kawaii','Vintage'].filter(s=>!styles.some(v=>v.name===s)).map(s=>`<button class="pick" data-act="vote">${s}<span>+</span></button>`).join('')
 };
 $('panelbody').innerHTML=panels[id];
 $('panel').showModal();
}
document.addEventListener('click',e=>{
 const trigger=e.target.closest('[data-panel]');
 if(trigger){e.preventDefault();openPanel(trigger.dataset.panel)}
});
function removed(value){
 $('layout').hidden=value;$('deleted').hidden=!value;
 $('recover').hidden=value||!$('credits').hidden;
 if(value)featured=false;
 window.scrollTo(0,0);
}
$('undo').onclick=()=>removed(false);
$('panelbody').onclick=e=>{
 const b=e.target.closest('[data-act]');
 if(!b)return;
 $('panel').close();
 switch(b.dataset.act){
  case 'vote':
   if(styles.length<3)styles.push({name:b.firstChild.textContent,count:1,voted:true});
   drawVotes();$('votes').lastElementChild.focus({preventScroll:true});break;
  case 'open':goToPhoto();break;
  case 'edit':$('edit').click();break;
  case 'remove':removed(true);break;
  case 'restore':removed(false);break;
  case 'feature':featured=!featured;openPanel('circles');break;
 }
};
draw();selectPhoto(0);drawVotes();
