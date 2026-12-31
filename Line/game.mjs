import { chart, Run } from './core.mjs'
import { view, acts } from './view.mjs?v=1231b'
const $ = (id) => document.getElementById(id)
let ctx, pendingDeath = 0
const historyFrames = []
let audio,
  source,
  gain,
  origin,
  position,
  run,
  mode = 'play',
  state = 'menu',
  rate = 1,
  practice = false,
  begin = 0
const map = chart(await (await fetch('chart.txt')).text()),
  draw = view(map)
run = new Run(map)
acts.forEach(([t, name]) =>
  $('chapter').add(new Option(t ? name : '从头开始', t)),
)
import { screenPanel } from './menu.mjs?v=1231c'
function panel(title, buttons) {
  screenPanel(state,run,audio.duration,buttons,mode,title)
}
for(const id of ['auto','film','practice']) $(id).onclick=()=>{
  $('settings').close()
  start(id)
}
function stop(fade=0) {
  if(!source)return
  const now=ctx.currentTime
  if(fade){
    gain.gain.setValueAtTime(1,now)
    gain.gain.linearRampToValueAtTime(0,now+fade)
  }
  source.stop(now+fade)
  source=null
}
function waitForLaunch(){
  state='ready'
  pendingDeath=0
  const overlay=$('panel')
  overlay.inert=true
  document.activeElement?.blur()
  render()
  overlay.animate([{opacity:1},{opacity:0}],{duration:850,easing:'ease-in-out'}).onfinish=()=>{
    if(['ready','starting','running'].includes(state))overlay.hidden=true
  }
}
function menu() {
  stop()
  state = 'menu'
  run = new Run(map)
  render()
  panel('无只因生还',[['轻触开始',()=>start('play')]])
}
function start(m) {
  mode = m
  practice = m === 'practice'
  begin = practice ? +$('chapter').value : 0
  rate = practice ? +$('rate').value : 1
  run = new Run(map, begin)
  waitForLaunch()
}
async function resume() {
  if (state === 'starting') return
  stop()
  state = 'starting'
  try {
    try {
      if (navigator.audioSession) navigator.audioSession.type = 'playback'
    } catch {}
    if (!ctx || ctx.state === 'closed') ctx = new AudioContext({ latencyHint: 'interactive' })
    await ctx.resume()
    if (ctx.state !== 'running') throw Error(ctx.state)
  } catch {
    state = 'paused'
    panel('音乐未能启动', [['重试', () => resume()], ['返回', menu]])
    return
  }
  historyFrames.length = 0
  pendingDeath = 0
  state = 'running'
  position = run.t
  origin = ctx.currentTime
  source = ctx.createBufferSource()
  source.buffer = audio
  source.playbackRate.value = rate
  gain=ctx.createGain()
  source.connect(gain).connect(ctx.destination)
  const shift = Math.max(-0.3, Math.min(0.3, +$('offset').value / 1000))
  source.start(
    origin + Math.max(0, shift - position) / rate,
    Math.max(0, position - shift),
  )
  if(!$('panel').inert) $('panel').hidden=true
}
function pause() {
  if (state === 'paused') return resume()
  if (state !== 'running') return
  state = 'paused'
  stop()
  panel('暂停', [
    ['继续', resume],
    ['重试', () => start(mode)],
    ['返回', menu],
  ])
}
// Save only mutable state. The trail is append-only during play.
function remember() {
  const snapshot = {...run, trailLength:run.trail.length}
  for (const key of ['diamonds','checkpoints','collected']) snapshot[key]=run[key].slice()
  historyFrames.push(snapshot)
  while(historyFrames.length>2 && historyFrames[1].t<run.t-.18) historyFrames.shift()
}
function step(t) {
  if (state !== 'running') return
  const manual = mode==='play' || mode==='practice'
  if(manual && !run.dead && t>run.t) remember()
  run.advance(
    Math.min(audio.duration, t),
    ['auto', 'film'].includes(mode) ? map.times : null,
  )
  // Allow queued pointer events stamped before impact to arrive.
  if(manual && run.dead){
    if(!pendingDeath) pendingDeath=performance.now()+65
    if(performance.now()<pendingDeath)return
  }
  if (run.dead || run.t >= audio.duration) {
    state = run.dead ? 'dead' : 'done'
    stop(run.dead ? 1.45 : 0)
    const buttons = [
      ['重试', () => start(mode)],
      ['返回', menu],
    ]
    if (run.dead && run.checkpoints.length)
      buttons.unshift([
        '皇冠复活',
        () => {
          run = run.revive()
          waitForLaunch()
        },
      ])
    panel(
      run.dead === 'wall' ? '撞上障碍' : run.dead ? '坠落' : '无只因生还',
      buttons,
    )
    if(run.dead){
      const overlay=$('panel')
      overlay.inert=true
      overlay.animate([{backgroundColor:'rgba(29,30,34,0)'},{backgroundColor:'rgba(29,30,34,.76)'}],
        {duration:1350,easing:'ease-in-out'})
      for(const child of overlay.children)child.animate(
        [{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'translateY(0)'}],
        {duration:900,delay:520,easing:'ease-out',fill:'backwards'})
      setTimeout(()=>{if(state==='dead')overlay.inert=false},1420)
    }
  }
}
function sync() {
  step(position + (ctx.currentTime - origin) * rate)
}
function tap(event) {
  if (state !== 'running' || mode==='auto') return
  if (mode === 'film') return pause()
  const age=(performance.now()-event.timeStamp)/1000
  const clock=ctx.currentTime-(age>=0 && age<1 ? age : 0)
  if(clock<origin)return
  const when=position+(clock-origin)*rate
  if(when<run.t){
    const snapshot=historyFrames.findLast(s=>s.t<=when)
    if(snapshot){
      run.trail.length=snapshot.trailLength
      Object.assign(run,snapshot)
      delete run.dead
      pendingDeath=0
    }
  }
  if(run.dead)return
  historyFrames.length=0
  step(Math.max(run.t,when))
  if(state==='running' && !run.dead){
    run.turn()
    historyFrames.length=0
    remember()
  }
}
function active(){
  return !$('settings').open && (state==='running'||state==='ready')
}
// iOS 27 reworked pointer-event suppression (Safari 27 release notes:
// preventDefault() on pointerdown now suppresses compat mouse events per
// pointerId; Safari 27.3 also fixed duplicated pointerdown streams). Around a
// finger lift a synthesized mousedown or duplicate pointerdown can still reach
// these handlers, so drop presses that echo a recent touch lift: mouse events
// stamped within 250 ms of — or before — the last lift, and a re-press of the
// same pointer within 120 ms of its lift.
const lifts=new Map()
let lastTouchLift=-1e9
document.addEventListener('pointerup',e=>{
  if(e.pointerType!=='mouse'){
    lastTouchLift=e.timeStamp
    lifts.set(e.pointerId,e.timeStamp)
    if(lifts.size>8)lifts.delete(lifts.keys().next().value)
  }
},true)
document.addEventListener('touchend',e=>{lastTouchLift=e.timeStamp},true)
function press(e){
  e.preventDefault()
  if(state==='ready')resume()
  else tap(e)
}
// Mouse chords produce mousedown for each button but only one pointerdown.
document.addEventListener('mousedown',e=>{
  if(active() && (e.button===0||e.button===2) && e.timeStamp-lastTouchLift>250)press(e)
},true)
document.addEventListener('pointerdown',e=>{
  if(active() && e.pointerType!=='mouse'){
    const lift=lifts.get(e.pointerId)
    if(lift!==undefined && e.timeStamp-lift<120)return
    e.preventDefault()
    press(e)
  }
},{capture:true,passive:false})
document.addEventListener('contextmenu',e=>{
  if(active()||state==='starting'||state==='dead')e.preventDefault()
})
onkeydown=e=>{
  if($('settings').open || e.metaKey || e.ctrlKey || e.altKey)return
  if(e.key==='Escape' && !e.repeat)return pause()
  if(!active())return
  if(/^[ -~]$/.test(e.key) || /^(Key[A-Z]|Digit[0-9]|Numpad.*|Enter|Backspace|Tab|Delete|Space|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Backquote)$/.test(e.code)){
    e.preventDefault()
    if(!e.repeat)press(e)
  }
}
document.onvisibilitychange = () => {
  if (document.hidden && state === 'running') pause()
}
function render() {
  const t = state === 'menu' ? 10 : run.t
  draw(t,run,$('guide').checked && mode!=='film',state==='menu')
}
function frame() {
  if (state === 'running') {
    sync()
    render()
  }
  requestAnimationFrame(frame)
}
window.render_game_to_text = () =>
  JSON.stringify({
    state,
    mode,
    t: run.t,
    x: run.x,
    z: run.z,
    y: run.y,
    flying: run.flying,
    reason: run.dead,
    turns: run.turns,
    gems: run.diamonds.length,
    crowns: run.crowns,
  })
window.advanceTime = (ms) => {
  if (state === 'running') {
    step(run.t + ms / 1000)
    if (state === 'running') {
      resume(true)
    }
    render()
  }
}
onresize = render
render()
audio = await new OfflineAudioContext(2, 1, 44100).decodeAudioData(
  await (await fetch('music.mp3')).arrayBuffer(),
)
menu()
frame()
