const $=id=>document.getElementById(id),ctx=new AudioContext()
const versions=[
 ['Original','原版・等響度對照','#c9d6d5'],
 ['A · Drive','鼓點與撥弦起音','#ffb889'],
 ['B · Focus','人聲與伴奏分離','#a5eabd'],
 ['C · Stage','左右定位與空間層次','#9dc4ff'],
 ['D · MixFix','6-Stem AI 重混與修復','#d8b4fe']
]
const cf=[[8.82,10.83,11.08,11.01,12.56],[9.52,12.05,12,12.1,12.51]]
let song=0,index=0,data=null,src=null,epoch=0,start=0,offset=0,region=null,loop=true,sync=false
const duration=()=>song?23:15
const time=t=>'0:'+String(Math.floor(t)).padStart(2,'0')
function current(){
 if(!src)return offset
 const t=Math.max(0,ctx.currentTime-start)
 if(region!==null)return region+((t-region+3)%3)
 return loop?t%duration():Math.min(t,duration())
}
function stop(){

 if(src){
  offset=current()
  src.onended=null
  src.stop();src.disconnect();src=null
 }
}
function begin(){
 if(!data)return
 if(ctx.state!=='running')ctx.resume()
 if(offset>=duration()-.001)offset=region??0
 const node=ctx.createBufferSource()
 node.buffer=data[index];node.loop=loop||region!==null
 if(region!==null){node.loopStart=region;node.loopEnd=region+3}
 node.connect(ctx.destination)
 const now=ctx.currentTime
 node.start(now,offset)
 src=node;start=now-offset
 node.onended=()=>{if(src===node){src=null;offset=region??0;refresh()}}
}
function select(i){
 if(!data)return
 const same=i===index,was=!!src
 stop()
 if(!same&&!sync)offset=region??0
 index=i
 if(!same||!was)begin()
 refresh()
}
function seek(t){
 const was=!!src;stop()
 offset=t
 if(region!==null){
  region=Math.max(0,Math.min(duration()-3,t));offset=region
 }
 if(was)begin()
 refresh()
}
function refresh(){
 const active=(id,v)=>$(id).setAttribute('aria-pressed',String(v))
 active('follow',sync);active('restart',!sync)
 active('region',region!==null);active('loop',loop&&region===null)
 $('region').textContent=region===null?'循環目前 3 秒':'取消區間循環'
 $('readout').textContent=region===null?'':time(region)+' – '+time(region+3)
 document.querySelectorAll('nav button').forEach((b,i)=>b.setAttribute('aria-pressed',song===i))
 tracks.forEach(({row,button,input},i)=>{
  row.classList.toggle('active',index===i)
  button.disabled=input.disabled=!data
  button.querySelector('.icon').textContent=src&&index===i?'Ⅱ':'▶'
  button.setAttribute('aria-label',(src&&index===i?'暫停 ':'播放 ')+versions[i][0])
  row.querySelector('small').textContent='CF '+cf[song][i].toFixed(2)+' dB'
  input.max=duration()
 })
 if(data)$('status').textContent=(src?'正在播放　':'已選擇　')+versions[index][0]
}
function waveform(buf){
 const count=450,arr=new Float32Array(count),l=buf.getChannelData(0),r=buf.getChannelData(1)
 for(let j=0;j<l.length;j++){
  const k=Math.floor(count*j/l.length)
  arr[k]=Math.max(arr[k],Math.abs(l[j]),Math.abs(r[j]))
 }
 return arr
}
const tracks=versions.map(([name,desc,color],i)=>{
 const row=document.createElement('article')
 row.className='track';row.style.setProperty('--ink',color)
 row.innerHTML='<button><span class="icon"></span><span><strong>'+name+'</strong><span class="desc">'+desc+'</span></span></button><div class="wave"><canvas width="1350" height="140"></canvas><input type="range" min="0" step="0.01" aria-label="'+name+' 位置"></div><div class="stats"><time></time><small></small></div>'
 $('list').append(row)
 const button=row.querySelector('button'),input=row.querySelector('input'),clock=row.querySelector('time')
 button.onclick=()=>select(i)
 input.oninput=()=>{index=i;seek(+input.value)}
 const pen=row.querySelector('canvas').getContext('2d')
 let last=''
 return {row,button,input,draw(t){
  const key=[song,index,Math.floor(t*90),region,!!data].join('/')
  if(key===last)return
  last=key
  input.value=t;clock.textContent=time(t)+' / '+time(duration())
  pen.clearRect(0,0,1350,140)
  if(!data)return
  const px=1350/duration()
  if(region!==null){pen.fillStyle=color+'32';pen.fillRect(px*region,0,px*3,140)}
  const bars=tracks[i].bars
  for(let j=0;j<450;j++){
   const height=Math.max(1,bars[j]*79)
   pen.fillStyle=color+(index===i?(j*3<t*px?'ff':'b0'):'69')
   pen.fillRect(j*3,70-height,2,2*height)
  }
  pen.fillStyle=index===i?'#fff':'#e5efef77'
  pen.fillRect(px*t,0,4,140)
 }}
})
async function loadSong(i){
 const ticket=++epoch
 stop();song=i;$('release').textContent=mixReleases[song]+' 逐軌重製';offset=0;region=null;data=null
 refresh();$('status').textContent='載入五個無損版本中…'
 try{
  const buffers=await loadMixes(ctx,i)
  if(ticket!==epoch)return
  tracks.forEach((track,k)=>track.bars=waveform(buffers[k]))
  data=buffers;refresh()
 }catch(e){if(ticket===epoch)$('status').textContent='載入失敗，請再點一次曲名。'}
}
document.querySelectorAll('nav button').forEach((el,i)=>el.onclick=()=>loadSong(i))
$('restart').onclick=()=>{sync=false;refresh()}
$('follow').onclick=()=>{sync=true;refresh()}
$('region').onclick=()=>{
 const was=!!src;stop()
 if(region===null){region=Math.max(0,Math.min(duration()-3,offset));offset=region}
 else region=null
 if(was)begin()
 refresh()
}
$('loop').onclick=()=>{
 const was=!!src;stop()
 loop=region!==null||!loop;region=null
 if(was)begin()
 refresh()
}
document.addEventListener('keydown',e=>{
 if(e.altKey||e.metaKey||e.ctrlKey||e.repeat||!data)return
 if(e.code==='Space'){e.preventDefault();select(index)}
 if(/^[1-5]$/.test(e.key))select(+e.key-1)
 if(e.code==='KeyL')$('region').click()
})
function frame(){
 const pos=current()
 tracks.forEach((track,i)=>track.draw(sync||region!==null||index===i?pos:0))
 requestAnimationFrame(frame)
}
loadSong(0);frame()

