let context = null;
let output = null;

export function audioContext() {
  if (!context) {
    context = new (window.AudioContext || window.webkitAudioContext)();
    output = context.createDynamicsCompressor();
    output.threshold.value = -14;
    output.ratio.value = 4;
    output.connect(context.destination);
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

export const audioOutput = () => output;
