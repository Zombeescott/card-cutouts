export function normalize(name){return name.normalize('NFKC').toLocaleLowerCase('en').replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim();}
export function parseDeck(text,includeSideboard=false){
 const entries=[];let section='main';
 for(const [i,raw] of text.split(/\r?\n/).entries()){
  let line=raw.replace(/^\uFEFF/,'').trim();if(!line||line.startsWith('//')||line.startsWith('#'))continue;
  if(/^(deck|mainboard|main deck|commander|commanders|companion)\s*:?$/i.test(line)){section='main';continue;}
  if(/^(sideboard|maybeboard|considering|acquireboard)\s*:?$/i.test(line)){section='side';continue;}
  const sb=/^SB:\s*/i.test(line);if((section==='side'||sb)&&!includeSideboard)continue;line=line.replace(/^SB:\s*/i,'');
  let quantity=1;const q=line.match(/^(\d+)x?\s+(.+)$/i);if(q){quantity=Number(q[1]);line=q[2];}
  if(!Number.isSafeInteger(quantity)||quantity<1||quantity>600)throw new Error(`Line ${i+1}: quantity must be between 1 and 600.`);
  line=line.replace(/\s+\*[A-Za-z]+\*\s*$/,'').replace(/(\s+(?:\([a-zA-Z0-9]+\)|\[[a-zA-Z0-9]+\]))\s+#([\w★-]+)$/,'$1 $2').replace(/\s+#[^\n]*$/,'').trim();
  const printing=line.match(/\s+(?:\(([a-zA-Z0-9]+)\)|\[([a-zA-Z0-9]+)\])(?:\s+([\w★-]+))?$/);
  const identifier={name:printing?line.slice(0,printing.index).trim():line};
  if(printing){identifier.set=(printing[1]||printing[2]).toLowerCase();if(printing[3])identifier.collector_number=printing[3];}
  if(!identifier.name)throw new Error(`Line ${i+1}: add a card name.`);
  entries.push({identifier,quantity,line:i+1});
 }
 if(!entries.length)throw new Error('Paste at least one card name to make cutouts.');
 return entries;
}
export function identifierKey(id){return [normalize(id.name||''),id.set||'',id.collector_number||''].join('|');}
export function cardLookupURL(id){
 if(id.set&&id.collector_number)return `https://api.scryfall.com/cards/${encodeURIComponent(id.set)}/${encodeURIComponent(id.collector_number)}`;
 const params=new URLSearchParams({exact:id.name.split(' // ')[0]});if(id.set)params.set('set',id.set);
 return `https://api.scryfall.com/cards/named?${params}`;
}
export function matches(card,id){
 if(id.set&&card.set!==id.set)return false;
 if(id.collector_number&&card.collector_number!==id.collector_number)return false;
 return normalize(card.name)===normalize(id.name)||card.card_faces?.some(f=>normalize(f.name)===normalize(id.name));
}
export function facesFor(card){return card.card_faces?.length?card.card_faces.map((face,i)=>({...face,parentName:card.name,faceIndex:i,faceCount:card.card_faces.length,layout:card.layout})): [{...card,faceCount:1}];}
export function textureFor(face){
 const colors=face.colors||[];
 if((face.type_line||'').includes('Land'))return 'Land';
 if(colors.length>1)return 'Gold';
 if(colors.length===1)return colors[0];
 return (face.type_line||'').includes('Artifact')?'Artifact':'Colourless';
}
export function defaultCrops(face,card,margin=1){
 const old=card.frame==='1993'||card.frame==='1997';
 const crops={name:{x:4.7,y:3.9,w:90.6,h:5.6,enabled:true},type:{x:4.7,y:56,w:90.6,h:5.8,enabled:true},rules:{x:5.2,y:62.1,w:89.5,h:face.power!==undefined?27:30.8,enabled:true},stats:{x:77.8,y:89.2,w:18.1,h:5.8,enabled:face.power!==undefined||face.loyalty!==undefined||face.defense!==undefined}};
 if(old){crops.name={x:5,y:4,w:90,h:5.5,enabled:true};crops.type={x:5,y:54,w:90,h:5.5,enabled:true};crops.rules={x:5,y:60,w:90,h:30,enabled:true};crops.stats={x:78,y:91,w:17,h:4.5,enabled:face.power!==undefined};}
 if(face.loyalty!==undefined)crops.stats={x:83,y:87,w:12,h:7.5,enabled:true};
 return Object.fromEntries(Object.entries(crops).map(([key,crop])=>[key,adjustCropMargin(crop,pieceMargins(margin,key))]));
}
// A number is the earlier equal-margin format; an object controls each edge.
export function marginSides(value=1){
 const source=typeof value==='number'?{top:value,right:value,bottom:value,left:value}:value||{};
 return Object.fromEntries(['top','right','bottom','left'].map(side=>[side,Math.max(-3,Math.min(3,Number(source[side])||0))]));
}
// Older settings and saved crops used one margin for every piece.
export function pieceMargins(value,piece){return marginSides(value&&typeof value==='object'&&piece in value?value[piece]:value);}
// Expand the source rectangle, retaining the same physical image scale.
export function adjustCropMargin(crop,value){
 const mm=marginSides(value),left=mm.left*100/63,right=mm.right*100/63,top=mm.top*100/88,bottom=mm.bottom*100/88;
 const x=Math.max(0,crop.x-left),y=Math.max(0,crop.y-top);
 const edgeX=Math.min(100,crop.x+crop.w+right),edgeY=Math.min(100,crop.y+crop.h+bottom);
 return clampCrop({...crop,x,y,w:edgeX-x,h:edgeY-y});
}
export function cropsAtMargin(saved,face,card,margin=1){
 if(!saved)return defaultCrops(face,card,margin);
 // Older saved rectangles were edited at the original 1 mm default.
 const crops=saved.crops||saved;
 return Object.fromEntries(Object.entries(crops).map(([key,crop])=>{
  const reference=pieceMargins(saved.crops?saved.margin:1,key),desired=pieceMargins(margin,key);
  const change=Object.fromEntries(Object.keys(desired).map(side=>[side,desired[side]-reference[side]]));
  return [key,adjustCropMargin(crop,change)];
 }));
}
export function clampCrop(crop){
 const x=Math.max(0,Math.min(99,Number(crop.x)||0)),y=Math.max(0,Math.min(99,Number(crop.y)||0));
 return {...crop,x,y,w:Math.max(1,Math.min(100-x,Number(crop.w)||1)),h:Math.max(1,Math.min(100-y,Number(crop.h)||1))};
}

export function printingTarget(value){
 const input=String(value).trim(),date=/^\d{4}$/.test(input)?`${input}-07-01`:input;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return null;
 const time=Date.parse(date+'T00:00:00Z');
 return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===date?date:null;
}
export function chooseDatedPrinting(cards,mode,target){
 const dated=cards.filter(c=>c&&printingTarget(c.released_at));
 const targetTime=Date.parse(target+'T00:00:00Z');
 return dated.sort((a,b)=>{
  const at=Date.parse(a.released_at+'T00:00:00Z'),bt=Date.parse(b.released_at+'T00:00:00Z');
  const comparison=mode==='newest'?bt-at:mode==='oldest'?at-bt:Math.abs(at-targetTime)-Math.abs(bt-targetTime)||at-bt;
  return comparison||String(a.id).localeCompare(String(b.id));
 })[0]||null;
}
