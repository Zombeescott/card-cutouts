import test from 'node:test';import assert from 'node:assert/strict';import {parseDeck,cardLookupURL,matches,facesFor} from '../dist/core.js';
test('Arena, plain text, quantities, and sideboards',()=>{const e=parseDeck('Deck\n4 Llanowar Elves (M19) 314\n2x Sol Ring\nCommander\nAtraxa, Praetors\' Voice\nSideboard\n1 Negate');assert.equal(e.length,3);assert.deepEqual(e[0].identifier,{name:'Llanowar Elves',set:'m19',collector_number:'314'});assert.equal(e[1].quantity,2);assert.equal(parseDeck('1 Sol Ring\nSB: 2 Negate',true).length,2);});
test('quantities and unsafe markup remain data',()=>{assert.throws(()=>parseDeck('0 Sol Ring'));assert.throws(()=>parseDeck('601 Sol Ring'));assert.equal(parseDeck('1 <img src=x>')[0].identifier.name,'<img src=x>');assert.equal(parseDeck('1 Wear // Tear')[0].identifier.name,'Wear // Tear');});
test('printing selection and multi-face matching preserve both faces',()=>{const c={name:'Delver of Secrets // Insectile Aberration',set:'isd',collector_number:'51',card_faces:[{name:'Delver of Secrets'},{name:'Insectile Aberration'}]};assert(matches(c,{name:'Delver of Secrets'}));assert(!matches(c,{name:'Delver of Secrets',set:'abc'}));assert.equal(facesFor(c).length,2);assert.equal(facesFor(c)[1].faceIndex,1);});
test('foil marker, bracket set, and numbered printing are parsed',()=>{assert.deepEqual(parseDeck('1 Sol Ring [CMM] 410 *F*')[0].identifier,{name:'Sol Ring',set:'cmm',collector_number:'410'});assert.deepEqual(parseDeck('1 Sol Ring (CMM) #396')[0].identifier,{name:'Sol Ring',set:'cmm',collector_number:'396'});assert.deepEqual(parseDeck('1 Sol Ring # side note')[0].identifier,{name:'Sol Ring'});});
test('individual lookup retains exact printing choices',()=>{assert.equal(cardLookupURL({name:'Sol Ring',set:'cmm',collector_number:'396'}),'https://api.scryfall.com/cards/cmm/396');assert.equal(cardLookupURL({name:'Llanowar Elves',set:'m19'}),'https://api.scryfall.com/cards/named?exact=Llanowar+Elves&set=m19');assert.equal(cardLookupURL({name:'Bonecrusher Giant // Stomp'}),'https://api.scryfall.com/cards/named?exact=Bonecrusher+Giant');});
import {textureFor,defaultCrops,clampCrop} from '../dist/core.js';
test('textures use each face color and distinguish land, artifact, and multicolor',()=>{assert.equal(textureFor({colors:['G'],type_line:'Creature'}),'G');assert.equal(textureFor({colors:['W','B'],type_line:'Creature'}),'Gold');assert.equal(textureFor({colors:[],type_line:'Artifact'}),'Artifact');assert.equal(textureFor({colors:[],type_line:'Land'}),'Land');assert.equal(textureFor({colors:[],type_line:'Creature'}),'Colourless');});
test('crop rectangles stay inside the image and stats follow face data',()=>{assert.deepEqual(clampCrop({x:98,y:98,w:30,h:30,enabled:true}),{x:98,y:98,w:2,h:2,enabled:true});assert.equal(defaultCrops({power:'2'},{}).stats.enabled,true);assert.equal(defaultCrops({type_line:'Instant'},{}).stats.enabled,false);const loyalty=defaultCrops({loyalty:'4'},{}).stats;assert(loyalty.x<83 && loyalty.x+loyalty.w>95);});
import {cropsAtMargin,adjustCropMargin} from '../dist/core.js';
test('global margins add physical room without changing the image scale',()=>{
 const face={power:'2'},base=defaultCrops(face,{},0),roomy=defaultCrops(face,{},2);
 for(const key of Object.keys(base)){assert(Math.abs((roomy[key].w-base[key].w)*63/100-4)<1e-9);assert(Math.abs((roomy[key].h-base[key].h)*88/100-4)<1e-9);}
 const edge=adjustCropMargin({x:1,y:1,w:98,h:98,enabled:true},3);assert.deepEqual(edge,{x:0,y:0,w:100,h:100,enabled:true});
});
test('saved custom crops retain their position and do not accumulate margin changes',()=>{
 const legacy={name:{x:10,y:10,w:70,h:8,enabled:true}};
 assert.deepEqual(cropsAtMargin(legacy,{}, {},1),legacy);
 const expanded=cropsAtMargin(legacy,{}, {},2),saved={crops:expanded,margin:2};
 assert.deepEqual(cropsAtMargin(saved,{}, {},2),expanded);
 const restored=cropsAtMargin(saved,{}, {},1).name;
 for(const key of ['x','y','w','h'])assert(Math.abs(restored[key]-legacy.name[key])<1e-9);
 assert.equal(cropsAtMargin(saved,{}, {},3).name.enabled,true);
});
import {printingTarget,chooseDatedPrinting} from '../dist/core.js';
test('printing dates accept years and real calendar dates',()=>{
 assert.equal(printingTarget('2000'),'2000-07-01');assert.equal(printingTarget('2000-02-29'),'2000-02-29');assert.equal(printingTarget('2001-02-29'),null);assert.equal(printingTarget('2000-13-01'),null);assert.equal(printingTarget(''),null);
});
test('printing selection compares both sides, exact dates, ties and missing sides',()=>{
 const older={id:'a',released_at:'1999-12-31'},newer={id:'b',released_at:'2000-01-02'},latest={id:'c',released_at:'2020-01-01'};
 assert.equal(chooseDatedPrinting([older,newer,latest],'newest'),latest);
 assert.equal(chooseDatedPrinting([latest,newer,older],'oldest'),older);
 assert.equal(chooseDatedPrinting([newer,older],'closest','2000-01-01'),older);
 assert.equal(chooseDatedPrinting([older,newer],'closest','2000-01-02'),newer);
 assert.equal(chooseDatedPrinting([older,newer],'closest','2000-01-03'),newer);
 assert.equal(chooseDatedPrinting([null,latest],'closest','2000-07-01'),latest);
 assert.equal(chooseDatedPrinting([older,null],'closest','2000-07-01'),older);
 assert.equal(chooseDatedPrinting([null,null],'closest','2000-07-01'),null);
});

test('each side changes only its corresponding crop boundary',()=>{
 const crop={x:10,y:20,w:40,h:30,enabled:true},base=adjustCropMargin(crop,0);
 const top=adjustCropMargin(crop,{top:2,right:0,bottom:0,left:0});
 assert.equal(top.x,base.x);assert.equal(top.w,base.w);assert(top.y<base.y);assert.equal(top.y+top.h,base.y+base.h);
 const right=adjustCropMargin(crop,{top:0,right:2,bottom:0,left:0});
 assert.equal(right.x,base.x);assert(right.w>base.w);assert.equal(right.y,base.y);assert.equal(right.h,base.h);
 const bottom=adjustCropMargin(crop,{top:0,right:0,bottom:2,left:0});
 assert.equal(bottom.y,base.y);assert(bottom.h>base.h);assert.equal(bottom.x,base.x);
 const left=adjustCropMargin(crop,{top:0,right:0,bottom:0,left:2});
 assert(left.x<base.x);assert.equal(left.x+left.w,base.x+base.w);assert.equal(left.y,base.y);
 const saved={crops:{name:adjustCropMargin(crop,{top:1,right:2,bottom:1,left:0})},margin:{top:1,right:2,bottom:1,left:0}};
 assert.deepEqual(cropsAtMargin(saved,{}, {},{top:1,right:2,bottom:1,left:0}).name,saved.crops.name);
 assert.deepEqual(cropsAtMargin(saved,{}, {},{top:2,right:2,bottom:1,left:0}).name,adjustCropMargin(saved.crops.name,{top:1,right:0,bottom:0,left:0}));
});

test('piece margins change only the selected crop and preserve saved legacy margins',()=>{
 const face={power:'2'},base=defaultCrops(face,{},1),perPiece={name:{top:1,right:1,bottom:1,left:2},type:{top:1,right:1,bottom:1,left:1},rules:{top:1,right:1,bottom:1,left:1},stats:{top:1,right:1,bottom:1,left:1}};
 const changed=defaultCrops(face,{},perPiece);
 assert(changed.name.x<base.name.x);
 for(const piece of ['type','rules','stats'])assert.deepEqual(changed[piece],base[piece]);
 const saved={crops:base,margin:{top:1,right:1,bottom:1,left:1}};
 const adjusted=cropsAtMargin(saved,face,{},perPiece);
 for(const piece of Object.keys(changed))for(const edge of ['x','y','w','h'])assert(Math.abs(adjusted[piece][edge]-changed[piece][edge])<1e-10);
 assert.deepEqual(cropsAtMargin({crops:changed,margin:perPiece},face,{},perPiece),changed);
});
