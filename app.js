const $=id=>document.getElementById(id),letters='ABCD',titles=['原版','V1.0 Punch','V1.0 Remix','V1.0 Space']
const songs=[['Song I am.','Roselia',15],['季路','Aimer',23]]
function fresh(){
 const order=[0,1,2,3]
 for(let i=3;i>0;i--){let j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
 return {order,heard:new Set(),fav:-1,guess:-1,selected:0}
}
const ctx=new AudioContext(),cache=[],pending=[]
let states=songs.map(fresh),id=0,playing=false,loop=true,start=0,pos=0,source=null,audibleAt=0,serial=0,request=0
const state=()=>states[id],lengthSec=()=>songs[id][2]
const clock=n=>'0:'+String(Math.floor(n)).padStart(2,'0')
function position(){
 if(!playing||ctx.currentTime<audibleAt)return pos
 return Math.max(0,ctx.currentTime-start)%lengthSec()
}
function stop(reset=false){
 if(playing)pos=position()
 playing=false
 request++
 if(source){
  source.onended=null
  source.stop()
  source.disconnect()
  source=null
 }
 if(reset)pos=0
 update()
}
function startAudio(delay=0){
 stop()
 if(pos>=lengthSec()-.005)pos=0
 const s=ctx.createBufferSource()
 s.buffer=cache[id][state().order[state().selected]]
 s.loop=loop
 s.connect(ctx.destination)
 const when=ctx.currentTime+delay
 audibleAt=when
 start=when-pos
 s.start(when,pos)
 source=s
 playing=true
 s.onended=()=>{if(source===s)stop(true)}
 update()
}
function update(){
 const a=state()
 for(const key of ['fav','guess']){
 Array.from($(key).children).forEach((b,i)=>b.setAttribute('aria-pressed',(key==='versions'?a.selected:a[key])===i))
 }

 rows.forEach(({row,b},i)=>{
 const active=i===a.selected
 row.classList.toggle('active',active)
 row.classList.toggle('live',active&&playing)
 b.setAttribute('aria-pressed',active)
 b.setAttribute('aria-label',(active&&playing?'暫停 ':'播放 ')+letters[i])
 })
 const count=a.heard.size
 $('hint').textContent=count<4?'請試聽四版（'+count+'/4）':a.fav<0||a.guess<0?'請回答兩題':'已完成 ✓'
 $('next').disabled=count<4||a.fav<0||a.guess<0
}
function tick(){
 const t=position()
 rows.forEach(({slider,time},i)=>{
 if(i===state().selected)slider.value=t
 time.textContent=clock(+slider.value)+' / '+clock(lengthSec())
 })
 const a=state()
 const audible=playing&&ctx.state==='running'&&ctx.currentTime>=audibleAt
 const label=(playing?(audible?'正在播放 ':'切換至 '):'已選擇 ')+letters[a.selected]
 if($('now').textContent!==label)$('now').textContent=label
 if(audible&&!a.heard.has(a.selected)){a.heard.add(a.selected);update()}
 requestAnimationFrame(tick)
}
function choose(i){
 const wasPlaying=playing
 stop()
 rows[state().selected].slider.value=pos
 if(!wasPlaying)pos=0
 state().selected=i
 update()
}
for(const key of ['fav','guess'])Array.from(letters).forEach((letter,i)=>{
 const b=document.createElement('button');b.textContent=letter
 b.onclick=()=>{state()[key]=i;update()}
 $(key).append(b)
})
function load(i){
 if(!pending[i])pending[i]=new Promise((resolve,reject)=>{
 const s=document.createElement('script')
 window.receive=async(k,pack)=>{
 try{
 const data=await Promise.all(pack.map(text=>ctx.decodeAudioData(Uint8Array.from(atob(text),x=>x.charCodeAt(0)).buffer)))
 cache[k]=data;resolve()
 }catch(e){reject(e)}
 }
 s.src='audio/'+i+'.js';s.onerror=reject;document.head.append(s)
 }).catch(e=>{pending[i]=null;throw e})
 return pending[i]
}
async function show(){
 const ticket=++serial
 stop(true)
 $('song').textContent=songs[id][0];$('artist').textContent=songs[id][1]
 $('deck').classList.toggle('alt',id===1)
 $('step').textContent='TRACK 0'+(id+1)+'   /   02'
 rows.forEach(({slider})=>{slider.max=lengthSec();slider.value=0});$('back').hidden=!id
 $('next').textContent=id?'揭曉結果 →':'下一首 →'
 $('status').textContent='載入無損音訊中…'
 rows.forEach(({b,slider})=>b.disabled=slider.disabled=true)
 update()
 try{
 await load(id)
 if(ticket!==serial)return
 $('status').textContent='點字母切換，拖曳調整進度'
 rows.forEach(({b,slider})=>b.disabled=slider.disabled=false)
 }catch(e){if(ticket===serial)$('status').innerHTML='無法載入，請用新版瀏覽器 <button onclick="show()">重試</button>'}
}
async function play(delay=0){
 if(playing){stop();return}
 if(!cache[id])return
 const token=++request
 if(ctx.state!=='running')await ctx.resume()
 if(token===request)startAudio(delay)
}
const rows=Array.from(letters,(letter,i)=>{
 const row=document.createElement('div')
 row.className='track'
 row.innerHTML='<button>'+letter+'</button><input type="range" min="0" step=".01" value="0" aria-label="'+letter+' 播放位置"><time></time>'
 const [b,slider,time]=row.children
 b.onclick=()=>{
 if(i===state().selected)return play()
 const mode=playing?$('mode').value:'direct'
 choose(i)
 if(mode==='repeat')pos=Math.max(0,pos-3)
 play(mode==='direct'?0:.2)
 }
 slider.oninput=()=>{
 const value=Number(slider.value),resume=playing
 if(i!==state().selected)choose(i)
 stop();pos=value
 if(resume)startAudio()
 }
 $('versions').append(row)
 return {row,b,slider,time}
})
$('loop').onclick=()=>{loop=!loop;$('loop').setAttribute('aria-pressed',loop);$('loop').textContent='↻ 循環'+(loop?'開啟':'關閉');if(playing)startAudio()}

$('back').onclick=()=>{id=0;show()}
$('next').onclick=()=>{
 if(!id){id=1;show();window.scrollTo(0,0);return}
 stop(true);$('test').hidden=true;$('results').hidden=false
 const score=states.filter(a=>a.order[a.guess]===0).length
 $('results').innerHTML='<h1>你猜中了 '+score+' / 2 首原版</h1><p>喜好沒有標準答案。以下是你這次聽到的排列。</p>'+states.map((a,i)=>
 '<div class="result"><h2>'+songs[i][0]+'</h2><p>'+songs[i][1]+'　·　'+(a.order[a.guess]===0?'猜對了':'原版是 '+letters[a.order.indexOf(0)])+'</p>'+a.order.map((k,j)=>'<div class="row"><b>'+letters[j]+'　'+titles[k]+'</b><span class="tag">'+[a.fav===j?'♥ 最喜歡':'',a.guess===j?'猜為原版':''].filter(Boolean).join(' · ')+'</span></div>').join('')+'</div>'
 ).join('')+'<button class="primary" id="again">重新洗牌再聽</button>'
 $('again').onclick=()=>{states=songs.map(fresh);id=0;$('test').hidden=false;$('results').hidden=true;show();window.scrollTo(0,0)}
 window.scrollTo(0,0)
}
tick();show()
