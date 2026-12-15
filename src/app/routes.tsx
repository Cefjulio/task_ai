import React, { useEffect, useState } from 'react';
import { Dashboard } from '@/pages/Dashboard';
import { MiniApp } from '@/mini/MiniApp';
import { View, goTo, readView } from '@/mini/miniRoute';

export const AppRoutes: React.FC = () => {
    // The installed app opens the Mini view; a normal browser visit opens the full app, as before.
    const [view, setView] = useState<View>(readView);

    useEffect(() => {
        const onPop = () => setView(readView());
        window.addEventListener('popstate', onPop);
        return () => window.removeEventListener('popstate', onPop);
    }, []);

    const open = (next: View) => {
        goTo(next);
        setView(next);
        window.scrollTo({ top: 0 });
    };

    return view === 'mini'
        ? <MiniApp onOpenFull={() => open('full')} />
        : <Dashboard onOpenMini={() => open('mini')} />;
};
