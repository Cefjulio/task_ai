import React, { useMemo } from 'react';
import { Check, Dices, GraduationCap, RotateCcw, Target } from 'lucide-react';
import { useStudyPicks } from '@/hooks/useStudyPicks';
import { useLmsStore } from '@/store/lmsStore';
import { useNavStore } from '@/store/navStore';
import { EmptySlot, LessonSlot, RouletteSlot } from '@/components/daily/DailyStudyModal';
import { ContinueLearningBanner } from '@/components/lms/ContinueLearningBanner';
import { stripHtml } from '@/utils/htmlUtils';

/** A finished pick shrinks to one line, so nothing that is already done stays in the way. */
const DoneRow: React.FC<{ title: string; onUndo: () => void }> = ({ title, onUndo }) => (
    <div className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 dark:border-emerald-900/50 dark:bg-emerald-900/20">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-white">
            <Check className="h-4 w-4" strokeWidth={3} />
        </span>
        <span className="min-w-0 flex-1 truncate text-sm font-bold text-slate-600 dark:text-slate-300">{title}</span>
        <button type="button" onClick={onUndo} className="flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-slate-400">
            <RotateCcw className="h-3.5 w-3.5" /> Undo
        </button>
    </div>
);

/** Today's study picks plus the book you were last in the middle of. Opening a book switches to the full app. */
export const StudyTab: React.FC<{ onOpenFull: () => void; onGoToday: () => void }> = ({ onOpenFull, onGoToday }) => {
    const picks = useStudyPicks();
    const courses = useLmsStore(s => s.courses);
    const lessons = useLmsStore(s => s.lessons);

    const continueLearning = useMemo(() => {
        const lesson = lessons
            .filter(l => l.status === 'in_progress')
            .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())[0];
        const course = lesson && courses.find(c => c.id === lesson.courseId);
        return lesson && course ? { lesson, course } : null;
    }, [lessons, courses]);

    const openInBook = (courseId: string, lessonId: string) => {
        useNavStore.getState().go({ tab: 'study-list', studySubTab: 'lms', courseId, lessonId });
        onOpenFull();
    };

    if (!picks.ready) return <p className="py-10 text-center text-sm font-bold text-slate-400">Loading your study…</p>;

    const { rouletteItem, lesson, course } = picks;
    const total = (rouletteItem ? 1 : 0) + (lesson ? 1 : 0);

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-black text-slate-900 dark:text-slate-50">Today’s study</h2>
                {total > 0 && (
                    <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-300">
                        {total - picks.pending} of {total} done
                    </span>
                )}
            </div>

            {total > 0 && picks.pending === 0 && (
                <div className="rounded-3xl border border-slate-200/60 bg-white px-6 py-7 text-center dark:border-slate-800/60 dark:bg-slate-900">
                    <p className="text-4xl" aria-hidden>🎓</p>
                    <p className="mt-2 text-lg font-black text-slate-900 dark:text-slate-50">You’re done for today!</p>
                    <button
                        type="button"
                        onClick={onGoToday}
                        className="mt-4 inline-flex items-center gap-2 rounded-2xl border-b-4 border-primary-dark bg-primary px-5 py-3 text-xs font-extrabold uppercase tracking-wider text-white active:translate-y-0.5 active:border-b-2"
                    >
                        <Target className="h-4 w-4" /> Go to my tasks
                    </button>
                </div>
            )}

            {rouletteItem && picks.rouletteDone ? (
                <DoneRow title={rouletteItem.title} onUndo={picks.undoRoulette} />
            ) : rouletteItem ? (
                <RouletteSlot item={rouletteItem} done={false} onComplete={picks.completeRoulette} onUndo={picks.undoRoulette} />
            ) : (
                <EmptySlot accent="#6366f1" label="Study Roulette" icon={<Dices className="h-3.5 w-3.5" />} message="Nothing left to pick here. Add more items to Study Roulette." />
            )}
            {lesson && picks.lessonDone ? (
                <DoneRow title={stripHtml(lesson.title)} onUndo={picks.undoLesson} />
            ) : lesson ? (
                <LessonSlot
                    lesson={lesson}
                    course={course}
                    done={false}
                    onComplete={picks.completeLesson}
                    onUndo={picks.undoLesson}
                    onOpenInBook={() => openInBook(lesson.courseId, lesson.id)}
                />
            ) : (
                <EmptySlot accent="#8b5cf6" label="LMS lesson" icon={<GraduationCap className="h-3.5 w-3.5" />} message="No unfinished lessons. Add lessons to your LMS books." />
            )}

            {continueLearning && (
                <ContinueLearningBanner
                    course={continueLearning.course}
                    lesson={continueLearning.lesson}
                    onResume={() => openInBook(continueLearning.course.id, continueLearning.lesson.id)}
                />
            )}
        </div>
    );
};
