// The audio thread's end of the music. Samples are shared by all instances, so changing the track only sends a score.
import { Synth } from './synth.js';

const samples = new Map();

class Band extends AudioWorkletProcessor {
  constructor() {
    super();
    this.synth = new Synth(sampleRate, samples);
    this.port.onmessage = ({ data }) => {
      if (data.samples) for (const [name, list] of data.samples) samples.set(name, list);
      if (data.song) this.synth.play(data.song, data.options);
      if (data.last !== undefined) this.synth.last = data.last;
      if (data.stop !== undefined) this.synth.stop(data.stop);
    };
  }

  /** Returning false lets the browser collect the node once the track has faded out. */
  process(_inputs, [[left, right]]) {
    this.synth.process(left, right);
    return !this.synth.done;
  }
}

registerProcessor('clashborne-band', Band);
