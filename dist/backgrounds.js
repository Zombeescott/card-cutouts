import {textureFor,defaultCrops,cropsAtMargin,clampCrop,pieceMargins,printingTarget,chooseDatedPrinting,facesFor,identifierKey} from './core.js';
import {requestPacer,mapConcurrent} from './printing-lookup.js';
import {classicTexture} from './classic-textures.js';
const $=id=>document.getElementById(id),cropNames={name:'Name & mana cost',type:'Type line',rules:'Rules & flavor text',stats:'Power / toughness or loyalty'};
const create=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e;};
const picked=new Map(),cropOverrides=new Map(),printingsCache=new Map(),reviewed=new Set();
let entries=[],onChange=()=>{},request=0,currentEntry,currentCard,currentFace=0,draft={},available=[],nextPage=null,appearance='original',deckAppearance='original',appearanceFor=()=>deckAppearance,margin={top:1,right:1,bottom:1,left:1},bulkRequest=0,bulkController=null,reviewedFaces=new Set(),canEdit=false;
try{const saved=JSON.parse(localStorage.getItem('card-cutouts-printings-v1'));for(const [key,value] of saved?.picked||[])picked.set(key,value);for(const [key,value] of saved?.crops||[])cropOverrides.set(key,value);for(const key of saved?.reviewed||[])reviewed.add(key);if(['newest','oldest','closest'].includes(saved?.policy))$('printing-policy').value=saved.policy;if(typeof saved?.target==='string')$('printing-date').value=saved.target;}catch{}
function persist(){try{localStorage.setItem('card-cutouts-printings-v1',JSON.stringify({picked:[...picked],crops:[...cropOverrides],reviewed:[...reviewed],policy:$('printing-policy').value,target:$('printing-date').value}));}catch{}}
export function selectedCard(entry,card){return picked.get(identifierKey(entry.identifier))||card;}
function faceKey(card,i){return `${card.id||card.name}:${i}`;}
function scanURL(card,face){const image=face.image_uris||card.image_uris;return image?.png||image?.large||image?.normal;}
function croppedImage(url,crop,cls,alt=''){
 const box=create('span',cls),img=create('img');img.src=url;img.alt=alt;img.style.width=`${10000/crop.w}%`;img.style.height=`${10000/crop.h}%`;img.style.left=`${-crop.x/crop.w*100}%`;img.style.top=`${-crop.y/crop.h*100}%`;box.append(img);return box;
}
export function addTextures(group,face,style='modern',pieceStyles={}){
 const color=textureFor(face);group.classList.add('textured-group');
 for(const piece of group.querySelectorAll('.piece')){
  const kind=piece.classList.contains('name-piece')||piece.classList.contains('mana-piece')?'name':piece.classList.contains('type-piece')?'type':piece.classList.contains('rules-piece')?'rules':'stats';
  const pieceStyle=pieceStyles[kind]?.panelStyle||style;if(pieceStyle==='classic')piece.classList.add('classic-texture-piece');
  let role='boxes',crop={x:0,y:0,w:100,h:10.6};
  if(piece.classList.contains('rules-piece')){role='frames';crop={x:3,y:68,w:94,h:30};}
  if(piece.classList.contains('stats-piece')){role='pt_boxes';crop={x:0,y:0,w:100,h:100};}
  const assetColor=role==='frames'&&color==='Land'?'Artifact':color;
  const source=pieceStyle==='classic'?classicTexture(color,role==='frames'?'rules':role==='pt_boxes'?'stats':'band'):`./textures/${role}/${assetColor}.webp`;
  piece.prepend(croppedImage(source,pieceStyle==='classic'?{x:0,y:0,w:100,h:100}:crop,'texture-surface'));
 }
}
export function addOriginalPieces(group,face,card,faceIndex,scale){
 const pieces=group.querySelector('.pieces');pieces.replaceChildren();group.classList.add('original-group');
 const key=faceKey(card,faceIndex),saved=cropOverrides.get(key);
 const marginChanged=!!saved&&Object.entries(saved.crops||saved).some(([piece,crop])=>{if(!crop.enabled)return false;const previous=pieceMargins(saved.crops?saved.margin:1,piece),current=pieceMargins(margin,piece);return Object.keys(current).some(side=>current[side]!==previous[side]);});
 const unusual=!['normal','transform','modal_dfc','token','double_faced_token'].includes(card.layout)||!['2003','2015'].includes(card.frame)||card.full_art||card.border_color==='borderless'||(card.frame_effects||[]).some(f=>['showcase','extendedart','inverted','shatteredglass','textless'].includes(f));if(marginChanged||(unusual&&!reviewed.has(key)&&!(facesFor(card).length===1&&saved)))group.dataset.reviewCrops='true';
 const url=scanURL(card,face),crops=effectiveCrops(card,face,faceIndex);
 if(!url){group.dataset.imageMissing='true';pieces.textContent='No image for this printing. Choose another printing.';return;}
 for(const [name,crop] of Object.entries(crops)){
  if(!crop.enabled)continue;const c=clampCrop(crop),piece=create('div','piece scan-piece');piece.style.width=`${63*c.w/100*scale}mm`;piece.style.height=`${88*c.h/100*scale}mm`;piece.dataset.piece=name;piece.setAttribute('aria-label',`${face.name}: ${cropNames[name]}`);piece.append(croppedImage(url,c,'scan-surface',`${face.name} — ${cropNames[name]}`));pieces.append(piece);
 }
 if(!pieces.childElementCount){group.dataset.imageMissing='true';pieces.textContent='Enable at least one piece in the crop editor.';}
}
export function addPrintingButton(group,entry,card,faceIndex,mode){
 const label=group.querySelector('.group-label'),button=create('button','printing-edit screen-only');button.type='button';button.textContent=mode==='original'?'Printing / crop':'Printing';button.title=`Choose printing${mode==='original'?' and crop areas':''} for ${card.name}`;button.setAttribute('aria-label',`${button.textContent} for ${card.name}`);button.addEventListener('click',()=>openPicker(identifierKey(entry.identifier),faceIndex));label.append(button);label.title=`${card.set?.toUpperCase()||''} ${card.collector_number||''} · ${card.name}`;
}
export function setPickerEntries(value,callback,mode,trimMargins,editable=true,modeForEntry=()=>mode){entries=value;onChange=callback;deckAppearance=mode;appearanceFor=modeForEntry;margin=trimMargins;canEdit=editable&&!!entries.length;$('choose-printings').disabled=!!bulkController||!canEdit;$('apply-all-printings').disabled=!!bulkController||!canEdit;}
function effectiveCrops(card,face,i){return cropsAtMargin(cropOverrides.get(faceKey(card,i)),face,card,margin);}
export function originalGroupWidth(include=()=>true){let width=62;for(const {entry,card:base} of entries){if(!include(entry))continue;const card=selectedCard(entry,base);for(const [i,face] of facesFor(card).entries())for(const crop of Object.values(effectiveCrops(card,face,i)))if(crop.enabled)width=Math.max(width,63*crop.w/100+2);}return width;}
function option(value,label){const n=document.createElement('option');n.value=value;n.textContent=label;return n;}
function compact(card){const keys=['id','name','set','set_name','collector_number','released_at','frame','frame_effects','full_art','border_color','image_uris','colors','layout','type_line','oracle_text','flavor_text','mana_cost','power','toughness','loyalty','defense','card_faces','prints_search_uri'];return Object.fromEntries(keys.filter(k=>card[k]!==undefined).map(k=>[k,card[k]]));}
async function loadPrintings(url,append=false){
 const token=++request;$('picker-status').textContent='Loading printings…';$('more-printings').disabled=true;
 try{const response=await fetch(url,{headers:{Accept:'application/json'},signal:AbortSignal.timeout(20000)});if(!response.ok)throw new Error('Could not load printings. Please try again.');const data=await response.json();if(token!==request)return;
 const seen=new Map((append?available:[currentCard]).map(c=>[c.id,c]));for(const c of data.data)if(c.lang==='en')seen.set(c.id,compact(c));available=[...seen.values()];nextPage=data.has_more?data.next_page:null;printingsCache.set(identifierKey(currentEntry.entry.identifier),{cards:available,nextPage});fillPrintings();$('picker-status').textContent=`${available.length} English printings. ${appearance==='original'?'Choose a printing, then check its highlighted crop areas.':'Choose a printing for its flavor text.'}`;
 }catch(e){if(token===request)$('picker-status').textContent=e.message;}finally{if(token===request)$('more-printings').disabled=false;}
}
function fillPrintings(){$('picker-printing').replaceChildren(...available.map(c=>option(c.id,`${c.set_name||c.set?.toUpperCase()} · #${c.collector_number} · ${c.released_at||'date unknown'}${c.frame_effects?.length?' · '+c.frame_effects.join(', '):''}`)));$('picker-printing').value=currentCard.id;$('more-printings').hidden=!nextPage;}
function resetDraft(){draft={};for(const [i,face] of facesFor(currentCard).entries())draft[i]=effectiveCrops(currentCard,face,i);currentFace=Math.min(currentFace,facesFor(currentCard).length-1);fillFaces();}
function fillFaces(){const faces=facesFor(currentCard);$('picker-face').replaceChildren(...faces.map((f,i)=>option(i,f.name)));$('picker-face').value=String(currentFace);updateFace();}
function updateFace(){if($('printing-dialog').open)reviewedFaces.add(currentFace);const face=facesFor(currentCard)[currentFace];$('printing-flavor').textContent=face.flavor_text||'This printing has no flavor text.';$('crop-image').src=scanURL(currentCard,face)||'';$('crop-image').alt=`${face.name}, ${currentCard.set?.toUpperCase()} #${currentCard.collector_number}`;$('crop-piece').replaceChildren(...Object.entries(cropNames).map(([key,name])=>option(key,name)));updateFields();}
function updateFields(){const piece=$('crop-piece').value,crop=draft[currentFace][piece];for(const key of ['x','y','w','h'])$('crop-'+key).value=String(Math.round(crop[key]*10)/10);$('crop-enabled').checked=crop.enabled;const sides=pieceMargins(margin,piece);$('crop-margin-note').textContent=`This ${cropNames[piece].toLowerCase()} area includes ${Object.entries(sides).map(([side,mm])=>`${side} ${mm}`).join(', ')} mm trim margins at 100% scale. Changing its margin later adjusts this saved area.`;drawOverlay();}
function drawOverlay(){const crop=draft[currentFace][$('crop-piece').value],overlay=$('crop-overlay');overlay.style.left=crop.x+'%';overlay.style.top=crop.y+'%';overlay.style.width=crop.w+'%';overlay.style.height=crop.h+'%';overlay.hidden=appearance!=='original'||!crop.enabled;}
function editCrop(){const key=$('crop-piece').value;draft[currentFace][key]=clampCrop({...draft[currentFace][key],...Object.fromEntries(['x','y','w','h'].map(k=>[k,Number($('crop-'+k).value)])),enabled:$('crop-enabled').checked});drawOverlay();}
function chooseCard(key){
 reviewedFaces=new Set();request++;currentEntry=entries.find(e=>identifierKey(e.entry.identifier)===key)||entries[0];if(!currentEntry)return;appearance=appearanceFor(currentEntry.entry);currentCard=selectedCard(currentEntry.entry,currentEntry.card);currentFace=0;resetDraft();configurePicker();const saved=printingsCache.get(identifierKey(currentEntry.entry.identifier));available=[...new Map([currentCard,...(saved?.cards||[])].map(c=>[c.id,c])).values()];nextPage=saved?.nextPage||null;fillPrintings();
 if(saved)$('picker-status').textContent=`${available.length} English printings loaded.`;else{const firstName=currentCard.name.split(' // ')[0];loadPrintings(`https://api.scryfall.com/cards/search?q=${encodeURIComponent('!"'+firstName.replace(/"/g,'')+'" lang:en')}&unique=prints&order=released&dir=desc`);}
}
function configurePicker(){const original=appearance==='original';$('printing-title').textContent=original?'Printings & crop areas':'Choose printings';$('crop-editor').hidden=!original;$('printing-flavor-preview').hidden=original;$('apply-printing').textContent=original?'Use printing & crops':'Use printing';}
export function openPicker(key,faceIndex=0){if(!entries.length)return;reviewedFaces=new Set();$('picker-card').replaceChildren(...entries.map(e=>option(identifierKey(e.entry.identifier),e.card.name)));$('picker-card').value=key||identifierKey(entries.find(e=>appearanceFor(e.entry)!=='plain')?.entry.identifier||entries[0].entry.identifier);chooseCard($('picker-card').value);currentFace=Math.min(faceIndex,facesFor(currentCard).length-1);fillFaces();$('printing-dialog').showModal();$('printing-dialog').querySelector('.dialog-scroll').scrollTop=0;reviewedFaces.add(currentFace);}
$('choose-printings').addEventListener('click',()=>openPicker());$('close-printings').addEventListener('click',()=>{cancelBulkPrintings();$('printing-dialog').close();request++;});$('printing-dialog').addEventListener('cancel',()=>{cancelBulkPrintings();request++;});
$('picker-card').addEventListener('change',()=>chooseCard($('picker-card').value));$('picker-printing').addEventListener('change',()=>{currentCard=available.find(c=>c.id===$('picker-printing').value);reviewedFaces=new Set();resetDraft();});$('picker-face').addEventListener('change',()=>{currentFace=Number($('picker-face').value);updateFace();});$('crop-piece').addEventListener('change',updateFields);for(const id of ['crop-x','crop-y','crop-w','crop-h','crop-enabled'])$(id).addEventListener('input',editCrop);
$('more-printings').addEventListener('click',()=>{if(nextPage)loadPrintings(nextPage,true);});$('reset-crops').addEventListener('click',()=>{draft[currentFace]=defaultCrops(facesFor(currentCard)[currentFace],currentCard,margin);updateFields();});
$('apply-printing').addEventListener('click',()=>{picked.set(identifierKey(currentEntry.entry.identifier),compact(currentCard));if(appearance==='original')for(const i of reviewedFaces){const key=faceKey(currentCard,i);cropOverrides.set(key,{crops:structuredClone(draft[i]),margin:structuredClone(margin)});reviewed.add(key);}persist();$('bulk-printing-status').textContent='';$('printing-dialog').close();request++;onChange();});

function policyHelp(){const closest=$('printing-policy').value==='closest';$('printing-date-control').hidden=!closest;$('printing-date-help').textContent=closest?'Closest released English paper printing, before or after the date. A year uses July 1; ties favor the earlier release. Override individual cards below.':'Chooses from released English paper printings. Override individual cards below.';}
function bulkControls(busy){for(const id of ['printing-policy','printing-date','picker-card','picker-printing','picker-face','apply-printing','reset-crops','more-printings'])$(id).disabled=busy;$('apply-all-printings').disabled=busy||!canEdit;$('choose-printings').disabled=busy||!canEdit;document.querySelectorAll('.printing-edit').forEach(button=>button.disabled=busy||!canEdit);$('cancel-all-printings').hidden=!busy;}
export function cancelBulkPrintings(){if(!bulkController)return;bulkRequest++;bulkController.abort();bulkController=null;bulkControls(false);$('bulk-printing-status').textContent='Cancelled. Your printing choices were kept.';}
function localToday(){const now=new Date();return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,'0')}-${String(now.getDate()).padStart(2,'0')}`;}
async function datedSearch(card,filter,dir,signal,pace){
 await pace(signal);
 const name=card.name.split(' // ')[0].replace(/"/g,''),q=`!"${name}" lang:en game:paper date<=${localToday()} ${filter}`;
 const params=new URLSearchParams({q,unique:'prints',order:'released',dir,include_variations:'true'});
 const response=await fetch(`https://api.scryfall.com/cards/search?${params}`,{headers:{Accept:'application/json'},signal:AbortSignal.any([signal,AbortSignal.timeout(20000)])});
 if(response.status===404)return null;
 if(!response.ok)throw new Error(response.status===429?'Scryfall is busy. Wait a moment and try again.':`Printing search failed (${response.status}). Try again.`);
 const data=await response.json();return chooseDatedPrinting(data.data||[],dir==='asc'?'oldest':'newest');
}
async function applyAllPrintings(){
 if(bulkController||!entries.length)return;
 const mode=$('printing-policy').value,target=printingTarget($('printing-date').value);
 if(mode==='closest'&&!target){$('bulk-printing-status').textContent='Enter a valid year or date, such as 2000 or 2000-06-15.';$('printing-date').focus();return;}
 request++;const token=++bulkRequest,controller=new AbortController();bulkController=controller;bulkControls(true);persist();
 const snapshot=[...entries],changes=[],missing=[],uniqueCards=[...new Map(snapshot.map(({card})=>[card.name,card])).values()],pace=requestPacer();
 try{
  $('bulk-printing-status').textContent=`Choosing printings… 0 of ${uniqueCards.length} card names checked.`;
  const selections=await mapConcurrent(uniqueCards,4,controller,async(card,signal)=>{
   if(mode==='closest'){
    const before=await datedSearch(card,`date<=${target}`,'desc',signal,pace);
    const after=before?.released_at===target?null:await datedSearch(card,`date>=${target}`,'asc',signal,pace);
    return chooseDatedPrinting([before,after],mode,target);
   }
   return datedSearch(card,'',mode==='oldest'?'asc':'desc',signal,pace);
  },(completed,total)=>{$('bulk-printing-status').textContent=`Choosing printings… ${completed} of ${total} card names checked.`;});
  const found=new Map(uniqueCards.map((card,index)=>[card.name,selections[index]]));
  for(const {entry,card} of snapshot){const selected=found.get(card.name);if(selected)changes.push([identifierKey(entry.identifier),compact(selected)]);else missing.push(card.name);}
  if(token!==bulkRequest)return;
  for(const [key,card] of changes)picked.set(key,card);
  persist();onChange();if($('printing-dialog').open&&currentEntry)chooseCard(identifierKey(currentEntry.entry.identifier));
  const description=mode==='closest'?`closest to ${target}`:mode;
  $('bulk-printing-status').textContent=`Applied ${description} printings to ${changes.length} card${changes.length===1?'':'s'}.${missing.length?` Kept existing choices for ${missing.join(', ')}: no released English paper printing found.`:' You can adjust individual cards below.'}`;
 }catch(error){if(token===bulkRequest)$('bulk-printing-status').textContent=`${error.name==='TimeoutError'?'Printing search timed out. Try again.':error.message} Your printing choices were kept.`;}
 finally{if(token===bulkRequest){bulkController=null;bulkControls(false);}}
}
$('printing-policy').addEventListener('change',()=>{policyHelp();persist();});$('printing-date').addEventListener('change',persist);$('apply-all-printings').addEventListener('click',applyAllPrintings);$('cancel-all-printings').addEventListener('click',cancelBulkPrintings);
policyHelp();
