// Short, opt-in telemetry cues. No downloads or background music in the Mini App.
const KEY = "teramont.neon-frontier.radio.v1";
const CUES = {
  clear: [218], hit: [112, 65], rescue: [523, 659, 784], guard: [740, 466],
  warning: [392, 392], boss: [196, 147, 196], transit: [330, 392, 494],
  lost: [294, 247, 185, 147], won: [392, 523, 659, 784, 1047],
};

export function createRadio(button) {
  let enabled = false;
  let context;
  const voices = new Set();
  try { enabled = localStorage.getItem(KEY) === "1"; } catch { /* Session only. */ }
  button.setAttribute("aria-pressed", String(enabled));

  function stop() {
    for (const voice of voices) voice.stop();
    voices.clear();
  }

  function unlock() {
    if (!enabled) return;
    try {
      context ||= new AudioContext();
      if (context.state === "suspended") context.resume().catch(() => {});
    } catch {
      enabled = false;
      button.setAttribute("aria-pressed", "false");
      button.disabled = true;
    }
  }

  function play(cue) {
    if (!enabled || context?.state !== "running" || !CUES[cue]) return;
    if (cue !== "clear") stop();
    CUES[cue].forEach((frequency, index) => {
      const voice = context.createOscillator();
      const gain = context.createGain();
      const at = context.currentTime + index * .105;
      voice.type = "triangle";
      voice.frequency.value = frequency;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(cue === "clear" ? .025 : .075, at + .008);
      gain.gain.exponentialRampToValueAtTime(.0001, at + .145);
      voice.connect(gain).connect(context.destination);
      voice.onended = () => { voices.delete(voice); voice.disconnect(); gain.disconnect(); };
      voices.add(voice);
      voice.start(at);
      voice.stop(at + .15);
    });
  }

  button.addEventListener("click", () => {
    enabled = !enabled;
    button.setAttribute("aria-pressed", String(enabled));
    if (enabled) { unlock(); play("rescue"); }
    else stop();
    try { localStorage.setItem(KEY, enabled ? "1" : "0"); } catch { /* Session only. */ }
  });
  return { unlock, play, stop };
}
