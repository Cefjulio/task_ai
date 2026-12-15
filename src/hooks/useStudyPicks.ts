import { useEffect, useMemo, useState } from 'react';
import { useStudyStore } from '@/store/studyStore';
import { useLmsStore } from '@/store/lmsStore';
import { useDailyStore } from '@/store/dailyStore';
import { useHydrated } from '@/hooks/useHydrated';
import { StudyItem } from '@/types/StudyItem';
import { resolveStudy, todayStr } from '@/utils/dailyLogic';
import { celebrate, celebrateMilestone } from '@/utils/celebrate';

const isStudyItemDone = (item: StudyItem) => item.status === 'reviewed' || item.status === 'completed';
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Today's two study picks (one Study Roulette item, one LMS lesson) — the same picks the daily study
 * modal shows, chosen and saved through the same daily state, so both screens always agree.
 */
export const useStudyPicks = () => {
    const studyItems = useStudyStore(s => s.studyItems);
    const markStudyItemStatus = useStudyStore(s => s.markStudyItemStatus);
    const courses = useLmsStore(s => s.courses);
    const lessons = useLmsStore(s => s.lessons);
    const setLessonStatus = useLmsStore(s => s.setLessonStatus);
    const studyState = useDailyStore(s => s.study);
    const setStudy = useDailyStore(s => s.setStudy);

    // Empty lists while loading would make us pick the wrong things
    const hydrated = [useHydrated(useStudyStore), useHydrated(useLmsStore), useHydrated(useDailyStore)].every(Boolean);

    // A clock that notices midnight and the app coming back to the foreground
    const [today, setToday] = useState(todayStr);
    useEffect(() => {
        const refresh = () => setToday(todayStr());
        const interval = window.setInterval(refresh, 30_000);
        document.addEventListener('visibilitychange', refresh);
        return () => {
            window.clearInterval(interval);
            document.removeEventListener('visibilitychange', refresh);
        };
    }, []);

    const lessonPool = useMemo(() => lessons.filter(l => courses.some(c => c.id === l.courseId)), [lessons, courses]);
    const study = useMemo(
        () => (hydrated ? resolveStudy(studyState, studyItems, lessonPool, isStudyItemDone, l => l.status === 'completed', today) : null),
        [hydrated, studyState, studyItems, lessonPool, today]
    );
    useEffect(() => {
        if (study && !same(study.state, studyState)) setStudy(study.state);
    }, [study, studyState, setStudy]);

    const rouletteItem = study?.rouletteId ? studyItems.find(i => i.id === study.rouletteId) ?? null : null;
    const lesson = study?.lessonId ? lessonPool.find(l => l.id === study.lessonId) ?? null : null;
    const course = lesson ? courses.find(c => c.id === lesson.courseId) ?? null : null;
    const rouletteDone = rouletteItem ? isStudyItemDone(rouletteItem) : false;
    const lessonDone = lesson ? lesson.status === 'completed' : false;

    const finishedDay = () => celebrateMilestone("Today's study is done — see you tomorrow! 🎓");

    return {
        ready: hydrated,
        rouletteItem, rouletteDone, lesson, lessonDone, course,
        pending: (rouletteItem && !rouletteDone ? 1 : 0) + (lesson && !lessonDone ? 1 : 0),
        completeRoulette: (origin: HTMLElement) => {
            if (!rouletteItem) return;
            markStudyItemStatus(rouletteItem.id, 'reviewed');
            celebrate('task', origin);
            if (!lesson || lessonDone) finishedDay();
        },
        undoRoulette: () => rouletteItem && markStudyItemStatus(rouletteItem.id, 'pending'),
        completeLesson: (origin: HTMLElement) => {
            if (!lesson) return;
            setLessonStatus(lesson.id, 'completed');
            celebrate('task', origin);
            if (!rouletteItem || rouletteDone) finishedDay();
        },
        undoLesson: () => lesson && setLessonStatus(lesson.id, 'not_started'),
    };
};
