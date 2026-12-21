const mixReleases=['V3.0','V2.0']
﻿const jobs=new Map()
async function receive(id,pack){
 const job=jobs.get(id)
 if(!job)return
 try{
  const buffers=[]
  for(const text of pack){
   const bin=atob(text),bytes=new Uint8Array(bin.length)
   for(let j=0;j<bin.length;j++)bytes[j]=bin.charCodeAt(j)
   buffers.push(await job.ctx.decodeAudioData(bytes.buffer))
  }
  if(buffers.length!==4||buffers.some(b=>b.numberOfChannels!==2||Math.abs(b.duration-[15,23][id])>.01))throw Error('Invalid audio')
  job.resolve(buffers)
 }catch(e){job.reject(e)}
}
function loadMixes(ctx,id){
 if(jobs.has(id))return jobs.get(id).promise
 const job={ctx}
 jobs.set(id,job)
 job.promise=new Promise((resolve,reject)=>{
  job.resolve=resolve;job.reject=reject
  const tag=document.createElement('script')
  tag.src='audio/'+id+'.js?v='+(id===0?30:20)
  tag.onerror=reject
  tag.onload=()=>tag.remove()
  document.head.append(tag)
 }).catch(e=>{jobs.delete(id);throw e})
 return job.promise
}
