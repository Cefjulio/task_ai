import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import { motion } from 'framer-motion';
import { Lightbulb, Pencil, RotateCw, Trash2, Volume2, VolumeX, X } from 'lucide-react';
import { cn } from '@/components/ui/Button';
import { useFlashcardStore } from '@/store/flashcardStore';
import { useSettingsStore } from '@/store/settingsStore';
import { useStreakStore } from '@/store/streakStore';
import type { CardMark, Flashcard, StudySession } from '@/types/Flashcard';
import { CardFormModal } from './CardFormModal';
import { answerInSession, currentGroup, dropFromSession, pruneSession } from './flashcardLogic';
import { MatchGame } from './MatchGame';
import { flashFx } from './fx';
import { DuoButton, Rich, colorOf, isBlank, plainText, quietButton, useBackToClose } from './ui';

type Phase = 'card' | 'match' | 'summary';

const ANSWERS: { mark: CardMark; label: string; color: string; icon: string }[] = [
    { mark: 'unknown', label: 'Unknown', color: 'red', icon: '✕' },
    { mark: 'partial', label: 'Partially', color: 'orange', icon: '~' },
    { mark: 'known', label: 'Known', color: 'green', icon: '✓' },
];

const Face: React.FC<{ html: string; back?: boolean; room?: boolean }> = ({ html, back, room }) => (
    <span className={cn('fc-face custom-scrollbar flex overflow-y-auto rounded-[28px] border-2 border-b-[8px] px-5 pt-14 text-center', room ? 'pb-20' : 'pb-16', back ? 'fc-face-back border-sky-300 bg-sky-50 dark:border-sky-800 dark:bg-slate-800' : 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900')}>
        <Rich html={html} className="m-auto w-full !text-xl font-bold text-slate-800 dark:text-slate-100" />
    </span>
);

/** The full explanation, laid over the card. The phone's Back button closes just this. */
const ExplanationPanel: React.FC<{ html: string; onClose: () => void }> = ({ html, onClose }) => {
    useBackToClose(onClose);
    return (
        <div role="region" aria-label="Explanation" className="absolute inset-0 z-10 flex flex-col overflow-hidden rounded-[28px] border-2 border-b-[8px] border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-slate-800">
            <div className="flex shrink-0 items-center justify-between gap-2 px-5 pb-2 pt-4">
                <span className="flex items-center gap-2 text-[11px] font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                    <Lightbulb className="h-4 w-4" /> Explanation
                </span>
                <button type="button" onClick={onClose} className="rounded-full bg-amber-200/70 px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-amber-800 dark:bg-amber-900/50 dark:text-amber-200">
                    Back to card
                </button>
            </div>
            <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-5 pb-6">
                <Rich html={html} className="w-full !text-base text-left text-slate-700 dark:text-slate-200" />
            </div>
        </div>
    );
};

const cardTool = 'absolute bottom-4 z-[5] flex h-10 w-10 items-center justify-center rounded-full border-2 border-slate-200 bg-white/90 text-slate-400 shadow-sm active:translate-y-0.5 dark:border-slate-700 dark:bg-slate-800/90';

/** Tap the card to turn it over, then say how well you knew it. */
const StudyCard: React.FC<{ card: Flashcard; reverse: boolean; onAnswer: (mark: CardMark) => void; onDelete: () => void }> = ({ card, reverse, onAnswer, onDelete }) => {
    const deck = useFlashcardStore(s => s.decks.find(d => d.id === card.deckId));
    const color = colorOf(deck?.color ?? 'blue');
    const [flipped, setFlipped] = useState(false);
    const [seen, setSeen] = useState(false);
    const [explaining, setExplaining] = useState(false);
    const [editing, setEditing] = useState(false);
    const explanation = isBlank(card.explanation ?? '') ? '' : card.explanation!;

    const flip = () => {
        flashFx.flip();
        setFlipped(f => !f);
        setSeen(true);
        setExplaining(false);
    };

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            // Typing in the editor, or pressing one of the card's own tools, isn't a study shortcut
            if (editing || (e.target as HTMLElement).closest?.('[data-card-tool]')) return;
            if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                if (explaining) setExplaining(false); // closes the explanation first, rather than turning the card
                else flip();
            }
            if ((e.key === 'e' || e.key === 'E') && flipped && explanation) { flashFx.tap(); setExplaining(v => !v); }
            const answer = ANSWERS[Number(e.key) - 1];
            if (answer && seen) onAnswer(answer.mark);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    });

    return (
        <motion.div initial={{ x: 60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="mx-auto flex min-h-0 w-full max-w-xl flex-1 flex-col gap-4">
            <div className="fc-scene relative min-h-[260px] flex-1">
                <button type="button" onClick={flip} aria-label="Turn the card over" className="absolute inset-0 w-full">
                    <span className={cn('fc-card block h-full w-full', flipped && 'is-flipped')}>
                        <Face html={reverse ? card.back : card.front} />
                        <Face html={reverse ? card.front : card.back} back room={!!explanation} />
                    </span>
                </button>
                {flipped && explanation && !explaining && (
                    <button
                        type="button"
                        onClick={() => { flashFx.tap(); setExplaining(true); }}
                        className="absolute bottom-5 left-1/2 z-[5] flex -translate-x-1/2 items-center gap-2 rounded-2xl border-b-4 border-amber-500 bg-amber-300 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-amber-950 active:translate-y-0.5 active:border-b-2"
                    >
                        <Lightbulb className="h-4 w-4" /> Explanation
                    </button>
                )}
                <button type="button" data-card-tool onClick={() => setEditing(true)} aria-label="Edit this card" title="Edit this card" className={cn(cardTool, 'left-4 hover:text-sky-500')}>
                    <Pencil className="h-4 w-4" />
                </button>
                <button type="button" data-card-tool onClick={onDelete} aria-label="Delete this card" title="Delete this card" className={cn(cardTool, 'right-4 hover:text-red-500')}>
                    <Trash2 className="h-4 w-4" />
                </button>
                {explaining && <ExplanationPanel html={explanation} onClose={() => setExplaining(false)} />}
                {/* Which deck this card comes from */}
                <span className="pointer-events-none absolute left-4 top-4 max-w-[70%] truncate rounded-full px-3 py-1 text-[11px] font-black uppercase tracking-wider" style={{ backgroundColor: color.base, color: color.onBase }}>
                    {deck?.emoji} {plainText(deck?.title ?? '')}
                </span>
                <span className="pointer-events-none absolute right-4 top-4 rounded-full bg-slate-900/10 px-2 py-1 text-[10px] font-black uppercase tracking-wider text-slate-500 dark:bg-white/10 dark:text-slate-300">
                    {flipped ? 'Answer' : 'Question'}
                </span>
            </div>

            {seen ? (
                <div className="grid shrink-0 grid-cols-3 gap-2">
                    {ANSWERS.map(a => (
                        <DuoButton key={a.mark} color={a.color} onClick={() => onAnswer(a.mark)} className="flex-col !gap-0.5 !px-1">
                            <span className="text-lg leading-none">{a.icon}</span>
                            {a.label}
                        </DuoButton>
                    ))}
                </div>
            ) : (
                <DuoButton color="blue" onClick={flip} className="shrink-0 !py-4"><RotateCw className="h-4 w-4" /> Show answer</DuoButton>
            )}
            {editing && <CardFormModal deckId={card.deckId} card={card} onClose={() => setEditing(false)} />}
        </motion.div>
    );
};

export const StudyPlayer: React.FC<{ session: StudySession; onClose: () => void }> = ({ session: saved, onClose }) => {
    useBackToClose(onClose);
    const cards = useFlashcardStore(s => s.cards);
    const byId = useMemo(() => new Map(cards.map(c => [c.id, c])), [cards]);
    const soundOn = useSettingsStore(s => s.soundEnabled);
    const toggleSound = useSettingsStore(s => s.toggleSound);

    const [session, setSession] = useState(() => pruneSession(saved, id => useFlashcardStore.getState().cards.some(c => c.id === id)));
    // The group whose match / summary is on screen
    const [group, setGroup] = useState<string[]>(() => currentGroup(session).ids);
    const [phase, setPhase] = useState<Phase>(() => (session.matchPending ? 'match' : session.done >= session.queue.length ? 'summary' : 'card'));
    const [moves, setMoves] = useState<number | null>(null);

    useEffect(() => {
        useFlashcardStore.getState().setPlaying(true);
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        flashFx.deal();
        return () => {
            useFlashcardStore.getState().setPlaying(false);
            document.body.style.overflow = overflow;
        };
    }, []);

    const current = byId.get(session.queue[session.done]);
    // A card was deleted on another device while studying
    useEffect(() => {
        if (phase === 'card' && !current) {
            const next = pruneSession(session, id => byId.has(id));
            if (next.queue.length !== session.queue.length) setSession(next);
            else setPhase('summary');
        }
    }, [phase, current, session, byId]);

    const persist = (next: StudySession) => {
        const store = useFlashcardStore.getState();
        if (next.done >= next.queue.length && !next.matchPending) store.clearSession(next.key);
        else store.saveSession(next);
    };

    const answer = (mark: CardMark) => {
        if (!current) return;
        flashFx.answer(mark, useStreakStore.getState().bump());
        useFlashcardStore.getState().answer(current.id, mark);
        advance(answerInSession(session));
    };

    const deleteCurrent = () => {
        if (!current || !window.confirm('Delete this card from its deck? This can’t be undone.')) return;
        const next = dropFromSession(session, current.id);
        void useFlashcardStore.getState().removeCard(current.id);
        toast.success('Card deleted', { duration: 1500 });
        if (next.queue.length === 0) {
            useFlashcardStore.getState().clearSession(next.key);
            onClose();
            return;
        }
        advance(next);
        // Nothing left, and the last group already had its match
        if (!next.matchPending && next.done >= next.queue.length) {
            setGroup(currentGroup({ ...next, matchPending: true }).ids);
            setPhase('summary');
        }
    };

    /** Moves on once a card has been answered or deleted. */
    const advance = (dealt: StudySession) => {
        let next = dealt;
        if (next.matchPending) {
            const ids = currentGroup(next).ids;
            setGroup(ids);
            if (next.key === 'rescue') useFlashcardStore.getState().completeRescue();
            if (ids.length < 2) { // one card on its own is no game
                next = { ...next, matchPending: false };
                setMoves(null);
                setPhase('summary');
                flashFx.finished();
            } else setPhase('match');
        }
        // The whole hand is answered: no new one until tomorrow
        if ((next.key === 'rescue' || next.key === 'review') && next.done >= next.queue.length) {
            useFlashcardStore.getState().clearForToday(next.key);
        }
        setSession(next);
        persist(next);
    };

    const matchDone = (tries: number) => {
        const next = { ...session, matchPending: false };
        setSession(next);
        persist(next);
        setMoves(tries);
        setPhase('summary');
        flashFx.finished();
    };

    const total = session.queue.length;
    const { start, ids } = currentGroup(session);
    const inGroup = phase === 'card' ? session.done - start : group.length;
    const groupSize = phase === 'card' ? ids.length : group.length;
    const left = total - session.done;
    const groupCards = group.map(id => byId.get(id)).filter(Boolean) as Flashcard[];
    const count = (mark: CardMark) => groupCards.filter(c => c.status === mark).length;
    const studied = session.queue.slice(0, session.done);
    const deckCount = new Set(studied.map(id => byId.get(id)?.deckId).filter(Boolean)).size;
    const color = colorOf(session.key === 'rescue' ? 'red' : session.key === 'review' ? 'purple' : 'blue');
    const tileColor = useFlashcardStore(s => (session.key.startsWith('deck:') ? s.decks.find(d => `deck:${d.id}` === session.key)?.color : null));

    return createPortal(
        <div className="fixed inset-0 z-[75] flex flex-col bg-background-light dark:bg-background-dark" role="dialog" aria-modal="true" aria-label="Study cards">
            <header className="flex shrink-0 items-center gap-3 px-4 py-3">
                <button type="button" onClick={onClose} aria-label="Continue later" className="rounded-full p-2 text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800">
                    <X className="h-5 w-5" />
                </button>
                <div className="h-4 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800" role="progressbar" aria-valuenow={inGroup} aria-valuemin={0} aria-valuemax={groupSize}>
                    <div className="h-full rounded-full bg-[#58CC02] transition-[width] duration-500" style={{ width: `${groupSize ? (inGroup / groupSize) * 100 : 100}%` }} />
                </div>
                <span className="shrink-0 text-xs font-black text-slate-400">{Math.min(session.done + (phase === 'card' ? 1 : 0), total)}/{total}</span>
                <button type="button" onClick={toggleSound} aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'} className="rounded-full p-2 text-slate-400">
                    {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>
            </header>

            <div className="custom-scrollbar flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden px-4 pb-6">
                {phase === 'card' && current && <StudyCard key={current.id} card={current} reverse={session.reverse} onAnswer={answer} onDelete={deleteCurrent} />}

                {phase === 'match' && <MatchGame key={group.join()} cards={groupCards} color={tileColor ? colorOf(tileColor) : color} onComplete={matchDone} />}

                {phase === 'summary' && (
                    <motion.div initial={{ scale: 0.85, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="m-auto w-full max-w-md space-y-5 text-center">
                        <p className="animate-float text-7xl" aria-hidden>{left > 0 ? '🎉' : '🏆'}</p>
                        <div>
                            <h2 className="text-3xl font-black text-slate-900 dark:text-white">Congratulations!</h2>
                            <p className="mt-1 text-sm font-bold text-slate-500 dark:text-slate-400">
                                {session.key === 'rescue' && left === 0
                                    ? `You rescued ${studied.length} card${studied.length === 1 ? '' : 's'} from ${deckCount} deck${deckCount === 1 ? '' : 's'}! 🛟`
                                    : moves !== null ? `All pairs found in ${moves} moves.` : 'Nice work.'}
                            </p>
                        </div>
                        <div className="grid grid-cols-3 gap-2">
                            {ANSWERS.map(a => (
                                <div key={a.mark} className="rounded-2xl border-b-4 py-3 text-white" style={{ backgroundColor: colorOf(a.color).base, borderColor: colorOf(a.color).shade }}>
                                    <p className="text-2xl font-black">{count(a.mark)}</p>
                                    <p className="text-[10px] font-extrabold uppercase tracking-wider">{a.label}</p>
                                </div>
                            ))}
                        </div>
                        <div className="flex flex-col gap-2">
                            {left > 0 ? (
                                <>
                                    <DuoButton color="green" onClick={() => { setMoves(null); setPhase('card'); flashFx.deal(); }} className="!py-4">
                                        Next {Math.min(10, left)} cards
                                    </DuoButton>
                                    <button type="button" className={quietButton} onClick={onClose}>Continue later</button>
                                </>
                            ) : (
                                <DuoButton color="green" onClick={onClose} className="!py-4">Finish</DuoButton>
                            )}
                        </div>
                    </motion.div>
                )}
            </div>
        </div>,
        document.body
    );
};
