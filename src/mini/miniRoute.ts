/** Which screen is showing — kept in the address so the installed app's shortcuts and the Back button work. */
export type View = 'mini' | 'full';
export type MiniTab = 'today' | 'random' | 'study';

const params = () => new URLSearchParams(window.location.search);

export const readView = (): View => (params().get('view') === 'mini' ? 'mini' : 'full');

export const readMiniTab = (): MiniTab => {
    const tab = params().get('tab');
    return tab === 'random' || tab === 'study' ? tab : 'today';
};

const urlFor = (view: View, tab?: MiniTab) => {
    const next = new URLSearchParams();
    next.set('view', view);
    if (view === 'mini' && tab && tab !== 'today') next.set('tab', tab);
    return `${window.location.pathname}?${next.toString()}`;
};

/** Opening another screen is a new history entry (Back returns); switching tabs only rewrites the current one. */
export const goTo = (view: View, tab?: MiniTab, mode: 'push' | 'replace' = 'push') => {
    window.history[mode === 'push' ? 'pushState' : 'replaceState'](null, '', urlFor(view, tab));
};
