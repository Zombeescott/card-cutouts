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
