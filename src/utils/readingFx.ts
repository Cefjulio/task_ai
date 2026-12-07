import confetti from 'canvas-confetti';
import { useSettingsStore } from '@/store/settingsStore';
import { floatText, originOf } from '@/utils/celebrate';
import { playPin, playShuffle, playUnpin, resumeAudio } from '@/utils/soundEffects';

const buzz = (ms: number) => {
    try {
        navigator.vibrate?.(ms);
    } catch {
        // no haptics on this device
    }
};

const sound = (play: () => void) => {
    if (!useSettingsStore.getState().soundEnabled) return;
    resumeAudio();
    play();
};

/** Pinned: a snappy burst of blue + gold from the pin, a floating 📌 and a "thunk-ting". */
export function pinFx(origin?: Element | null) {
    const { px, py, x, y } = originOf(origin);
    confetti({
        particleCount: 26,
        spread: 70,
        startVelocity: 20,
        gravity: 1.2,
        ticks: 60,
        scalar: 0.8,
        origin: { x, y },
        colors: ['#1CB0F6', '#FFC800', '#FFFFFF', '#1899D6'],
    });
    floatText(px, py, '📌 Pinned', false, '#1899D6');
    sound(playPin);
    buzz(18);
}

/** Unpinned: no confetti — just a soft falling sound and a quiet "back to the shelf" note. */
export function unpinFx(origin?: Element | null) {
    const { px, py } = originOf(origin);
    floatText(px, py, 'Back to the shelf', false, '#94a3b8');
    sound(playUnpin);
    buzz(8);
}

/** A new automatic pick has taken the empty spot: a little sparkle where it lands. */
export function rotateFx(origin?: Element | null) {
    const { x, y } = originOf(origin);
    confetti({
        particleCount: 16,
        spread: 55,
        startVelocity: 14,
        gravity: 0.9,
        ticks: 70,
        scalar: 0.7,
        origin: { x, y },
        colors: ['#FFC800', '#FF9600', '#FFFFFF'],
    });
    sound(playShuffle);
}
