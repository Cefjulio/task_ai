import React, { useState } from 'react';
import { Gauge } from 'lucide-react';
import toast from 'react-hot-toast';
import { useGarageStore } from '@/store/garageStore';
import type { Car } from '@/types/Garage';
import { estimatedOdometer, latestReading, odometerIsStale, toDay, withReading } from './garageLogic';
import { btn, card, input, num, prettyDate } from './ui';

export const OdometerUpdate: React.FC<{ car: Car }> = ({ car }) => {
    const updateCar = useGarageStore(s => s.updateCar);
    const [value, setValue] = useState('');
    const latest = latestReading(car);
    const estimate = estimatedOdometer(car);
    const isEstimate = latest != null && estimate !== latest.value;

    const save = (e: React.FormEvent) => {
        e.preventDefault();
        const reading = Number(value.replace(/[,\s]/g, ''));
        if (!value.trim() || !Number.isFinite(reading) || reading < 0) return toast.error('Enter the number on the odometer.');
        if (latest && reading < latest.value && !window.confirm(`That is lower than your last reading (${num(latest.value)}). Save it anyway?`)) return;
        // A lower number today is a correction: drop today's higher entry
        void updateCar(car.id, c => withReading(c, { date: toDay(), value: reading }));
        setValue('');
        toast.success('Odometer updated');
    };

    return (
        <div className={`${card} flex flex-wrap items-center gap-3 p-4`}>
            <Gauge className="h-8 w-8 shrink-0 text-[#1CB0F6]" />
            <div className="min-w-0 flex-1">
                <p className="text-xl font-black text-slate-900 dark:text-white">
                    {estimate == null ? 'No reading yet' : `${isEstimate ? '≈ ' : ''}${num(estimate)} ${car.unit}`}
                </p>
                {latest && (
                    <p className={`text-xs font-bold ${odometerIsStale(car) ? 'text-[#B86E00]' : 'text-slate-400'}`}>
                        Last reading {num(latest.value)} on {prettyDate(latest.date)}
                        {odometerIsStale(car) && ' · please update it'}
                    </p>
                )}
            </div>
            <form onSubmit={save} className="flex w-full gap-2 sm:w-auto">
                <input className={`${input} sm:w-36`} inputMode="numeric" value={value} onChange={e => setValue(e.target.value)} placeholder="New reading" aria-label="New odometer reading" />
                <button type="submit" className={`${btn.blue} shrink-0`}>Update</button>
            </form>
        </div>
    );
};
