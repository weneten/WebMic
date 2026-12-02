class WebMicRecorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.offset = 0;
    this.peak = 0;
    this.gate = false;
    this.gain = 1;
    this.hold = 0;
    this.port.onmessage = ({ data }) => { this.gate = data.gate; };
    this.allocate();
  }

  // Noise gate: open above ~-34 dBFS, stay open 200 ms, fade fast in / slower out.
  applyGate(value) {
    if (Math.abs(value) > 0.02) this.hold = 9600;
    else if (this.hold > 0) this.hold--;
    const target = this.gate && this.hold === 0 ? 0 : 1;
    this.gain += (target - this.gain) * (target ? 0.01 : 0.0005);
    return value * this.gain;
  }

  allocate() {
    this.samples = new DataView(new ArrayBuffer(3840));
  }

  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;

    for (const sample of channel) {
      const value = Math.max(-1, Math.min(1, this.applyGate(sample)));
      this.peak = Math.max(this.peak, Math.abs(value));
      this.samples.setInt16(this.offset, Math.round(value * 32767), true);
      this.offset += 2;
      if (this.offset === this.samples.byteLength) {
        const pcm = this.samples.buffer;
        this.port.postMessage({ pcm, peak: this.peak }, [pcm]);
        this.offset = 0;
        this.peak = 0;
        this.allocate();
      }
    }

    return true;
  }
}

registerProcessor("webmic-recorder", WebMicRecorder);
