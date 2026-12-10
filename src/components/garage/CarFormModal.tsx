import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';
import toast from 'react-hot-toast';
import { useGarageStore } from '@/store/garageStore';
import type { Car, DistanceUnit, Drivetrain, Powertrain, TimingDrive, Transmission } from '@/types/Garage';
import { DUO_COLORS } from '@/utils/duoColors';
import { carName, toDay } from './garageLogic';
import { defaultPlan } from './maintenanceTemplates';
import { Field, Sheet, btn, input } from './ui';

const emptySpecs = {
    oilType: '', oilCapacity: '', oilFilter: '', coolant: '', transmissionFluid: '', tireSize: '',
    tirePressureFront: '', tirePressureRear: '', battery: '', wipers: '', notes: '',
};

const toNumber = (text: string): number | null => {
    const n = Number(text.replace(/[,\s]/g, ''));
    return text.trim() && Number.isFinite(n) && n >= 0 ? n : null;
};

/** Add a car, or edit its details. */
export const CarFormModal: React.FC<{ car: Car | null; onClose: () => void; onSaved?: (id: string) => void; onDeleted?: () => void }> = ({
    car, onClose, onSaved, onDeleted,
}) => {
    const { cars, addCar, updateCar, removeCar } = useGarageStore();
    const [form, setForm] = useState({
        nickname: car?.nickname ?? '',
        year: car?.year ? String(car.year) : '',
        make: car?.make ?? '',
        model: car?.model ?? '',
        engine: car?.engine ?? '',
        powertrain: car?.powertrain ?? ('gas' as Powertrain),
        transmission: car?.transmission ?? ('automatic' as Transmission),
        drivetrain: car?.drivetrain ?? ('fwd' as Drivetrain),
        timing: car?.timing ?? ('unknown' as TimingDrive),
        unit: car?.unit ?? cars[cars.length - 1]?.unit ?? ('mi' as DistanceUnit),
        plate: car?.plate ?? '',
        vin: car?.vin ?? '',
        color: car?.color ?? DUO_COLORS[cars.length % DUO_COLORS.length].base,
        severe: car?.severe ?? false,
        yearly: car?.yearlyDistance ? String(car.yearlyDistance) : '',
        odometer: '',
    });
    const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm(f => ({ ...f, [key]: value }));
    const [error, setError] = useState('');

    const save = () => {
        if (!form.make.trim() && !form.nickname.trim()) return setError('Give the car at least a make or a nickname.');
        const details = {
            nickname: form.nickname.trim(),
            year: toNumber(form.year),
            make: form.make.trim(),
            model: form.model.trim(),
            engine: form.engine.trim(),
            powertrain: form.powertrain,
            transmission: form.transmission,
            drivetrain: form.drivetrain,
            timing: form.timing,
            unit: form.unit,
            plate: form.plate.trim(),
            vin: form.vin.trim().toUpperCase(),
            color: form.color,
            severe: form.severe,
            yearlyDistance: toNumber(form.yearly),
        };
        if (car) {
            void updateCar(car.id, c => ({ ...c, ...details }));
        } else {
            const odometer = toNumber(form.odometer);
            if (odometer == null) return setError('Enter the current odometer reading. The countdowns need it.');
            const now = new Date().toISOString();
            const id = uuidv4();
            void addCar({
                ...details,
                id,
                specs: emptySpecs,
                readings: [{ date: toDay(), value: odometer }],
                items: defaultPlan(details, uuidv4),
                records: [],
                issues: [],
                createdAt: now,
                updatedAt: now,
            });
            toast.success('Car added with a starter maintenance plan');
            onSaved?.(id);
        }
        onClose();
    };

    const remove = () => {
        if (!car) return;
        if (!window.confirm(`Delete ${carName(car)} with all its history? This can’t be undone.`)) return;
        void removeCar(car.id);
        onClose();
        onDeleted?.();
    };

    return (
        <Sheet
            title={car ? 'Car details' : 'Add a car'}
            onClose={onClose}
            onSubmit={save}
            footer={
                <>
                    {car && (
                        <button type="button" onClick={remove} className={`${btn.danger} mr-auto`}>
                            <Trash2 className="h-4 w-4" /> Delete car
                        </button>
                    )}
                    <button type="button" onClick={onClose} className={btn.plain}>Cancel</button>
                    <button type="submit" className={btn.primary}>{car ? 'Save' : 'Add car'}</button>
                </>
            }
        >
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Field label="Year">
                    <input className={input} inputMode="numeric" value={form.year} onChange={e => set('year', e.target.value)} placeholder="2018" />
                </Field>
                <Field label="Make">
                    <input className={input} value={form.make} onChange={e => set('make', e.target.value)} placeholder="Toyota" />
                </Field>
                <Field label="Model">
                    <input className={input} value={form.model} onChange={e => set('model', e.target.value)} placeholder="Corolla" />
                </Field>
                <Field label="Engine">
                    <input className={input} value={form.engine} onChange={e => set('engine', e.target.value)} placeholder="1.8L" />
                </Field>
            </div>

            <Field label="Nickname (optional)">
                <input className={input} value={form.nickname} onChange={e => set('nickname', e.target.value)} placeholder="Daily driver" />
            </Field>

            <div className="grid grid-cols-2 gap-3">
                {!car && (
                    <Field label="Odometer now">
                        <input className={input} inputMode="numeric" value={form.odometer} onChange={e => set('odometer', e.target.value)} placeholder="48500" />
                    </Field>
                )}
                <Field label="Distance unit" hint={car ? 'Set when the car was added' : undefined}>
                    <select className={input} value={form.unit} disabled={!!car} onChange={e => set('unit', e.target.value as DistanceUnit)}>
                        <option value="mi">Miles</option>
                        <option value="km">Kilometers</option>
                    </select>
                </Field>
                <Field label={`Driven per year (${form.unit})`} hint="A guess is fine">
                    <input className={input} inputMode="numeric" value={form.yearly} onChange={e => set('yearly', e.target.value)} placeholder={form.unit === 'mi' ? '12000' : '19000'} />
                </Field>
            </div>

            <div className="grid grid-cols-2 gap-3">
                <Field label="Fuel / power">
                    <select className={input} value={form.powertrain} onChange={e => set('powertrain', e.target.value as Powertrain)}>
                        <option value="gas">Gasoline</option>
                        <option value="diesel">Diesel</option>
                        <option value="hybrid">Hybrid</option>
                        <option value="electric">Electric</option>
                    </select>
                </Field>
                <Field label="Transmission">
                    <select className={input} value={form.transmission} onChange={e => set('transmission', e.target.value as Transmission)}>
                        <option value="automatic">Automatic</option>
                        <option value="manual">Manual</option>
                        <option value="cvt">CVT</option>
                    </select>
                </Field>
                <Field label="Drive">
                    <select className={input} value={form.drivetrain} onChange={e => set('drivetrain', e.target.value as Drivetrain)}>
                        <option value="fwd">Front-wheel</option>
                        <option value="rwd">Rear-wheel</option>
                        <option value="awd">All / 4-wheel</option>
                    </select>
                </Field>
                <Field label="Timing belt or chain?">
                    <select className={input} value={form.timing} onChange={e => set('timing', e.target.value as TimingDrive)}>
                        <option value="unknown">Not sure</option>
                        <option value="belt">Belt</option>
                        <option value="chain">Chain</option>
                    </select>
                </Field>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Plate (optional)">
                    <input className={input} value={form.plate} onChange={e => set('plate', e.target.value)} />
                </Field>
                <Field label="VIN (optional)">
                    <input className={input} value={form.vin} maxLength={17} onChange={e => set('vin', e.target.value)} />
                </Field>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border-2 border-[#E5E5E5] p-3 dark:border-slate-700">
                <input type="checkbox" checked={form.severe} onChange={e => set('severe', e.target.checked)} className="mt-1 h-5 w-5 accent-[#58CC02]" />
                <span>
                    <span className="block text-sm font-extrabold text-slate-800 dark:text-slate-100">Severe driving</span>
                    <span className="block text-xs font-bold text-slate-400">
                        Mostly short trips, stop-and-go, extreme heat or cold, dust, or towing. Shortens oil, filter, brake and fluid intervals by about 30%.
                    </span>
                </span>
            </label>

            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Card colour">
                {DUO_COLORS.map(c => (
                    <button
                        key={c.name}
                        type="button"
                        role="radio"
                        aria-checked={form.color === c.base}
                        aria-label={c.name}
                        onClick={() => set('color', c.base)}
                        className={`h-8 w-8 rounded-full border-b-4 ${form.color === c.base ? 'ring-4 ring-slate-300 dark:ring-slate-600' : ''}`}
                        style={{ background: c.base, borderColor: c.shade }}
                    />
                ))}
            </div>

            {error && <p role="alert" className="rounded-xl bg-[#FFDFE0] px-3 py-2 text-sm font-bold text-[#EA2B2B]">{error}</p>}
        </Sheet>
    );
};
