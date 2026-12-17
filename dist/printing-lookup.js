export function requestPacer(intervalMs=125){
 let nextStart=0;
 return async signal=>{
  signal.throwIfAborted();
  const now=Date.now(),start=Math.max(now,nextStart);nextStart=start+intervalMs;
  if(start>now)await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>{signal.removeEventListener('abort',onAbort);resolve();},start-now);
   const onAbort=()=>{clearTimeout(timer);reject(signal.reason);};
   signal.addEventListener('abort',onAbort,{once:true});
  });
  signal.throwIfAborted();
 };
}

export async function mapConcurrent(items,limit,controller,work,onProgress=()=>{}){
 const results=new Array(items.length);let next=0,completed=0,failure;
 const run=async()=>{
  while(next<items.length&&!controller.signal.aborted){
   const index=next++;
   try{
    const result=await work(items[index],controller.signal,index);
    controller.signal.throwIfAborted();
    results[index]=result;onProgress(++completed,items.length,items[index]);
   }catch(error){if(!failure)failure=error;controller.abort();return;}
  }
 };
 await Promise.all(Array.from({length:Math.min(Math.max(1,limit),items.length)},run));
 if(failure)throw failure;
 controller.signal.throwIfAborted();
 return results;
}
