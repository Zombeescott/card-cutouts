import test from 'node:test';
import assert from 'node:assert/strict';
import {mapConcurrent,requestPacer} from '../dist/printing-lookup.js';

test('deck searches overlap within a fixed concurrency limit and return in deck order',async()=>{
 const controller=new AbortController(),progress=[];let active=0,peak=0;
 const results=await mapConcurrent(Array.from({length:10},(_,i)=>i),4,controller,async item=>{
  active++;peak=Math.max(peak,active);
  await new Promise(resolve=>setTimeout(resolve,(item%3+1)*5));
  active--;return item*2;
 },(done,total)=>progress.push([done,total]));
 assert.equal(peak,4);
 assert.deepEqual(results,Array.from({length:10},(_,i)=>i*2));
 assert.deepEqual(progress.map(([done])=>done),Array.from({length:10},(_,i)=>i+1));
 assert(progress.every(([,total])=>total===10));
});

test('cancel interrupts queued requests before they start',async()=>{
 const controller=new AbortController(),pace=requestPacer(1000);
 await pace(controller.signal);
 const waiting=pace(controller.signal);
 controller.abort();
 await assert.rejects(waiting,{name:'AbortError'});
});
