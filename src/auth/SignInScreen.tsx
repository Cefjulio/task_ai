import React, { useState } from 'react';
import { Lock, Zap } from 'lucide-react';
import { supabase } from '@/services/supabase/supabaseClient';

const field =
    'w-full rounded-2xl border-2 border-[#E5E5E5] bg-white px-4 py-3 text-base font-bold text-slate-900 placeholder:text-slate-400 focus:border-[#1CB0F6] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white';

/** The only way in. There is deliberately no "create account": this app has one owner. */
export const SignInScreen: React.FC = () => {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        const { error: failure } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (failure) {
            setError(
                /invalid login credentials/i.test(failure.message)
                    ? 'That email and password don’t match.'
                    : failure.message
            );
            setBusy(false);
        }
        // On success AuthGate swaps this screen for the app
    };

    return (
        <main className="flex min-h-screen items-center justify-center bg-background-light p-4 dark:bg-background-dark">
            <form
                onSubmit={submit}
                className="w-full max-w-sm space-y-5 rounded-3xl border-2 border-b-4 border-[#E5E5E5] bg-white p-6 dark:border-slate-700 dark:bg-slate-900"
            >
                <div className="flex flex-col items-center gap-2 text-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-b-4 border-primary-dark bg-primary">
                        <Zap className="h-7 w-7 fill-current text-white" />
                    </div>
                    <h1 className="text-2xl font-black text-slate-900 dark:text-white">Taskify</h1>
                    <p className="text-sm font-bold text-slate-400">Sign in to your command center</p>
                </div>

                <div className="space-y-3">
                    <label className="block">
                        <span className="sr-only">Email</span>
                        <input
                            type="email"
                            name="email"
                            autoComplete="username"
                            required
                            value={email}
                            onChange={e => setEmail(e.target.value)}
                            placeholder="Email"
                            className={field}
                        />
                    </label>
                    <label className="block">
                        <span className="sr-only">Password</span>
                        <input
                            type="password"
                            name="password"
                            autoComplete="current-password"
                            required
                            value={password}
                            onChange={e => setPassword(e.target.value)}
                            placeholder="Password"
                            className={field}
                        />
                    </label>
                </div>

                {error && (
                    <p role="alert" className="rounded-xl bg-[#FFDFE0] px-3 py-2 text-sm font-bold text-[#EA2B2B]">
                        {error}
                    </p>
                )}

                <button
                    type="submit"
                    disabled={busy}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-[#58A700] bg-[#58CC02] py-3 text-sm font-extrabold uppercase tracking-wider text-white transition-all active:translate-y-0.5 active:border-b-2 disabled:opacity-60"
                >
                    <Lock className="h-4 w-4" />
                    {busy ? 'Signing in…' : 'Sign in'}
                </button>
            </form>
        </main>
    );
};
