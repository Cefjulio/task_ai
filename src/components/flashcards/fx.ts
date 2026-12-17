import { useSettingsStore } from '@/store/settingsStore';
import {
    playAcknowledge, playLevelUp, playPageTurn, playShuffle, playSnooze, playSoftClick, playStepPop, playTaskDing,
    resumeAudio, triggerConfetti,
} from '@/utils/soundEffects';
import type { CardMark } from '@/types/Flashcard';

const sound = (play: () => void) => {
    if (!useSettingsStore.getState().soundEnabled) return;
    resumeAudio();
    play();
};

export const flashFx = {
    deal: () => sound(playShuffle),
    flip: () => sound(playPageTurn),
    tap: () => sound(playSoftClick),
    answer: (mark: CardMark, streak: number) =>
        sound(() => (mark === 'known' ? playTaskDing(streak) : mark === 'partial' ? playStepPop(1) : playSnooze())),
    match: () => sound(playAcknowledge),
    miss: () => sound(playSnooze),
    finished: () => {
        triggerConfetti();
        sound(playLevelUp);
    },
};
