import { saves } from './core.mjs'
const $=id=>document.getElementById(id)
const paths={
  home:'M3 12 12 4l9 8M5 11v10h5v-6h4v6h5V11',
  play:'M6 3 21 12 6 21Z',
  retry:'M12 1l4 4-4 4M16 5h-4a8 8 0 1 0 8 8',
  share:'M12 15V2m-4 4 4-4 4 4M8 9H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V10a1 1 0 0 0-1-1h-3',
  settings:'M3 6h5m4 0h9M3 12h10m4 0h4M3 18h3m4 0h11M8 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M13 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  gem:'M1 8 5 2h14l4 6-11 14ZM1 8l11 1 11-1M12 2 6 8l6 14 6-14ZM12 2v20',
  check:'M4 13l5 5L20 6'
}
const icon=name=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`
const crown=`<svg viewBox="0 0 32 30" aria-hidden="true"><path d="M3 12Q13 25 16 3Q19 25 29 12L26 29H6Z"/><circle cx="3" cy="11" r="2.7"/><circle cx="16" cy="3" r="2.7"/><circle cx="29" cy="11" r="2.7"/></svg>`
let best={pct:0,gems:0,stars:[]}
try{Object.assign(best,JSON.parse(localStorage.getItem('line.best.v1')))}catch{}
export function screenPanel(state,run,duration,buttons,mode,title){
  const menu=state==='menu',done=state==='done',error=title==='音乐未能启动'
  const pct=done?100:Math.min(99,Math.floor(run.t/duration*100))
  const result={pct,gems:run.diamonds.length,stars:run.collected.filter(g=>!run.spent.includes(g))}
  if(mode==='play'&&(done||state==='dead')){
    const points=s=>s.pct*100+s.stars.length*11+s.gems
    if(points(result)>points(best)){
      best=result
      try{localStorage.setItem('line.best.v1',JSON.stringify(best))}catch{}
    }
  }
  const score=menu?best:result
  const panel=$('panel')
  panel.hidden=false
  panel.dataset.state=state
  panel.inert=false
  $('title').textContent=error?title:state==='paused'?'暂停':'无只因生还'
  $('score').hidden=error
  $('crowns').innerHTML=[0,1,2].map(i=>`<span class="${score.stars.includes(i)?'lit':''}">${crown}</span>`).join('')
  $('crowns').setAttribute('aria-label',score.stars.length+' / 3')
  $('percent').textContent=score.pct+'%'
  $('fill').style.width=score.pct+'%'
  $('track').querySelectorAll('i').forEach(i=>i.remove())
  for(const t of saves){
    const mark=document.createElement('i')
    mark.style.left=100*t/duration+'%'
    $('track').append(mark)
  }
  $('gems').innerHTML=icon('gem')+score.gems+'/10'
  $('perfect').hidden=!(done&&score.gems===10&&score.stars.length===3)
  const actions=$('actions')
  actions.replaceChildren()
  const add=(label,key,fn,cls='')=>{
    if(!fn)return
    const b=document.createElement('button')
    b.className=cls
    b.setAttribute('aria-label',label)
    b.title=label
    b.innerHTML=key?icon(key):label
    b.onclick=fn
    actions.append(b)
    return b
  }
  const handlers=Object.fromEntries(buttons)
  if(menu){
    add('轻触开始','',handlers['轻触开始'],'start')
    add('设置','settings',()=>$('settings').showModal(),'settings')
    return
  }
  add('返回','home',handlers['返回'])
  const resume=handlers['皇冠复活']||handlers['继续']
  if(resume){
    add(handlers['皇冠复活']?'皇冠复活':'继续','play',resume,'wide').prepend(handlers['皇冠复活']?'复活':'继续')
    add('重试','retry',handlers['重试'])
  }else{
    add('重试',done?'play':'retry',handlers['重试'],'wide')
    if(!error)add('分享','share',async e=>{
      const b=e.currentTarget,text=`无只因生还 ${pct}% ♦ ${score.gems}/10 ♛ ${score.stars.length}/3`
      try{
        if(navigator.share)await navigator.share({text,url:location.href})
        else await navigator.clipboard.writeText(text+' '+location.href)
        b.innerHTML=icon('check')
        setTimeout(()=>b.innerHTML=icon('share'),1300)
      }catch(err){if(err.name!=='AbortError')prompt('分享',text+' '+location.href)}
    })
  }
}
