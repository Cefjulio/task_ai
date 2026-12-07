import confetti from 'canvas-confetti';

// ─── Confetti ────────────────────────────────────────────────────────────────

export function triggerConfetti() {
    confetti({
        particleCount: 120,
        spread: 80,
        origin: { y: 0.45 },
        colors: ['#1CB0F6', '#FF9600', '#FF4B4B', '#FFC800', '#CE82FF', '#00CD9C', '#58CC02'],
    });
    // Second burst slightly delayed for a richer effect
    setTimeout(() => {
        confetti({
            particleCount: 60,
            spread: 55,
            origin: { x: 0.25, y: 0.5 },
            colors: ['#1CB0F6', '#FFC800', '#CE82FF'],
        });
        confetti({
            particleCount: 60,
            spread: 55,
            origin: { x: 0.75, y: 0.5 },
            colors: ['#FF9600', '#00CD9C', '#FF4B4B'],
        });
    }, 200);
}

// ─── Web Audio engine ────────────────────────────────────────────────────────

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
        if (!audioCtx || audioCtx.state === 'closed') {
            audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
        }
        return audioCtx;
    } catch {
        return null;
    }
}

function tone(
    freq: number,
    dur: number,
    type: OscillatorType = 'sine',
    vol = 0.22,
    delay = 0
) {
    const ctx = getCtx();
    if (!ctx) return;
    try {
        if (ctx.state === 'suspended') ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
        gain.gain.setValueAtTime(0, ctx.currentTime + delay);
        gain.gain.linearRampToValueAtTime(vol, ctx.currentTime + delay + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + dur);
        osc.start(ctx.currentTime + delay);
        osc.stop(ctx.currentTime + delay + dur + 0.02);
    } catch {
        // silently ignore audio errors
    }
}

export function resumeAudio() {
    try { getCtx()?.resume(); } catch { /* ignore */ }
}

// Roulette wheel slowing down — ticks that gradually space out
export function playDiceRoll() {
    const times = [0, 0.055, 0.1, 0.14, 0.175, 0.205, 0.23, 0.25, 0.265, 0.278, 0.288, 0.296];
    times.forEach(t => tone(220 + Math.random() * 350, 0.04, 'square', 0.07, t));
}

// Ascending Duolingo-style major arpeggio + sparkle
export function playReveal() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'sine', 0.2, i * 0.11));
    tone(2093, 0.12, 'sine', 0.1, 0.5);
}

// Full C major run up then triumphant chord
export function playLevelUp() {
    [523, 587, 659, 698, 784, 880, 988, 1047].forEach((f, i) =>
        tone(f, 0.1, 'sine', 0.14, i * 0.065)
    );
    const end = 8 * 0.065;
    [1047, 1319, 1568].forEach((f, j) => tone(f, 0.55, 'sine', 0.18 - j * 0.04, end));
}

// Soft paper "swish" — a short band-passed noise burst that sweeps upward
export function playPageTurn() {
    const ctx = getCtx();
    if (!ctx) return;
    try {
        if (ctx.state === 'suspended') ctx.resume();
        const now = ctx.currentTime;
        const dur = 0.32;

        const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) {
            data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
        }

        const source = ctx.createBufferSource();
        source.buffer = buffer;

        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 0.9;
        filter.frequency.setValueAtTime(1400, now);
        filter.frequency.exponentialRampToValueAtTime(5200, now + dur);

        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(0.14, now + 0.05);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

        source.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        source.start(now);
        source.stop(now + dur + 0.02);
    } catch {
        // silently ignore audio errors
    }
}

// Notes climb a pentatonic scale as a streak grows (C D E G A C D E), so every extra completion
// in a row sounds a little higher and brighter than the last.
const STREAK_NOTES = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
const streakNote = (combo: number) => STREAK_NOTES[Math.min(Math.max(combo, 1), STREAK_NOTES.length) - 1];

// Quick, soft "pop" for ticking a sub-step
export function playStepPop(combo = 1) {
    const f = streakNote(combo);
    tone(f, 0.12, 'sine', 0.15);
    tone(f * 2, 0.08, 'sine', 0.05, 0.03);
}

// Bright two-note "ding" (a fifth apart) for finishing a task, with a sparkle once you're on a roll
export function playTaskDing(combo = 1) {
    const f = streakNote(combo);
    tone(f, 0.22, 'sine', 0.2);
    tone(f * 1.5, 0.28, 'sine', 0.15, 0.07);
    tone(f * 2, 0.3, 'triangle', 0.07, 0.14);
    if (combo >= 3) tone(f * 3, 0.18, 'sine', 0.05, 0.24);
}

// A soft bell for a daily reminder arriving
export function playReminderChime() {
    tone(659.25, 0.9, 'sine', 0.15);
    tone(987.77, 1.1, 'sine', 0.09, 0.12);
    tone(1318.51, 1.2, 'sine', 0.05, 0.26);
}

// A playful rising "ta-da" for today's study picks arriving
export function playStudyReady() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.2, 'triangle', 0.12, i * 0.08));
    tone(1568, 0.35, 'sine', 0.06, 0.36);
}

// Three rising notes + a sparkle for acknowledging a reminder
export function playAcknowledge() {
    tone(523.25, 0.14, 'sine', 0.18);
    tone(783.99, 0.14, 'sine', 0.18, 0.09);
    tone(1046.5, 0.35, 'sine', 0.2, 0.18);
    tone(2093, 0.18, 'sine', 0.06, 0.3);
}

// Two gentle falling notes for snoozing
export function playSnooze() {
    tone(783.99, 0.16, 'sine', 0.13);
    tone(587.33, 0.3, 'sine', 0.11, 0.12);
}

// A satisfying "thunk + ting" for pinning a book: a low pin pressing into the board, then a bright ring
export function playPin() {
    tone(180, 0.09, 'triangle', 0.22);
    tone(392, 0.12, 'sine', 0.12, 0.04);
    tone(783.99, 0.22, 'sine', 0.16, 0.1);
    tone(1174.66, 0.3, 'sine', 0.09, 0.17);
}

// The pin pulled back out: a short falling "pluck"
export function playUnpin() {
    tone(659.25, 0.1, 'sine', 0.13);
    tone(440, 0.14, 'triangle', 0.12, 0.06);
    tone(261.63, 0.2, 'sine', 0.1, 0.13);
}

// A new automatic pick sliding into the Reading area: quick flicking arpeggio + a soft sparkle
export function playShuffle() {
    [392, 523.25, 659.25].forEach((f, i) => tone(f, 0.09, 'triangle', 0.1, i * 0.05));
    tone(1318.51, 0.28, 'sine', 0.08, 0.2);
    tone(1760, 0.2, 'sine', 0.04, 0.3);
}

export function playSoftClick() {
    tone(900, 0.05, 'sine', 0.07);
}

// Legacy exports kept for any existing callers
export const SOUNDS = {};
export const playApplause = () => playLevelUp();
export const playBoo = () => playDiceRoll();
