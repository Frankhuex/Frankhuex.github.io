import { chart, Run } from './core.mjs'
import { view, acts } from './view.mjs'
const $ = (id) => document.getElementById(id)
let ctx
let audio,
  source,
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
function panel(title, note, buttons) {
  $('panel').hidden = false
  $('pause').hidden = true
  $('hud').hidden = true
  $('caption').hidden = true
  $('title').textContent = title
  $('note').innerText = note
  $('options').hidden = state !== 'menu'
  $('actions').replaceChildren()
  for (let [label, fn] of buttons) {
    let b = document.createElement('button')
    b.textContent = label
    b.onclick = fn
    $('actions').append(b)
  }
}
function stop() {
  source?.stop()
  source = null
}
function menu() {
  stop()
  state = 'menu'
  run = new Run(map)
  render()
  panel(
    '无只因生还',
    '轻触屏幕或按空格、F、J 转向 · 腾空时无法转向\n走支路可少转弯，钻石只在主路。皇冠可复活，使用后不计分。',
    [
      ['开始游戏', () => start('play')],
      ['自动演奏', () => start('auto')],
      ['观赏', () => start('film')],
      ['练习', () => start('practice')],
    ],
  )
}
function start(m) {
  mode = m
  practice = m === 'practice'
  begin = practice ? +$('chapter').value : 0
  rate = practice ? +$('rate').value : 1
  run = new Run(map, begin)
  resume()
}
async function resume(seek = false) {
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
    panel('音乐未能启动', '请点击重试以启用声音', [['重试', () => resume(seek)], ['返回', menu]])
    return
  }
  state = 'running'
  position = run.t
  origin = ctx.currentTime + (run.t > 0 && seek !== true ? 1.5 : 0.08)
  source = ctx.createBufferSource()
  source.buffer = audio
  source.playbackRate.value = rate
  source.connect(ctx.destination)
  const shift = Math.max(-0.3, Math.min(0.3, +$('offset').value / 1000))
  source.start(
    origin + Math.max(0, shift - position) / rate,
    Math.max(0, position - shift),
  )
  $('panel').hidden = true
  $('pause').hidden = mode === 'film'
  $('hud').hidden = mode === 'film'
  $('caption').hidden = false
}
function pause() {
  if (state === 'paused') return resume()
  if (state !== 'running') return
  state = 'paused'
  stop()
  panel('暂停', summary(), [
    ['继续', resume],
    ['重试', () => start(mode)],
    ['返回', menu],
  ])
}
function summary() {
  return (
    (practice ? '练习 · ' : '') +
    run.turns +
    ' 次转向　♦ ' +
    run.diamonds.length +
    '/10　♛ ' +
    run.crowns +
    '/3'
  )
}
function step(t) {
  if (state !== 'running') return
  run.advance(
    Math.min(audio.duration, t),
    ['auto', 'film'].includes(mode) ? map.times : null,
  )
  if (run.dead || run.t >= audio.duration) {
    state = run.dead ? 'dead' : 'done'
    stop()
    const buttons = [
      ['重试', () => start(mode)],
      ['返回', menu],
    ]
    if (run.dead && run.checkpoints.length)
      buttons.unshift([
        '皇冠复活',
        () => {
          run = run.revive()
          resume()
        },
      ])
    panel(
      run.dead === 'wall' ? '撞上障碍' : run.dead ? '坠落' : '无只因生还',
      summary(),
      buttons,
    )
  }
}
function sync() {
  step(position + (ctx.currentTime - origin) * rate)
}
function tap() {
  if (state !== 'running') return
  if (ctx.currentTime < origin && run.t > 0) return
  if (mode === 'film') return pause()
  sync()
  if (state === 'running' && (practice || mode === 'play')) run.turn()
}
document.querySelector('canvas').onpointerdown = tap
$('pause').onclick = pause
onkeydown = (e) => {
  if (e.repeat || e.target.tagName === 'INPUT') return
  if (e.code === 'Escape') pause()
  if (e.code === 'KeyR' && audio) start(mode)
  if (['Space', 'KeyF', 'KeyJ'].includes(e.code) && state === 'running') {
    e.preventDefault()
    tap()
  }
}
document.onvisibilitychange = () => {
  if (document.hidden && state === 'running') pause()
}
function render() {
  const t = state === 'menu' ? 10 : run.t
  const [name, caption] = draw(
    t,
    run,
    $('guide').checked && mode !== 'film',
    state === 'menu',
  )
  $('stats').textContent =
    name +
    '　♦ ' +
    run.diamonds.length +
    '　♛ ' +
    run.crowns +
    '　' +
    Math.floor((run.t / (audio?.duration || 208)) * 100) +
    '%'
  $('bar').style.width = (run.t / (audio?.duration || 208)) * 100 + '%'
  $('caption').textContent =
    state === 'running' && origin - ctx.currentTime > 0.09
      ? '准备 · ' + Math.ceil(origin - ctx.currentTime)
      : caption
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
