import React, { useMemo } from 'react';
import { Dices, GraduationCap } from 'lucide-react';
import { useStudyPicks } from '@/hooks/useStudyPicks';
import { useLmsStore } from '@/store/lmsStore';
import { useNavStore } from '@/store/navStore';
import { EmptySlot, LessonSlot, RouletteSlot } from '@/components/daily/DailyStudyModal';
import { ContinueLearningBanner } from '@/components/lms/ContinueLearningBanner';

/** Today's study picks plus the book you were last in the middle of. Opening a book switches to the full app. */
export const StudyTab: React.FC<{ onOpenFull: () => void }> = ({ onOpenFull }) => {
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

            {rouletteItem ? (
                <RouletteSlot item={rouletteItem} done={picks.rouletteDone} onComplete={picks.completeRoulette} onUndo={picks.undoRoulette} />
            ) : (
                <EmptySlot accent="#6366f1" label="Study Roulette" icon={<Dices className="h-3.5 w-3.5" />} message="Nothing left to pick here. Add more items to Study Roulette." />
            )}
            {lesson ? (
                <LessonSlot
                    lesson={lesson}
                    course={course}
                    done={picks.lessonDone}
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
