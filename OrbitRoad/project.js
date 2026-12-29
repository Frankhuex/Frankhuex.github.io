// Mediabunny 1.66.8 (MPL-2.0), https://www.npmjs.com/package/mediabunny/v/1.66.8
// Only load the demuxer on project export. Video frames are never decoded here.
export async function extractAudio(file) {
  const M = await import("./mediabunny.min.mjs");
  const input = new M.Input({
    source: new M.BlobSource(file),
    formats: M.ALL_FORMATS,
  });
  try {
    const track = await input.getPrimaryAudioTrack();
    if (!track) throw Error("录像没有音轨，可使用「导出轨道」。");
    const webm = ["opus", "vorbis"].includes(await track.getCodec());
    const target = new M.BufferTarget();
    const output = new M.Output({
      target,
      format: webm ? new M.WebMOutputFormat() : new M.Mp4OutputFormat(),
    });
    const task = await M.Conversion.init({
      input,
      output,
      tracks: "primary",
      video: { discard: true },
      tags: {},
      trim: { start: 0 },
      showWarnings: false,
    });
    if (!task.isValid) throw Error("当前浏览器无法导出该音轨。");
    await task.execute();
    return new Blob([target.buffer], {
      type: webm ? "audio/webm" : "audio/mp4",
    });
  } finally {
    input.dispose();
  }
}

// Little-endian UTF-8 header length, JSON header, then the audio container.
export function pack(road, audio) {
  const header = new TextEncoder().encode(
    JSON.stringify({ road, audioType: audio.type }),
  );
  const size = new DataView(new ArrayBuffer(4));
  size.setUint32(0, header.length, true);
  return new Blob([size, header, audio], { type: "application/octet-stream" });
}
export async function unpack(file) {
  const size = new DataView(await file.slice(0, 4).arrayBuffer()).getUint32(
    0,
    true,
  );
  if (size > 32 * 1024 * 1024 || size + 4 >= file.size)
    throw Error("工程文件不完整。");
  const { road, audioType } = JSON.parse(await file.slice(4, 4 + size).text());
  if (
    !["audio/webm", "audio/mp4"].includes(audioType) ||
    road?.format !== "OrbitRoad" ||
    road.version !== 1 ||
    road.sampleHz !== 60 ||
    !Array.isArray(road.points) ||
    road.points.length < 2 ||
    road.points.length > 360000 ||
    !road.points.every(
      (row) =>
        Array.isArray(row) && row.length === 5 && row.every(Number.isFinite),
    )
  )
    throw Error("无法识别轨道数据。");
  const audio = file.slice(4 + size, file.size, audioType);
  const player = new Audio();
  player.preload = "auto";
  await new Promise((resolve, reject) => {
    player.onloadeddata = () => {
      player.onloadeddata = player.onerror = null;
      resolve();
    };
    player.onerror = () => {
      URL.revokeObjectURL(player.src);
      reject(Error("浏览器无法播放工程音轨。"));
    };
    player.src = URL.createObjectURL(audio);
  });
  return { road, audio, player };
}
