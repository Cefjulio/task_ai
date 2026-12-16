import React, { useEffect, useState } from 'react';
import { Dices, ExternalLink, Plus, Shuffle, Target, WifiOff, Zap } from 'lucide-react';
import { useTaskStore } from '@/store/taskStore';
import { useHydrated } from '@/hooks/useHydrated';
import { TaskFormModal } from '@/components/tasks/TaskFormModal';
import { cn } from '@/components/ui/Button';
import { Task } from '@/types/Task';
import { MiniTab, goTo, readMiniTab } from './miniRoute';
import { RandomTab } from './RandomTab';
import { StudyTab } from './StudyTab';
import { TodayTab } from './TodayTab';

const TABS: { id: MiniTab; label: string; Icon: React.ElementType; active: string }[] = [
    { id: 'today', label: 'Today', Icon: Target, active: 'text-primary' },
    { id: 'random', label: 'Random', Icon: Shuffle, active: 'text-orange-500' },
    { id: 'study', label: 'Study', Icon: Dices, active: 'text-indigo-500' },
];

const today = () => new Date().toLocaleDateString('en-CA');

/** The phone-sized home: Daily Core + Focus, random tasks and today's study, with a way into the full app. */
export const MiniApp: React.FC<{ onOpenFull: () => void }> = ({ onOpenFull }) => {
    const [tab, setTab] = useState<MiniTab>(readMiniTab);
    const [editing, setEditing] = useState<Task | null>(null);
    const [formOpen, setFormOpen] = useState(false);
    const [offline, setOffline] = useState(() => !navigator.onLine);
    const loaded = useHydrated(useTaskStore);
    const setSelectedDate = useTaskStore(s => s.setSelectedDate);

    // The list is always about today, whatever day the full app was last looking at, and moves on at midnight
    useEffect(() => {
        const sync = () => { if (useTaskStore.getState().selectedDate !== today()) setSelectedDate(today()); };
        sync();
        document.addEventListener('visibilitychange', sync);
        const interval = window.setInterval(sync, 60_000);
        return () => { document.removeEventListener('visibilitychange', sync); window.clearInterval(interval); };
    }, [setSelectedDate]);

    useEffect(() => {
        const update = () => setOffline(!navigator.onLine);
        window.addEventListener('online', update);
        window.addEventListener('offline', update);
        return () => { window.removeEventListener('online', update); window.removeEventListener('offline', update); };
    }, []);

    // Back / forward between tabs entries made by the shortcuts
    useEffect(() => {
        const onPop = () => setTab(readMiniTab());
        window.addEventListener('popstate', onPop);
        return () => window.removeEventListener('popstate', onPop);
    }, []);

    const choose = (next: MiniTab) => {
        setTab(next);
        goTo('mini', next, 'replace');
        window.scrollTo({ top: 0 });
    };

    const edit = (task: Task) => { setEditing(task); setFormOpen(true); };
    const create = () => { setEditing(null); setFormOpen(true); };

    return (
        <div className="min-h-screen bg-background-light pb-32 dark:bg-background-dark">
            <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200/60 bg-background-light/90 px-4 py-3 backdrop-blur-xl dark:border-slate-800/60 dark:bg-background-dark/90">
                <div className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-xl border-b-4 border-primary-dark bg-primary">
                        <Zap className="h-5 w-5 fill-current text-white" />
                    </span>
                    <h1 className="text-lg font-black text-slate-900 dark:text-white" style={{ fontFamily: 'Nunito, sans-serif' }}>Taskify</h1>
                </div>
                <button
                    type="button"
                    onClick={onOpenFull}
                    className="flex items-center gap-2 rounded-2xl border-b-4 border-slate-200 bg-white px-4 py-2 text-xs font-extrabold uppercase tracking-wider text-slate-600 active:translate-y-0.5 active:border-b-2 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                    <ExternalLink className="h-4 w-4" /> Open full app
                </button>
            </header>

            {offline && (
                <p role="status" className="flex items-center gap-2 bg-amber-100 px-4 py-2 text-xs font-bold text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
                    <WifiOff className="h-4 w-4 shrink-0" /> You’re offline. Your tasks load and save once you’re back online.
                </p>
            )}

            <main className="mx-auto max-w-2xl px-4 py-5">
                {!loaded ? (
                    <p className="py-10 text-center text-sm font-bold text-slate-400">Loading your tasks…</p>
                ) : (
                    <>
                        {tab === 'today' && <TodayTab onEdit={edit} />}
                        {tab === 'random' && <RandomTab onEdit={edit} />}
                        {tab === 'study' && <StudyTab onOpenFull={onOpenFull} onGoToday={() => choose('today')} />}
                    </>
                )}
            </main>

            {tab !== 'study' && (
                <button
                    type="button"
                    onClick={create}
                    aria-label={tab === 'random' ? 'New random task' : 'New task'}
                    className={cn(
                        'fixed bottom-24 right-4 z-30 rounded-full border-b-4 p-4 text-white shadow-lg active:translate-y-0.5 active:border-b-2',
                        tab === 'random' ? 'border-orange-700 bg-orange-500' : 'border-primary-dark bg-primary'
                    )}
                >
                    <Plus className="h-6 w-6" strokeWidth={3} />
                </button>
            )}

            <nav aria-label="Mini view" className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/70 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/95">
                <div className="mx-auto grid max-w-2xl grid-cols-3">
                    {TABS.map(({ id, label, Icon, active }) => (
                        <button
                            key={id}
                            type="button"
                            onClick={() => choose(id)}
                            aria-current={tab === id ? 'page' : undefined}
                            className={cn('flex flex-col items-center gap-1 py-3 text-xs font-extrabold', tab === id ? active : 'text-slate-400 dark:text-slate-500')}
                        >
                            <Icon className="h-6 w-6" />
                            {label}
                        </button>
                    ))}
                </div>
            </nav>

            <TaskFormModal
                isOpen={formOpen}
                onClose={() => setFormOpen(false)}
                taskToEdit={editing}
                defaultCategory={tab === 'random' ? 'random' : 'dynamic'}
            />
        </div>
    );
};
