import {identifierKey} from './core.js';

const $=id=>document.getElementById(id);
const textStyles=['modern','matrix','classic'],panelStyles=['modern','classic'],backgrounds=['plain','texture','original'];
const pieces=['name','type','rules','stats'];
const overrides=new Map();
let entries=[],onChange=()=>{},mode='plain',editable=false,currentKey='',drafts=new Map();

try{
 const saved=JSON.parse(localStorage.getItem('card-cutouts-styles-v1'));
 for(const [key,value] of saved?.cards||[])if(typeof key==='string'&&value&&typeof value==='object')overrides.set(key,value);
}catch{}

function persist(){try{localStorage.setItem('card-cutouts-styles-v1',JSON.stringify({cards:[...overrides]}));}catch{}}
function option(value,label){const element=document.createElement('option');element.value=value;element.textContent=label;return element;}
function valid(value,choices){return choices.includes(value)?value:null;}
function entryKey(entry){return identifierKey(entry.identifier);}
function cardOverride(entry){return overrides.get(entryKey(entry))||{};}
export function styleFor(entry,opt){
 const saved=cardOverride(entry),appearance=valid(saved.appearance,backgrounds)||opt.appearance,textStyle=valid(saved.textStyle,textStyles)||opt.textStyle,panelStyle=valid(saved.panelStyle,panelStyles)||opt.panelStyle;
 const pieceStyles=Object.fromEntries(pieces.map(piece=>[piece,{
  textStyle:piece==='name'||piece==='type'?valid(saved.pieces?.[piece]?.textStyle,textStyles)||textStyle:null,
  panelStyle:valid(saved.pieces?.[piece]?.panelStyle,panelStyles)||panelStyle
 }]));
 return {appearance,textStyle,panelStyle,pieces:pieceStyles};
}
export function hasStyleOverride(entry){const saved=cardOverride(entry);return !!(saved.appearance||saved.textStyle||saved.panelStyle||Object.values(saved.pieces||{}).some(value=>value?.textStyle||value?.panelStyle));}
export function setStyleEntries(value,callback,appearance,canEdit){entries=value;onChange=callback;mode=appearance;editable=canEdit&&!!entries.length;$('choose-styles').hidden=false;$('choose-styles').disabled=!editable;}
export function addStyleButton(group,entry){
 const button=document.createElement('button');button.type='button';button.className='style-edit screen-only';button.textContent='Style';button.title=`Customize style for ${group.dataset.cardName}`;button.setAttribute('aria-label',`Customize style for ${group.dataset.cardName}`);
 if(hasStyleOverride(entry))button.classList.add('is-custom');
 button.addEventListener('click',()=>openStyles(entryKey(entry)));
 group.querySelector('.group-label').append(button);
}
function fillCard(){
 const saved=drafts.get(currentKey)??overrides.get(currentKey)??{};
 $('card-appearance').value=valid(saved.appearance,backgrounds)||'';
 $('card-text-style').value=valid(saved.textStyle,textStyles)||'';
 $('card-panel-style').value=valid(saved.panelStyle,panelStyles)||'';
 for(const piece of pieces){
  const value=saved.pieces?.[piece]||{};
  if(piece==='name'||piece==='type')$(`piece-${piece}-text`).value=valid(value.textStyle,textStyles)||'';
  $(`piece-${piece}-panel`).value=valid(value.panelStyle,panelStyles)||'';
 }
 $('piece-style-details').open=Object.values(saved.pieces||{}).some(value=>value?.textStyle||value?.panelStyle);
 updateSummary();
}
function updateSummary(){
 const appearance=$('card-appearance').value||mode,text=$('card-text-style'),panel=$('card-panel-style');
 $('style-text-control').hidden=appearance==='original';$('style-panel-control').hidden=appearance!=='texture';$('piece-style-details').hidden=appearance==='original';
 document.querySelectorAll('.piece-panel-control').forEach(row=>row.hidden=appearance!=='texture');
 $('style-inheritance').textContent=appearance==='original'?'Original image pieces use the selected printing. Choose its printing and crop areas from the sheet.':`Card defaults: ${text.value?text.selectedOptions[0].textContent:'deck text style'}${appearance==='texture'?` · ${panel.value?panel.selectedOptions[0].textContent:'deck panel texture'}`:''}. Piece choices inherit these unless changed below.`;
 const count=pieces.reduce((sum,piece)=>sum+Number((piece==='name'||piece==='type')&&!!$(`piece-${piece}-text`).value)+Number(appearance==='texture'&&!!$(`piece-${piece}-panel`).value),0);
 $('piece-style-count').textContent=count?`${count} override${count===1?'':'s'}`:'Optional';
}
export function openStyles(key){
 if(!editable)return;
 drafts=new Map();
 $('style-card').replaceChildren(...entries.map(({entry,card})=>option(entryKey(entry),`${card.name}${hasStyleOverride(entry)?' · customized':''}`)));
 currentKey=key&&entries.some(({entry})=>entryKey(entry)===key)?key:entryKey(entries[0].entry);
 $('style-card').value=currentKey;
 fillCard();$('style-dialog').showModal();
}
function collect(){
 const value={},appearance=$('card-appearance').value,text=$('card-text-style').value,panel=$('card-panel-style').value;
 if(valid(appearance,backgrounds))value.appearance=appearance;
 if(valid(text,textStyles))value.textStyle=text;
 if(valid(panel,panelStyles))value.panelStyle=panel;
 const selected={};
 for(const piece of pieces){
  const override={};
  if((piece==='name'||piece==='type')&&valid($(`piece-${piece}-text`).value,textStyles))override.textStyle=$(`piece-${piece}-text`).value;
  if(valid($(`piece-${piece}-panel`).value,panelStyles))override.panelStyle=$(`piece-${piece}-panel`).value;
  if(Object.keys(override).length)selected[piece]=override;
 }
 if(Object.keys(selected).length)value.pieces=selected;
 return value;
}
function apply(){drafts.set(currentKey,collect());for(const [key,value] of drafts){if(Object.keys(value).length)overrides.set(key,value);else overrides.delete(key);}persist();$('style-dialog').close();onChange();}

$('choose-styles').addEventListener('click',()=>openStyles());
$('close-styles').addEventListener('click',()=>$('style-dialog').close());
$('style-card').addEventListener('change',()=>{drafts.set(currentKey,collect());currentKey=$('style-card').value;fillCard();});
$('apply-styles').addEventListener('click',apply);
$('reset-styles').addEventListener('click',()=>{for(const id of ['card-appearance','card-text-style','card-panel-style',...pieces.flatMap(piece=>piece==='name'||piece==='type'?[`piece-${piece}-text`,`piece-${piece}-panel`]:[`piece-${piece}-panel`])])$(id).value='';updateSummary();});
for(const id of ['card-appearance','card-text-style','card-panel-style',...pieces.flatMap(piece=>piece==='name'||piece==='type'?[`piece-${piece}-text`,`piece-${piece}-panel`]:[`piece-${piece}-panel`])])$(id).addEventListener('change',updateSummary);

