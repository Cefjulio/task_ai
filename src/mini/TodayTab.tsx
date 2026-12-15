import React, { useMemo } from 'react';
import { Target } from 'lucide-react';
import { useTasks } from '@/hooks/useTasks';
import { useTaskStore } from '@/store/taskStore';
import { useDynamicViewStore } from '@/store/dynamicViewStore';
import { isTaskDueOn } from '@/features/tasks/frequencyEngine';
import { getTaskStatusForDate } from '@/utils/taskHelpers';
import { DailyCoreList } from '@/components/tasks/DailyCoreList';
import { StreakChip } from '@/components/tasks/StreakChip';
import { cn } from '@/components/ui/Button';
import { Task } from '@/types/Task';

/** Today's Daily Core with the Focus lane — the same list as the Dynamic tab of the full app. */
export const TodayTab: React.FC<{ onEdit: (task: Task) => void }> = ({ onEdit }) => {
    const { tasks } = useTasks();
    const date = useTaskStore(s => s.selectedDate);
    const focusMode = useDynamicViewStore(s => s.focusMode);
    const toggleFocusMode = useDynamicViewStore(s => s.toggleFocusMode);

    const dueToday = useMemo(
        () => tasks.filter(t => t.priority === 'primary' && (t.category || 'dynamic') === 'dynamic' && isTaskDueOn(t, date)),
        [tasks, date]
    );
    const done = dueToday.filter(t => getTaskStatusForDate(t, date) === 'done').length;

    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                    <h2 className="whitespace-nowrap text-lg font-black text-slate-900 dark:text-slate-50">Daily Core</h2>
                    <span className="shrink-0 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">{done}/{dueToday.length}</span>
                    <StreakChip />
                </div>
                <button
                    type="button"
                    onClick={toggleFocusMode}
                    aria-pressed={focusMode}
                    title="Focus mode: hide everything else until today's Focus tasks are done"
                    className={cn(
                        'flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold uppercase tracking-wider transition-colors',
                        focusMode ? 'bg-primary text-white shadow-sm' : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                    )}
                >
                    <Target className="h-3.5 w-3.5" /> Focus
                </button>
            </div>
            <DailyCoreList tasks={dueToday} allDue={dueToday} date={date} onEdit={onEdit} emptyMessage="No core tasks scheduled for today." />
        </div>
    );
};
