let context, source, analyser, bassAnalyser, lowpass;
// A media element can only be bound to one MediaElementAudioSourceNode.
const sources = new WeakMap();
const waveform = new Float32Array(2048);
const low = new Float32Array(1024);
export const levels = { bass: 0, wave: 0 };

export function detach() {
  for (const node of [source, analyser, lowpass, bassAnalyser])
    node?.disconnect();
  source = analyser = lowpass = bassAnalyser = null;
  waveform.fill(0);
  low.fill(0);
  levels.wave = 0;
  levels.bass = 0;
}

export function listen(media) {
  if (!window.AudioContext) return;
  context ??= new AudioContext();
  if (context.state !== "running") context.resume();
  if (source) return;
  analyser = context.createAnalyser();
  analyser.fftSize = waveform.length;
  lowpass = context.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 145;
  lowpass.Q.value = -3;
  bassAnalyser = context.createAnalyser();
  bassAnalyser.fftSize = low.length;
  if (media.srcObject) {
    // Live audio already plays through the preview element.
    source = context.createMediaStreamSource(media.srcObject);
  } else {
    source = sources.get(media);
    if (!source) {
      source = context.createMediaElementSource(media);
      sources.set(media, source);
    }
    source.connect(context.destination);
  }
  source.connect(analyser);
  source.connect(lowpass).connect(bassAnalyser);
}

export function sampleAudio(enabled, paused) {
  if (!enabled || !source) {
    levels.wave = 0;
    levels.bass = 0;
    return;
  }
  if (paused) return;
  // One current full-band RMS envelope drives both rails over their entire length.
  analyser.getFloatTimeDomainData(waveform);
  let sum = 0;
  for (const value of waveform) sum += value * value;
  const rms = Math.sqrt(sum / waveform.length);
  const wave = 1 - Math.exp(-4 * rms);
  levels.wave += (wave - levels.wave) * (wave > levels.wave ? 0.75 : 0.28);
  bassAnalyser.getFloatTimeDomainData(low);
  let energy = 0;
  for (const value of low) energy += value * value;
  const target = Math.tanh(6 * Math.sqrt(energy / low.length));
  levels.bass += (target - levels.bass) * (target > levels.bass ? 0.7 : 0.18);
}
