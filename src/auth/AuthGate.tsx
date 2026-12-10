import React, { lazy, Suspense, useEffect, useState } from 'react';
import { Zap } from 'lucide-react';
import { supabase } from '@/services/supabase/supabaseClient';
import { SignInScreen } from './SignInScreen';

// Loaded only after sign-in: every data store starts fetching the moment its module is imported,
// so the app must not even be imported while nobody is signed in.
const App = lazy(() => import('@/app/App'));

const Splash: React.FC = () => (
    <div className="flex min-h-screen items-center justify-center bg-background-light dark:bg-background-dark">
        <div className="flex h-14 w-14 animate-pulse items-center justify-center rounded-2xl border-b-4 border-primary-dark bg-primary">
            <Zap className="h-7 w-7 fill-current text-white" />
        </div>
    </div>
);

export const AuthGate: React.FC = () => {
    const [signedIn, setSignedIn] = useState<boolean | null>(null);

    useEffect(() => {
        let wasSignedIn = false;
        const { data } = supabase.auth.onAuthStateChange((_event, session) => {
            if (session) {
                wasSignedIn = true;
                setSignedIn(true);
            } else if (wasSignedIn) {
                window.location.reload(); // signed out: drop everything held in memory
            } else {
                setSignedIn(false);
            }
        });
        return () => data.subscription.unsubscribe();
    }, []);

    if (signedIn === null) return <Splash />;
    if (!signedIn) return <SignInScreen />;
    return (
        <Suspense fallback={<Splash />}>
            <App />
        </Suspense>
    );
};
