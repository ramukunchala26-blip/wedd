/* ============================================================
   Ambient Web Audio API Harp / Celesta Chime Loop
   ============================================================ */
(function (global) {
  'use strict';

  function initAudio() {
    const audioToggle = document.getElementById('audio-toggle');
    const audioLabel = document.getElementById('audio-label');
    if (!audioToggle || !audioLabel) return;

    const { showToast } = global.WeddingUtils;
    let audioCtx = null;
    let masterGain = null;
    let chimeTimer = null;
    let isPlaying = false;
    let isBusy = false;
    let noteStep = 0;

    // D major pentatonic arpeggio frequencies (warm, serene, raga-inspired)
    const MELODY = [
      293.66, 369.99, 440.00, 587.33,
      493.88, 440.00, 329.63, 369.99,
      587.33, 659.25, 440.00, 369.99
    ];

    function playChimeNote(freq) {
      if (!audioCtx || !masterGain || audioCtx.state !== 'running') return;
      const now = audioCtx.currentTime;

      const osc = audioCtx.createOscillator();
      const overtone = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const overtoneGain = audioCtx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.035);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 2.8);

      overtoneGain.gain.setValueAtTime(0.0001, now);
      overtoneGain.gain.linearRampToValueAtTime(0.045, now + 0.02);
      overtoneGain.gain.exponentialRampToValueAtTime(0.0005, now + 1.4);

      osc.connect(gain);
      overtone.connect(overtoneGain);
      overtoneGain.connect(gain);
      gain.connect(masterGain);

      osc.start(now);
      overtone.start(now);
      osc.stop(now + 2.9);
      overtone.stop(now + 1.5);
    }

    function setToggleUI(playing) {
      isPlaying = playing;
      audioToggle.classList.toggle('is-playing', playing);
      audioToggle.setAttribute('aria-pressed', String(playing));
      audioLabel.textContent = playing ? 'Sound On' : 'Play Chimes';
    }

    async function resumeWithTimeout(ctx, timeoutMs) {
      if (ctx.state !== 'suspended') return true;
      try {
        await Promise.race([
          ctx.resume(),
          new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs))
        ]);
        return ctx.state === 'running';
      } catch (_) {
        return false;
      }
    }

    async function startAudio() {
      if (isBusy) return;
      isBusy = true;
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextClass) {
          showToast('Audio chimes are not supported in this browser');
          return;
        }
        if (!audioCtx) {
          audioCtx = new AudioContextClass();
          masterGain = audioCtx.createGain();
          masterGain.gain.value = 0.0001;
          masterGain.connect(audioCtx.destination);
        }

        const running = await resumeWithTimeout(audioCtx, 400);
        setToggleUI(true);

        if (running) {
          const now = audioCtx.currentTime;
          masterGain.gain.cancelScheduledValues(now);
          masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
          masterGain.gain.linearRampToValueAtTime(0.32, now + 0.6);

          playChimeNote(MELODY[noteStep % MELODY.length]);
          noteStep++;
        } else {
          showToast('Chimes armed — tap anywhere if sound is muted');
        }

        clearInterval(chimeTimer);
        chimeTimer = setInterval(() => {
          if (!isPlaying) return;
          if (audioCtx && audioCtx.state === 'running') {
            playChimeNote(MELODY[noteStep % MELODY.length]);
            noteStep++;
          }
        }, 1250);
      } finally {
        isBusy = false;
      }
    }

    function stopAudio() {
      clearInterval(chimeTimer);
      chimeTimer = null;
      if (audioCtx && masterGain) {
        const now = audioCtx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(Math.max(0.0001, masterGain.gain.value), now);
        masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.45);
      }
      setToggleUI(false);
    }

    audioToggle.addEventListener('click', () => {
      if (isPlaying) stopAudio();
      else startAudio();
    });
  }

  global.WeddingAudio = { initAudio };
})(window);
