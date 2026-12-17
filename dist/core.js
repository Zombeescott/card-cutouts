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
  line=line.replace(/\s+\*[A-Za-z]+\*\s*$/,'').replace(/\s+#[^\n]*$/,'').trim();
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
export function defaultCrops(face,card){
 const old=card.frame==='1993'||card.frame==='1997';
 const crops={name:{x:4.7,y:3.9,w:90.6,h:5.6,enabled:true},type:{x:4.7,y:56,w:90.6,h:5.8,enabled:true},rules:{x:5.2,y:62.1,w:89.5,h:face.power!==undefined?27:30.8,enabled:true},stats:{x:77.8,y:89.2,w:18.1,h:5.8,enabled:face.power!==undefined||face.loyalty!==undefined||face.defense!==undefined}};
 if(old){crops.name={x:5,y:4,w:90,h:5.5,enabled:true};crops.type={x:5,y:54,w:90,h:5.5,enabled:true};crops.rules={x:5,y:60,w:90,h:30,enabled:true};crops.stats={x:78,y:91,w:17,h:4.5,enabled:face.power!==undefined};}
 if(face.loyalty!==undefined)crops.stats={x:83,y:87,w:12,h:7.5,enabled:true};
 // One millimetre of surrounding image on each edge, at 100% scale.
 // Expand the crop rather than enlarging the lettering or adding blank paper.
 const horizontal=100/63,vertical=100/88;
 return Object.fromEntries(Object.entries(crops).map(([key,crop])=>[key,clampCrop({
  ...crop,x:crop.x-horizontal,y:crop.y-vertical,
  w:crop.w+2*horizontal,h:crop.h+2*vertical
 })]));
}
export function clampCrop(crop){
 const x=Math.max(0,Math.min(99,Number(crop.x)||0)),y=Math.max(0,Math.min(99,Number(crop.y)||0));
 return {...crop,x,y,w:Math.max(1,Math.min(95,100-x,Number(crop.w)||1)),h:Math.max(1,Math.min(100-y,Number(crop.h)||1))};
}
