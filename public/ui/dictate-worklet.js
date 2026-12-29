// The parent AudioContext resamples to mono 16 kHz. Send complete PCM
// segments, not fragments of a compressed file missing their headers.
class NoteRecorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buffer = new Float32Array(24 * sampleRate);
    this.length = this.quiet = this.voiced = 0;
    this.port.onmessage = () => {
      this.finished = true;
      this.flush();
      this.port.postMessage(null);
    };
  }
  flush() {
    if (this.voiced > 0) {
      const clip = this.buffer.slice(0, this.length);
      this.port.postMessage(clip, [clip.buffer]);
    }
    this.length = this.quiet = this.voiced = 0;
  }
  process(inputs) {
    if (this.finished) return false;
    const input = inputs[0]?.[0];
    if (!input) return true;
    if (this.length + input.length > this.buffer.length) this.flush();
    this.buffer.set(input, this.length);
    this.length += input.length;
    let power = 0;
    for (const value of input) power += value * value;
    if (power / input.length > 0.000009) {
      this.quiet = 0;
      this.voiced += input.length;
    } else this.quiet += input.length;
    if (this.length >= 3 * sampleRate && this.quiet > 0.55 * sampleRate)
      this.flush();
    return true;
  }
}
registerProcessor("study-notes", NoteRecorder);
