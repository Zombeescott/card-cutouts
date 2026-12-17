import {textureFor,defaultCrops,clampCrop,facesFor,identifierKey} from './core.js';
const $=id=>document.getElementById(id),cropNames={name:'Name & mana cost',type:'Type line',rules:'Rules & flavor text',stats:'Power / toughness or loyalty'};
const create=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e;};
const picked=new Map(),cropOverrides=new Map(),printingsCache=new Map();
let entries=[],onChange=()=>{},request=0,currentEntry,currentCard,currentFace=0,draft={},available=[],nextPage=null;
try{const saved=JSON.parse(localStorage.getItem('card-cutouts-printings-v1'));for(const [key,value] of saved?.picked||[])picked.set(key,value);for(const [key,value] of saved?.crops||[])cropOverrides.set(key,value);}catch{}
function persist(){try{localStorage.setItem('card-cutouts-printings-v1',JSON.stringify({picked:[...picked],crops:[...cropOverrides]}));}catch{}}
export function selectedCard(entry,card){return picked.get(identifierKey(entry.identifier))||card;}
function faceKey(card,i){return `${card.id||card.name}:${i}`;}
function scanURL(card,face){const image=face.image_uris||card.image_uris;return image?.png||image?.large||image?.normal;}
function croppedImage(url,crop,cls,alt=''){
 const box=create('span',cls),img=create('img');img.src=url;img.alt=alt;img.style.width=`${10000/crop.w}%`;img.style.height=`${10000/crop.h}%`;img.style.left=`${-crop.x/crop.w*100}%`;img.style.top=`${-crop.y/crop.h*100}%`;box.append(img);return box;
}
export function addTextures(group,face){
 const color=textureFor(face);group.classList.add('textured-group');
 for(const piece of group.querySelectorAll('.piece')){
  let role='boxes',crop={x:0,y:0,w:100,h:10.6};
  if(piece.classList.contains('rules-piece')){role='frames';crop={x:3,y:68,w:94,h:30};}
  if(piece.classList.contains('stats-piece')){role='pt_boxes';crop={x:0,y:0,w:100,h:100};}
  const assetColor=role==='frames'&&color==='Land'?'Artifact':color;
  piece.prepend(croppedImage(`./textures/${role}/${assetColor}.webp`,crop,'texture-surface'));
 }
}
export function addOriginalPieces(group,face,card,faceIndex,scale){
 const pieces=group.querySelector('.pieces');pieces.replaceChildren();group.classList.add('original-group');
 const unusual=!['normal','transform','modal_dfc','token','double_faced_token'].includes(card.layout)||!['2003','2015'].includes(card.frame)||card.full_art||card.border_color==='borderless'||(card.frame_effects||[]).some(f=>['showcase','extendedart','inverted','shatteredglass','textless'].includes(f));if(unusual&&!cropOverrides.has(faceKey(card,faceIndex)))group.dataset.reviewCrops='true';
 const url=scanURL(card,face),crops=cropOverrides.get(faceKey(card,faceIndex))||defaultCrops(face,card);
 if(!url){group.dataset.imageMissing='true';pieces.textContent='No image for this printing. Choose another printing.';return;}
 for(const [name,crop] of Object.entries(crops)){
  if(!crop.enabled)continue;const c=clampCrop(crop),piece=create('div','piece scan-piece');piece.style.width=`${63*c.w/100*scale}mm`;piece.style.height=`${88*c.h/100*scale}mm`;piece.dataset.piece=name;piece.setAttribute('aria-label',`${face.name}: ${cropNames[name]}`);piece.append(croppedImage(url,c,'scan-surface',`${face.name} — ${cropNames[name]}`));pieces.append(piece);
 }
 if(!pieces.childElementCount){group.dataset.imageMissing='true';pieces.textContent='Enable at least one piece in the crop editor.';}
}
export function addPrintingButton(group,entry,card,faceIndex){
 const label=group.querySelector('.group-label'),button=create('button','printing-edit screen-only');button.type='button';button.textContent='Printing / crop';button.title=`Choose printing and crop areas for ${card.name}`;button.setAttribute('aria-label',button.title);button.addEventListener('click',()=>openPicker(identifierKey(entry.identifier),faceIndex));label.append(button);label.title=`${card.set?.toUpperCase()||''} ${card.collector_number||''} · ${card.name}`;
}
export function setPickerEntries(value,callback){entries=value;onChange=callback;$('choose-printings').disabled=!entries.length;}
function option(value,label){const n=document.createElement('option');n.value=value;n.textContent=label;return n;}
function compact(card){const keys=['id','name','set','set_name','collector_number','released_at','frame','frame_effects','full_art','border_color','image_uris','colors','layout','type_line','oracle_text','flavor_text','mana_cost','power','toughness','loyalty','defense','card_faces','prints_search_uri'];return Object.fromEntries(keys.filter(k=>card[k]!==undefined).map(k=>[k,card[k]]));}
async function loadPrintings(url,append=false){
 const token=++request;$('picker-status').textContent='Loading printings…';$('more-printings').disabled=true;
 try{const response=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)});if(!response.ok)throw new Error('Could not load printings. Please try again.');const data=await response.json();if(token!==request)return;
 const seen=new Map((append?available:[currentCard]).map(c=>[c.id,c]));for(const c of data.data)if(c.lang==='en')seen.set(c.id,compact(c));available=[...seen.values()];nextPage=data.has_more?data.next_page:null;printingsCache.set(identifierKey(currentEntry.entry.identifier),{cards:available,nextPage});fillPrintings();$('picker-status').textContent=`${available.length} English printings. Choose a printing, then check its highlighted crop areas.`;
 }catch(e){if(token===request)$('picker-status').textContent=e.message;}finally{if(token===request)$('more-printings').disabled=false;}
}
function fillPrintings(){$('picker-printing').replaceChildren(...available.map(c=>option(c.id,`${c.set_name||c.set?.toUpperCase()} · #${c.collector_number}${c.frame_effects?.length?' · '+c.frame_effects.join(', '):''}`)));$('picker-printing').value=currentCard.id;$('more-printings').hidden=!nextPage;}
function resetDraft(){draft={};for(const [i,face] of facesFor(currentCard).entries())draft[i]=structuredClone(cropOverrides.get(faceKey(currentCard,i))||defaultCrops(face,currentCard));currentFace=Math.min(currentFace,facesFor(currentCard).length-1);fillFaces();}
function fillFaces(){const faces=facesFor(currentCard);$('picker-face').replaceChildren(...faces.map((f,i)=>option(i,f.name)));$('picker-face').value=String(currentFace);updateFace();}
function updateFace(){const face=facesFor(currentCard)[currentFace];$('crop-image').src=scanURL(currentCard,face)||'';$('crop-image').alt=`${face.name}, ${currentCard.set?.toUpperCase()} #${currentCard.collector_number}`;$('crop-piece').replaceChildren(...Object.entries(cropNames).map(([key,name])=>option(key,name)));updateFields();}
function updateFields(){const crop=draft[currentFace][$('crop-piece').value];for(const key of ['x','y','w','h'])$('crop-'+key).value=String(Math.round(crop[key]*10)/10);$('crop-enabled').checked=crop.enabled;drawOverlay();}
function drawOverlay(){const crop=draft[currentFace][$('crop-piece').value],overlay=$('crop-overlay');overlay.style.left=crop.x+'%';overlay.style.top=crop.y+'%';overlay.style.width=crop.w+'%';overlay.style.height=crop.h+'%';overlay.hidden=!crop.enabled;}
function editCrop(){const key=$('crop-piece').value;draft[currentFace][key]=clampCrop({...draft[currentFace][key],...Object.fromEntries(['x','y','w','h'].map(k=>[k,Number($('crop-'+k).value)])),enabled:$('crop-enabled').checked});drawOverlay();}
function chooseCard(key){
 request++;currentEntry=entries.find(e=>identifierKey(e.entry.identifier)===key)||entries[0];if(!currentEntry)return;currentCard=selectedCard(currentEntry.entry,currentEntry.card);currentFace=0;resetDraft();const saved=printingsCache.get(identifierKey(currentEntry.entry.identifier));available=saved?.cards||[currentCard];nextPage=saved?.nextPage||null;fillPrintings();
 if(saved)$('picker-status').textContent=`${available.length} English printings loaded.`;else{const firstName=currentCard.name.split(' // ')[0];loadPrintings(`https://api.scryfall.com/cards/search?q=${encodeURIComponent('!"'+firstName.replace(/"/g,'')+'" lang:en')}&unique=prints&order=released&dir=desc`);}
}
function openPicker(key,faceIndex=0){if(!entries.length)return;$('picker-card').replaceChildren(...entries.map(e=>option(identifierKey(e.entry.identifier),e.card.name)));$('picker-card').value=key||identifierKey(entries[0].entry.identifier);chooseCard($('picker-card').value);currentFace=Math.min(faceIndex,facesFor(currentCard).length-1);fillFaces();$('printing-dialog').showModal();}
$('choose-printings').addEventListener('click',()=>openPicker());$('close-printings').addEventListener('click',()=>{$('printing-dialog').close();request++;});$('printing-dialog').addEventListener('cancel',()=>request++);
$('picker-card').addEventListener('change',()=>chooseCard($('picker-card').value));$('picker-printing').addEventListener('change',()=>{currentCard=available.find(c=>c.id===$('picker-printing').value);resetDraft();});$('picker-face').addEventListener('change',()=>{currentFace=Number($('picker-face').value);updateFace();});$('crop-piece').addEventListener('change',updateFields);for(const id of ['crop-x','crop-y','crop-w','crop-h','crop-enabled'])$(id).addEventListener('input',editCrop);
$('more-printings').addEventListener('click',()=>{if(nextPage)loadPrintings(nextPage,true);});$('reset-crops').addEventListener('click',()=>{draft[currentFace]=defaultCrops(facesFor(currentCard)[currentFace],currentCard);updateFields();});
$('apply-printing').addEventListener('click',()=>{picked.set(identifierKey(currentEntry.entry.identifier),compact(currentCard));for(const [i,crops] of Object.entries(draft))cropOverrides.set(faceKey(currentCard,i),structuredClone(crops));persist();$('printing-dialog').close();request++;onChange();});
