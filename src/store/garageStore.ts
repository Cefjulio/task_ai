import { create } from 'zustand';
import toast from 'react-hot-toast';
import { supabase } from '@/services/supabase/supabaseClient';
import type { Car } from '@/types/Garage';
import { currentName } from '@/components/garage/maintenanceTemplates';

/**
 * Cars are stored one row each in `garage_cars`, so editing one never rewrites the others.
 * The database is the only copy: nothing is cached in the browser.
 */

export type GarageStatus = 'loading' | 'ready' | 'needs-setup' | 'error';

interface GarageState {
    cars: Car[];
    status: GarageStatus;
    load: () => Promise<void>;
    addCar: (car: Car) => Promise<boolean>;
    updateCar: (id: string, change: (car: Car) => Car) => Promise<boolean>;
    removeCar: (id: string) => Promise<boolean>;
}

const missingTable = (error: { code?: string; message?: string }) =>
    error.code === '42P01' || error.code === 'PGRST205' || /garage_cars.*(not exist|schema cache)|could not find the table/i.test(error.message ?? '');

// Writes run one after another, so a slow older save can never land on top of a newer one
let queue: Promise<unknown> = Promise.resolve();
let pending = 0;

export const useGarageStore = create<GarageState>((set, get) => {
    const write = (run: () => PromiseLike<{ error: { message: string } | null }>): Promise<boolean> => {
        pending += 1;
        const result = queue.then(async () => {
            try {
                const { error } = await run();
                if (error) throw new Error(error.message);
                return true;
            } catch (e) {
                console.error('Garage save failed', e);
                toast.error('Couldn’t save that change. Check your connection and try again.');
                return false;
            } finally {
                pending -= 1;
            }
        });
        queue = result;
        // After a failure, show what is really saved
        void result.then(ok => { if (!ok && pending === 0) void get().load(); });
        return result;
    };

    const upsert = (car: Car) =>
        write(() => supabase.from('garage_cars').upsert({ id: car.id, data: car, updated_at: car.updatedAt }));

    return {
        cars: [],
        status: 'loading',

        load: async () => {
            const { data, error } = await supabase.from('garage_cars').select('data');
            if (pending > 0) return; // a save is in flight: what we just read may already be old
            if (error) {
                if (missingTable(error)) set({ status: 'needs-setup' });
                else if (get().status !== 'ready') set({ status: 'error' });
                return;
            }
            const cars = (data ?? [])
                .map(row => row.data as Car)
                .map(car => ({ ...car, items: car.items.map(item => ({ ...item, name: currentName(item.name) })) }))
                .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
            set({ cars, status: 'ready' });
        },

        addCar: car => {
            set({ cars: [...get().cars, car] });
            return upsert(car);
        },

        updateCar: (id, change) => {
            const current = get().cars.find(c => c.id === id);
            if (!current) return Promise.resolve(false);
            const next = { ...change(current), id, updatedAt: new Date().toISOString() };
            set({ cars: get().cars.map(c => (c.id === id ? next : c)) });
            return upsert(next);
        },

        removeCar: id => {
            set({ cars: get().cars.filter(c => c.id !== id) });
            return write(() => supabase.from('garage_cars').delete().eq('id', id));
        },
    };
});

void useGarageStore.getState().load();

// Pick up changes made on another device when you come back to this one
if (typeof window !== 'undefined') {
    window.addEventListener('focus', () => void useGarageStore.getState().load());
}
