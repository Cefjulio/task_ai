import React, { useMemo, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useTasks } from '@/hooks/useTasks';
import { TaskCard } from '@/components/tasks/TaskCard';
import { SearchInput } from '@/components/ui/SearchInput';
import { Task } from '@/types/Task';

const PRIORITY_SCORE: Record<string, number> = { high: 3, middle: 2, low: 1 };

/** The random tasks, in the same order as the Random tab of the full app. */
export const RandomTab: React.FC<{ onEdit: (task: Task) => void }> = ({ onEdit }) => {
    const { tasks } = useTasks();
    const [query, setQuery] = useState('');

    const random = useMemo(() => {
        const q = query.toLowerCase();
        return tasks
            .filter(t => (t.category || (t.priority === 'primary' ? 'dynamic' : 'random')) === 'random' && t.title.toLowerCase().includes(q))
            .sort((a, b) => {
                if (a.status === 'done' && b.status !== 'done') return 1;
                if (b.status === 'done' && a.status !== 'done') return -1;
                const diff = (PRIORITY_SCORE[b.priority] || 0) - (PRIORITY_SCORE[a.priority] || 0);
                return diff || new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
            });
    }, [tasks, query]);

    return (
        <div className="space-y-4">
            <SearchInput value={query} onChange={setQuery} placeholder="Filter random tasks..." />
            <div className="flex items-center justify-between px-1">
                <h2 className="text-sm font-black uppercase tracking-widest text-slate-400">Random tasks</h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500 dark:bg-slate-800">{random.length} total</span>
            </div>
            {random.length === 0 ? (
                <div className="rounded-3xl border-2 border-dashed border-slate-200 px-6 py-12 text-center dark:border-slate-800">
                    <Sparkles className="mx-auto mb-3 h-9 w-9 text-slate-200 dark:text-slate-700" />
                    <p className="font-medium text-slate-500 dark:text-slate-400">No random tasks found.</p>
                </div>
            ) : (
                <div className="flex flex-col gap-4">{random.map(t => <TaskCard key={t.id} task={t} onEdit={onEdit} />)}</div>
            )}
        </div>
    );
};
