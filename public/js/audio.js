function wav(buf) {
  const bytes = new ArrayBuffer(44 + buf.length * 2),
    v = new DataView(bytes);
  function write(at, str) {
    for (let i = 0; i < str.length; i++) v.setUint8(at + i, str.charCodeAt(i));
  }
  write(0, "RIFF");
  v.setUint32(4, 36 + buf.length * 2, true);
  write(8, "WAVEfmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, 16000, true);
  v.setUint32(28, 32000, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  write(36, "data");
  v.setUint32(40, buf.length * 2, true);
  buf.forEach((x, i) =>
    v.setInt16(44 + i * 2, Math.min(1, Math.max(-1, x)) * 32767, true),
  );
  let s = "";
  for (let i = 0; i < bytes.byteLength; i += 8192)
    s += String.fromCharCode(
      ...new Uint8Array(bytes, i, Math.min(bytes.byteLength - i, 8192)),
    );
  return btoa(s);
}

export { wav };
