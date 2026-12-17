import {parseDeck,identifierKey,cardLookupURL,matches,facesFor} from './core.js';
import {addTextures,addOriginalPieces,addPrintingButton,selectedCard,setPickerEntries,originalGroupWidth,cancelBulkPrintings,openPicker} from './backgrounds.js';
import {styleFor,setStyleEntries,addStyleButton} from './styles.js';
const $=id=>document.getElementById(id);
const exampleList='1 Sol Ring\n2 Llanowar Elves\n1 Serra Angel\n1 Swords to Plowshares\n1 Atraxa, Praetors\' Voice\n1 Delver of Secrets\n1 Bonecrusher Giant';
let symbols={},cards=[],entryData=[],busy=false,dirty=true,renderVersion=0,activeRequest=0,fontReady=false,lookupController=null;
const cache=new Map();
const trimSides=['top','right','bottom','left'];
const trimPieces=['name','type','rules','stats'];
const blankMargins=()=>Object.fromEntries(trimSides.map(side=>[side,1]));
let trimByPiece=Object.fromEntries(trimPieces.map(piece=>[piece,blankMargins()]));
const trimMargins=()=>structuredClone(trimByPiece);
const settings=()=>({appearance:$('appearance').value,textStyle:$('text-style').value,panelStyle:$('panel-style').value,fitText:$('fit-text').checked,trimMargins:trimMargins(),trimPiece:$('trim-piece').value,paper:$('paper').value,scale:Number($('scale').value)/100,flavor:$('flavor').checked,copies:$('copies').checked,sideboard:$('sideboard').checked,guides:$('guides').checked});
function save(){try{localStorage.setItem('card-cutouts-v1',JSON.stringify({list:$('decklist').value,...settings()}));}catch{}}
function setStatus(text){$('status').textContent=text;}
function showResult(){if(matchMedia('(max-width:700px)').matches){$('preview-title').scrollIntoView({block:'start'});$('preview-title').focus({preventScroll:true});}}
function printState(ready){$('print').disabled=!ready;$('print-preview').disabled=!ready;document.body.classList.toggle('print-blocked',!ready);}
function errors(items){
 const panel=$('issues'),list=$('issue-list');panel.hidden=!items.length;$('issue-count').textContent=items.length?`(${items.length})`:'';
 if(!items.length){panel.open=false;list.replaceChildren();return;}
 const rows=[];
 for(const item of items){const li=document.createElement('li'),message=typeof item==='string'?item:item.message;li.append(document.createTextNode(message));if(typeof item!=='string'&&item.action){const button=el('button','text-button',item.action.label);button.type='button';if(item.card)button.setAttribute('aria-label',`${item.action.label} for ${item.card}`);button.addEventListener('click',()=>item.retry?generate():item.line?editDeckLine(item.line):openPicker(item.key,item.faceIndex));li.append(' ',button);}rows.push(li);}
 list.replaceChildren(...rows);
}
function editDeckLine(line){const field=$('decklist'),lines=field.value.split('\n'),start=lines.slice(0,line-1).reduce((sum,text)=>sum+text.length+1,0);field.focus();field.setSelectionRange(start,start+(lines[line-1]||'').length);field.scrollIntoView({block:'center'});}
function updateEmptyAction(){$('empty-example').textContent=$('decklist').value.trim()?'Make cutouts from your list':'Preview example cards';}
function markDirty(){activeRequest++;lookupController?.abort();cancelBulkPrintings();dirty=true;$('apply-all-printings').disabled=true;$('choose-printings').disabled=true;$('choose-styles').disabled=true;$('bulk-printing-status').textContent='';document.querySelectorAll('.printing-edit,.style-edit').forEach(button=>button.disabled=true);save();updateEmptyAction();errors([]);printState(false);if(cards.length){$('preview-title').textContent='Previous cutting sheets';setStatus('Deck list changed. Choose Make cutouts to update your sheets.');}else setStatus($('decklist').value.trim()?'List ready. Choose Make cutouts to preview it.':'Paste a card name or preview the example.');}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function appendSymbols(target,text){for(const token of (text||'').split(/(\{[^}]+\})/g)){if(symbols[token]){const img=el('img','symbol');img.src=symbols[token];img.alt=token;img.width=12;img.height=12;target.append(img);}else target.append(document.createTextNode(token));}}
function appendRules(target,text){for(const para of (text||'').split('\n')){if(!para)continue;const p=el('p');for(const part of para.split(/(\([^)]*\))/g)){if(part.startsWith('(')&&part.endsWith(')')){const em=el('em');appendSymbols(em,part);p.append(em);}else appendSymbols(p,part);}target.append(p);}}
function groupFor(face,index,copy,total,opt,width,card,style){
 const group=el('article','card-group');if(style.appearance!=='original'){group.classList.add(`text-style-${style.textStyle}`);if(opt.fitText)group.classList.add('fit-text-group');}group.style.setProperty('--factor',opt.scale);group.style.setProperty('--group-width',width+'mm');group.dataset.cardName=face.name;group.dataset.appearance=style.appearance;
 const faceNote=face.faceCount>1?` · ${face.parentName} · part ${face.faceIndex+1}/${face.faceCount}`:'';
 const label=el('div','group-label'),printing=[card.set?.toUpperCase(),card.collector_number?`#${card.collector_number}`:''].filter(Boolean).join(' ');label.append(el('span','group-caption',`${String(index).padStart(2,'0')} · ${face.name}${total>1?` · copy ${copy}/${total}`:''}${faceNote}`));if(printing)label.append(el('span','group-printing',`· ${printing}`));group.append(label);
 const pieces=el('div','pieces'),titleRow=el('div','title-row'),name=el('div','piece name-piece',face.name),mana=el('div','piece mana-piece'),type=el('div','piece type-piece',face.type_line||'');
 const font={modern:'Beleren',matrix:'Matrix',classic:'MagicClassic'};name.style.fontFamily=`${font[style.pieces.name.textStyle]}, Georgia, serif`;type.style.fontFamily=`${font[style.pieces.type.textStyle]}, Georgia, serif`;
 appendSymbols(mana,face.mana_cost);titleRow.append(name,mana);pieces.append(titleRow,type);
 const rules=el('div','piece rules-piece');appendRules(rules,face.oracle_text);
 if(opt.flavor&&face.flavor_text){const flavor=el('div','flavor');appendRules(flavor,face.flavor_text);rules.append(flavor);}
 if(rules.childNodes.length)pieces.append(rules);
 const stats=el('div','stats-row');if(face.power!==undefined&&face.toughness!==undefined)stats.append(el('div','piece stats-piece',`${face.power}/${face.toughness}`));if(face.loyalty!==undefined)stats.append(el('div','piece stats-piece',face.loyalty));if(face.defense!==undefined)stats.append(el('div','piece stats-piece',face.defense));if(stats.childNodes.length)pieces.append(stats);
 group.append(pieces);return group;
}
function fitLine(node,floor){let size=parseFloat(getComputedStyle(node).fontSize);while(node.scrollWidth>node.clientWidth+1&&size>floor){size-=.2;node.style.fontSize=size+'px';}return node.scrollWidth<=node.clientWidth+1;}
function previewScale(){for(const wrapper of document.querySelectorAll('.sheet-wrapper')){const sheet=wrapper.firstElementChild;const ratio=Math.min(1,wrapper.clientWidth/sheet.offsetWidth);sheet.style.transform=`scale(${ratio})`;wrapper.style.height=sheet.offsetHeight*ratio+'px';}}
async function render(){
 const version=++renderVersion;printState(false);const opt=settings();const width=opt.paper==='a4'?210:215.9,height=opt.paper==='a4'?297:279.4;
 $('page-style').textContent=`@page { size: ${width}mm ${height}mm; margin: 0; }`;$('paper-tag').textContent=`${opt.paper==='a4'?'A4':'US Letter'} · ${Math.round(opt.scale*100)}% cutouts`;
 const modeForEntry=entry=>styleFor(entry,opt).appearance;
 setPickerEntries(entryData,()=>{render();},opt.appearance,opt.trimMargins,!dirty&&!busy,modeForEntry);
 setStyleEntries(entryData,()=>{render();},opt.appearance,!dirty&&!busy);
 const modes=entryData.map(({entry})=>modeForEntry(entry)),hasOriginal=modes.includes('original'),hasGenerated=modes.some(mode=>mode!=='original'),hasPrinting=modes.some(mode=>mode!=='plain');
 $('trim-margin-control').hidden=!hasOriginal;$('flavor').disabled=!hasGenerated;$('bulk-printings').hidden=!hasPrinting;$('choose-printings').hidden=!hasPrinting;$('choose-printings').textContent=hasOriginal?'Override a card’s printing & crops':'Override a card’s printing';
 $('text-style-control').hidden=!hasGenerated;$('fit-text-control').hidden=!hasGenerated;$('style-help').hidden=!hasGenerated;$('panel-style-control').hidden=!modes.includes('texture');
 $('size-help').textContent=hasOriginal&&hasGenerated?'At 100%, generated strips are 56 mm wide and original crops use a 63 × 88 mm card image. Trim margins can widen image pieces.':hasOriginal?'At 100%, crops use a 63 × 88 mm card image. Trim margins can make the pieces wider; check the 50 mm ruler after printing.':'At 100%, text strips are 56 mm wide, sized to fit a standard 63 × 88 mm card.';
 const originalWidth=hasOriginal?originalGroupWidth(entry=>modeForEntry(entry)==='original')*opt.scale+2*Math.max(0,1-opt.scale):0;
 const groupWidth=Math.max(60*opt.scale,originalWidth),minGap=hasOriginal?2:3,columns=Math.floor((width-20+minGap)/(groupWidth+minGap)),columnGap=columns>1?(width-20-columns*groupWidth)/(columns-1):0;
 const usableHeight=height-32,pxPerMm=96/25.4;
 $('measure').replaceChildren();const groups=[];let count=0,cardCopies=0;const layoutProblems=[],seenProblems=new Set();const addProblem=(group,kind,message,action)=>{const key=`${kind}:${group.dataset.entryKey}:${group.dataset.faceIndex}`;if(seenProblems.has(key))return;seenProblems.add(key);layoutProblems.push({message,card:group.dataset.cardName,key:group.dataset.entryKey,faceIndex:Number(group.dataset.faceIndex),action:action?{label:action}:null});};
 for(const {entry,card:baseCard} of entryData){const card=selectedCard(entry,baseCard),style=styleFor(entry,opt),cardWidth=style.appearance==='original'?originalWidth:60*opt.scale;const copies=opt.copies?entry.quantity:1;cardCopies+=copies;for(let copy=1;copy<=copies;copy++){count++;for(const [faceIndex,face] of facesFor(card).entries()){const group=groupFor(face,count,copy,copies,opt,cardWidth,card,style);group.dataset.entryKey=identifierKey(entry.identifier);group.dataset.faceIndex=faceIndex;if(style.appearance==='texture'){addTextures(group,face,style.panelStyle,style.pieces);addPrintingButton(group,entry,card,faceIndex,'texture');}if(style.appearance==='original'){addOriginalPieces(group,face,card,faceIndex,opt.scale);addPrintingButton(group,entry,card,faceIndex,'original');}addStyleButton(group,entry);$('measure').append(group);groups.push(group);}}}
 await document.fonts.ready;if(version!==renderVersion)return;
 for(const group of groups){if(group.dataset.appearance==='original'){if(group.dataset.reviewCrops)addProblem(group,'review',`${group.dataset.cardName}: review the highlighted crop areas before printing.`,'Review crop');if(group.dataset.imageMissing)addProblem(group,'image',`${group.dataset.cardName}: choose a printing with a card image and at least one enabled piece.`,'Choose printing');if(group.getBoundingClientRect().height/pxPerMm>usableHeight)addProblem(group,'height',`${group.dataset.cardName}: shorten the crop areas to fit this sheet.`,'Adjust crop');continue;}const title=group.querySelector('.name-piece'),type=group.querySelector('.type-piece');const lineOK=fitLine(title,7*opt.scale)&&fitLine(type,7*opt.scale);const rules=group.querySelector('.rules-piece');let size=rules?parseFloat(getComputedStyle(rules).fontSize):0;
  while(group.getBoundingClientRect().height/pxPerMm>77*opt.scale&&size>8.65*opt.scale){size-=.2;rules.style.fontSize=size+'px';}
  if(!lineOK||group.getBoundingClientRect().height/pxPerMm>usableHeight)addProblem(group,'text',`The text on ${group.dataset.cardName} is too large for this sheet. Try a smaller cutout scale.`);
 }
 const pages=[];let rows=[],used=0;
 for(let i=0;i<groups.length;i+=columns){const batch=groups.slice(i,i+columns),rowHeight=Math.max(...batch.map(g=>g.getBoundingClientRect().height/pxPerMm));if(rows.length&&used+3+rowHeight>usableHeight){pages.push(rows);rows=[];used=0;}used+=(rows.length?3:0)+rowHeight;rows.push(batch);}
 if(rows.length)pages.push(rows);
 const fragment=document.createDocumentFragment();
 pages.forEach((rows,idx)=>{const wrapper=el('div','sheet-wrapper'),sheet=el('div','sheet'+(!opt.guides?' no-guides':'')),body=el('div','sheet-body');sheet.style.width=width+'mm';sheet.style.height=height+'mm';sheet.style.setProperty('--columns',columns);sheet.style.setProperty('--group-width',groupWidth+'mm');sheet.style.setProperty('--column-gap',columnGap+'mm');for(const batch of rows){const row=el('div','cutout-row');row.append(...batch);body.append(row);}const footer=el('div','sheet-footer'),ruler=el('div','ruler');ruler.append(el('span','', '50 mm · check after printing'));footer.append(ruler,el('div','footer-meta',`Card Cutouts · ${idx+1} / ${pages.length}\nPersonal playtest pieces · Magic © Wizards of the Coast`));sheet.append(body,footer);wrapper.append(sheet);fragment.append(wrapper);});
 $('sheets').replaceChildren(fragment);$('sheets').querySelectorAll('.printing-edit,.style-edit').forEach(button=>button.disabled=dirty||busy);$('measure').replaceChildren();$('empty').hidden=!!pages.length;$('summary').textContent=`${cardCopies} card${cardCopies===1?'':'s'} · ${groups.length} text group${groups.length===1?'':'s'} · ${pages.length} sheet${pages.length===1?'':'s'}`;previewScale();
 const images=[...$('sheets').querySelectorAll('img')];await Promise.all(images.map(img=>img.complete?Promise.resolve():new Promise(resolve=>{const timer=setTimeout(resolve,20000);img.onload=()=>{clearTimeout(timer);resolve();};img.onerror=()=>{clearTimeout(timer);resolve();};})));if(version!==renderVersion)return;
 if(images.some(img=>!img.complete||!img.naturalWidth))layoutProblems.push('Some card images, textures, or symbols could not load. Try again before printing.');if(!fontReady)layoutProblems.push('The card fonts could not load. Reload the page before printing.');
 errors(layoutProblems);printState(!dirty&&!busy&&pages.length>0&&!layoutProblems.length);if(!dirty&&!busy)setStatus(layoutProblems.length?'Resolve warnings to print.':'Ready. Print at Actual size / 100%, with browser headers and footers off.');return layoutProblems;
}
async function fetchIndividually(ids,signal){
 const data=[];
 for(const [index,id] of ids.entries()){
  if(index)await new Promise(resolve=>setTimeout(resolve,175));signal.throwIfAborted();
  setStatus(`Batch lookup unavailable. Looking up cards… ${index+1} of ${ids.length} names`);
  const response=await fetch(cardLookupURL(id),{headers:{Accept:'application/json'},signal});
  if(response.status===404)continue;
  if(!response.ok)throw new Error(response.status===429?'Scryfall is busy. Wait a moment and try again.':`Card lookup failed (${response.status}). Your deck list is still here; please try again.`);
  const card=await response.json();if(matches(card,id))data.push(card);
 }
 return {data};
}
function whenBatchUnavailable(ids,signal){
 if(ids.length<=8)return fetchIndividually(ids,signal);
 throw new Error('Scryfall card lookup is temporarily unavailable. Your deck list is still here; try again later.');
}
async function fetchCollection(ids,signal){
 let response;
 try{response=await fetch('https://api.scryfall.com/cards/collection',{method:'POST',headers:{'Content-Type':'application/json','Accept':'application/json'},body:JSON.stringify({identifiers:ids.map(id=>({...id,name:id.name.split(' // ')[0]}))}),signal});}catch(error){if(error.name==='TypeError')return whenBatchUnavailable(ids,signal);throw error;}
 if(response.status>=500)return whenBatchUnavailable(ids,signal);
 if(!response.ok)throw new Error(response.status===429?'Scryfall is busy. Wait a moment and try again.':`Card lookup failed (${response.status}). Your deck list is still here; please try again.`);
 try{return await response.json();}catch(error){if(error.name==='SyntaxError')return whenBatchUnavailable(ids,signal);throw error;}
}
async function generate(useExample=false){
 if(busy)return;const request=++activeRequest;const opt=settings();let entries;
 try{entries=parseDeck($('decklist').value,opt.sideboard);const merged=new Map();for(const entry of entries){const key=identifierKey(entry.identifier);if(merged.has(key))merged.get(key).quantity+=entry.quantity;else merged.set(key,{...entry});}entries=[...merged.values()];const total=entries.reduce((sum,e)=>sum+(opt.copies?e.quantity:1),0);if(total>600)throw new Error('This list has more than 600 copies. Turn off Every copy or use a smaller list.');}catch(e){const line=Number(e.message.match(/^Line (\d+):/)?.[1]);errors([line?{message:e.message,line,action:{label:`Edit line ${line}`}}:e.message]);setStatus('Fix the deck list and choose Make cutouts again.');printState(false);showResult();return;}
 busy=true;printState(false);$('apply-all-printings').disabled=true;$('choose-printings').disabled=true;$('generate').disabled=true;$('generate').textContent='Looking up cards…';errors([]);setStatus('Collecting card text…');save();
 try{
  if(useExample){const data=await fetch('./example-cards.json').then(r=>r.json());for(const entry of entries){const card=data.find(c=>matches(c,entry.identifier));if(card)cache.set(identifierKey(entry.identifier),card);}}
  if(request!==activeRequest)return;
  const missing=[...new Map(entries.filter(e=>!cache.has(identifierKey(e.identifier))).map(e=>[identifierKey(e.identifier),e.identifier])).values()];
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),30000);lookupController=controller;
  try{for(let i=0;i<missing.length;i+=75){if(i)await new Promise(r=>setTimeout(r,550));setStatus(`Collecting card text… ${Math.min(i+75,missing.length)} of ${missing.length} names`);const batch=missing.slice(i,i+75);const response=await fetchCollection(batch,controller.signal);for(const id of batch){const card=response.data.find(c=>matches(c,id));if(card)cache.set(identifierKey(id),card);}}}finally{clearTimeout(timeout);if(lookupController===controller)lookupController=null;}
  if(request!==activeRequest)return;
  const unresolved=entries.filter(e=>!cache.has(identifierKey(e.identifier)));entryData=entries.filter(e=>cache.has(identifierKey(e.identifier))).map(entry=>({entry,card:cache.get(identifierKey(entry.identifier))}));cards=entryData.map(x=>x.card);dirty=!!unresolved.length;busy=false;$('preview-title').textContent=unresolved.length?'Found cards from this list':'Your cutting sheets';
  const layoutProblems=await render()||[];
  if(unresolved.length){errors([...unresolved.map(e=>({message:`Line ${e.line}: “${e.identifier.name}”${e.identifier.set?` (${e.identifier.set})`:''} was not found. Check the spelling or remove its set code.`,line:e.line,action:{label:`Edit line ${e.line}`}})),...layoutProblems]);setStatus('Found cards are previewed below. Fix the list to print.');printState(false);}else setStatus(layoutProblems.length?'Resolve warnings to print.':'Ready. Print at Actual size / 100%, with browser headers and footers off.');showResult();
 }catch(e){if(request!==activeRequest)return;const message=e.name==='AbortError'?'Card lookup timed out. Your deck list is still here.':e.name==='TypeError'&&/fetch|network|load failed/i.test(e.message)?'Could not reach Scryfall right now. Your deck list is still here.':e.message;errors([{message,retry:true,action:{label:'Try again'}}]);setStatus('Could not finish this deck.');dirty=true;printState(false);showResult();}finally{busy=false;$('generate').disabled=false;$('generate').textContent='Make cutouts';}
}
$('deck-form').addEventListener('submit',e=>{e.preventDefault();generate();});
$('decklist').addEventListener('input',markDirty);
$('deck-file').addEventListener('change',async e=>{const file=e.target.files[0];if(!file)return;if(file.size>200000){errors(['Choose a plain-text deck list smaller than 200 KB.']);return;}$('decklist').value=await file.text();markDirty();setStatus(`Imported ${file.name}. Choose Make cutouts.`);e.target.value='';});
async function example(){if(busy)return;$('decklist').value=exampleList;markDirty();await generate(true);}
$('example').addEventListener('click',example);$('empty-example').addEventListener('click',()=>$('decklist').value.trim()?generate():example());
for(const id of ['paper','scale','flavor','copies','guides','appearance','text-style','panel-style','fit-text'])$(id).addEventListener('change',()=>{save();appearanceHelp();if(cards.length)render();});
function trimTargets(){return $('trim-piece').value==='all'?trimPieces:[$('trim-piece').value];}
function syncTrimInputs(){
 const targets=trimTargets();
 for(const side of trimSides){const values=targets.map(piece=>trimByPiece[piece][side]);$('trim-'+side).value=values.every(value=>value===values[0])?String(values[0]):'';}
 const values=trimSides.map(side=>$('trim-'+side).value);$('trim-all').value=values[0]&&values.every(value=>value===values[0])?values[0]:'';
}
function updateTrim(side){
 const input=$('trim-'+side);if(!input.validity.valid||input.value==='')return;
 const value=Math.max(0,Math.min(3,Number(input.value)||0));
 for(const piece of trimTargets())for(const edge of side==='all'?trimSides:[side])trimByPiece[piece][edge]=value;
 if(side==='all')for(const edge of trimSides)$('trim-'+edge).value=input.value;
 else{const values=trimSides.map(edge=>$('trim-'+edge).value);$('trim-all').value=values[0]&&values.every(item=>item===values[0])?values[0]:'';}
 save();if(cards.length)render();
}
$('trim-piece').addEventListener('change',()=>{syncTrimInputs();save();});
for(const side of ['all',...trimSides]){
 const input=$('trim-'+side);
 input.addEventListener('input',()=>updateTrim(side));
 input.addEventListener('change',()=>{if(input.value==='')return;input.value=Math.max(0,Math.min(3,Number(input.value)||0));updateTrim(side);syncTrimInputs();});
}
$('sideboard').addEventListener('change',markDirty);
async function printCutouts(){if($('print').disabled)return;await document.fonts.ready;window.print();}
for(const id of ['print','print-preview'])$(id).addEventListener('click',printCutouts);
window.addEventListener('resize',previewScale);new ResizeObserver(previewScale).observe($('sheets'));printState(false);
try{const saved=JSON.parse(localStorage.getItem('card-cutouts-v1'));if(saved){$('decklist').value=saved.list||'';if($('decklist').value.trim())setStatus('Saved deck list ready. Choose Make cutouts to preview it.');const stored=saved.trimMargins||Object.fromEntries(trimSides.map(side=>[side,Number.isFinite(saved.trimMargin)?saved.trimMargin:1]));for(const piece of trimPieces)for(const side of trimSides){const value=stored[piece]?.[side]??stored[side];if(Number.isFinite(value))trimByPiece[piece][side]=Math.max(0,Math.min(3,value));}if(trimPieces.includes(saved.trimPiece))$('trim-piece').value=saved.trimPiece;syncTrimInputs();if(['plain','texture','original'].includes(saved.appearance))$('appearance').value=saved.appearance;if(['modern','matrix','classic'].includes(saved.textStyle))$('text-style').value=saved.textStyle;if(['modern','classic'].includes(saved.panelStyle))$('panel-style').value=saved.panelStyle;if(typeof saved.fitText==='boolean')$('fit-text').checked=saved.fitText;if(['a4','letter'].includes(saved.paper))$('paper').value=saved.paper;if([.9,.95,1,1.05,1.1].includes(saved.scale))$('scale').value=Math.round(saved.scale*100);for(const id of ['flavor','copies','sideboard','guides'])if(typeof saved[id]==='boolean')$(id).checked=saved[id];}}catch{}
try{symbols=await fetch('./symbols.json').then(r=>r.json());await Promise.all([document.fonts.load('700 10pt Beleren'),document.fonts.load('700 10pt Matrix'),document.fonts.load('700 10pt MagicClassic'),document.fonts.load('9pt Plantin'),document.fonts.load('italic 9pt Plantin')]);fontReady=true;}catch{errors(['Card fonts or symbols could not load. Reload before printing.']);}

updateEmptyAction();
function appearanceHelp(){
 const mode=$('appearance').value,classicPanel=$('panel-style').value==='classic';
 $('flavor').disabled=mode==='original';
 $('choose-printings').hidden=mode==='plain';$('choose-printings').textContent=mode==='original'?'Override a card’s printing & crops':'Override a card’s printing';
 $('bulk-printings').hidden=mode==='plain';$('trim-margin-control').hidden=mode!=='original';
 $('text-style-control').hidden=mode==='original';$('panel-style-control').hidden=mode!=='texture';$('fit-text-control').hidden=mode==='original';$('style-help').hidden=mode==='original';$('choose-styles').hidden=false;
 $('empty').querySelector('.empty-example').classList.remove('text-style-modern','text-style-matrix','text-style-classic');
 $('empty').querySelector('.empty-example').classList.add(`text-style-${mode==='original'?'modern':$('text-style').value}`);
 $('size-help').textContent=mode==='original'?'At 100%, crops use a 63 × 88 mm card image. Trim margins can make the pieces wider; check the 50 mm ruler after printing.':'At 100%, text strips are 56 mm wide, sized to fit a standard 63 × 88 mm card.';
 $('appearance-help').textContent=mode==='original'?'Crops from the selected printing, including its printed wording and flavor text. Review the crop areas for unusual frames.':mode==='texture'?(classicPanel?'Classic-inspired parchment panels with current rules and flavor text from your chosen printing.':'Matching modern card panels with current rules and flavor text from your chosen printing.'):'Clean text on white paper.';
 $('empty-description').textContent=mode==='original'?'Pieces cropped from your chosen card images, grouped for cutting and assembly.':mode==='texture'?'Name, mana cost, type, rules, and stats on matching card textures.':'Name, mana cost, type, rules, and stats. No artwork or card frame to work around.';
}
appearanceHelp();
