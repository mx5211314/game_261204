(function (root) {
  'use strict';
  // 全部声音实时合成，无外部音频素材；首次用户操作后才创建音频上下文。
  root.ParcelAudio = { create({ muted = false } = {}) {
    let context = null, master = null, enabled = !muted, played = 0;
    function unlock() {
      if (!enabled || document.hidden) return;
      try {
        const Audio = root.AudioContext || root.webkitAudioContext;
        if (!Audio) return;
        if (!context) { context = new Audio(); master = context.createGain(); master.gain.value = .14; master.connect(context.destination); }
        if (context.state === 'suspended') context.resume().catch(() => {});
      } catch (error) { /* 无音频能力仍可正常玩。 */ }
    }
    function tone(frequency, time, duration, volume = .35, slide = frequency, type = 'sine') {
      const oscillator = context.createOscillator(), gain = context.createGain();
      oscillator.type = type; oscillator.frequency.setValueAtTime(frequency, time); oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, slide), time + duration);
      gain.gain.setValueAtTime(.001, time); gain.gain.exponentialRampToValueAtTime(volume, time + .008); gain.gain.exponentialRampToValueAtTime(.001, time + duration);
      oscillator.connect(gain); gain.connect(master); oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); }; oscillator.start(time); oscillator.stop(time + duration + .02);
    }
    function play(kind) {
      if (!enabled || !context || context.state !== 'running' || document.hidden) return;
      try {
        const t = context.currentTime; played++;
        if (kind === 'place') { tone(220, t, .09, .45, 100); tone(760, t, .045, .09, 530); }
        else if (kind === 'blocked') tone(145, t, .11, .22, 90);
        else if (kind === 'rotate') tone(420, t, .07, .17, 580);
        else if (kind === 'takeOut' || kind === 'undo') tone(310, t, .065, .18, 220);
        else if (kind === 'seal') {
          const buffer = context.createBuffer(1, Math.floor(context.sampleRate * .32), context.sampleRate), samples = buffer.getChannelData(0);
          for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * Math.sin(i / samples.length * Math.PI);
          const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
          source.buffer = buffer; filter.type = 'bandpass'; filter.frequency.value = 1600; filter.Q.value = .7; gain.gain.value = .27;
          source.connect(filter); filter.connect(gain); gain.connect(master); source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); }; source.start();
        } else if (kind === 'complete') [523.25, 659.25, 783.99].forEach((f, i) => tone(f, t + i * .095, .24, .18));
      } catch (error) { /* 音效失败不影响操作。 */ }
    }
    function setMuted(value) { enabled = !value; if (master) { master.gain.cancelScheduledValues(context.currentTime); master.gain.setValueAtTime(enabled ? .14 : 0, context.currentTime); } if (enabled) unlock(); }
    document.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    document.addEventListener('keydown', unlock, { capture: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden && context?.state === 'running') context.suspend().catch(() => {}); });
    return Object.freeze({ play, setMuted, inspect: () => ({ muted: !enabled, available: !!(root.AudioContext || root.webkitAudioContext), state: context?.state || 'locked', played }) });
  } };
}(window));
