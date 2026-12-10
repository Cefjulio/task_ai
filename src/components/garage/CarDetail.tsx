import React, { useState } from 'react';
import { ArrowLeft, Car as CarIcon, Settings2 } from 'lucide-react';
import type { Car, ServiceItem } from '@/types/Garage';
import { carName } from './garageLogic';
import { CarFormModal } from './CarFormModal';
import { HistoryTab } from './HistoryTab';
import { ItemFormModal } from './ItemFormModal';
import { OdometerUpdate } from './OdometerUpdate';
import { PlanTab } from './PlanTab';
import { ProblemsTab } from './ProblemsTab';
import { RecordFormModal, type RecordDraft } from './RecordFormModal';
import { SpecsTab } from './SpecsTab';

type Section = 'plan' | 'history' | 'problems' | 'specs';

export const CarDetail: React.FC<{ car: Car; initialItemId: string | null; initialSection: Section; onBack: () => void }> = ({
    car, initialItemId, initialSection, onBack,
}) => {
    const [section, setSection] = useState<Section>(initialSection);
    const [openItemId, setOpenItemId] = useState<string | null>(initialItemId);
    const [draft, setDraft] = useState<RecordDraft | null>(null);
    const [itemForm, setItemForm] = useState<{ item: ServiceItem | null } | null>(null);
    const [editingCar, setEditingCar] = useState(false);
    const openProblems = car.issues.filter(i => !i.fixedOn).length;

    const sections: [Section, string][] = [
        ['plan', 'Plan'],
        ['history', 'History'],
        ['problems', openProblems ? `Problems (${openProblems})` : 'Problems'],
        ['specs', 'Specs'],
    ];

    return (
        <div className="mx-auto max-w-3xl space-y-4">
            <div className="flex items-center gap-3">
                <button type="button" onClick={onBack} aria-label="Back to all cars" className="rounded-2xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <ArrowLeft className="h-6 w-6" />
                </button>
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-white" style={{ background: car.color }}>
                    <CarIcon className="h-6 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                    <h2 className="break-words text-lg font-black leading-tight sm:text-xl text-slate-900 dark:text-white">{carName(car)}</h2>
                    <p className="truncate text-xs font-bold text-slate-400">
                        {(car.nickname ? [car.year, car.make, car.model, car.engine] : [car.engine, car.plate]).filter(Boolean).join(' ')}
                    </p>
                </div>
                <button type="button" onClick={() => setEditingCar(true)} aria-label="Car details" className="rounded-2xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800">
                    <Settings2 className="h-6 w-6" />
                </button>
            </div>

            <OdometerUpdate car={car} />

            <div className="flex gap-1 rounded-2xl bg-slate-100 p-1 dark:bg-slate-800" role="tablist">
                {sections.map(([id, label]) => (
                    <button
                        key={id}
                        type="button"
                        role="tab"
                        aria-selected={section === id}
                        onClick={() => setSection(id)}
                        className={`flex-auto whitespace-nowrap rounded-xl px-1 py-2 text-xs font-extrabold sm:text-sm ${section === id ? 'bg-white text-slate-900 shadow dark:bg-slate-900 dark:text-white' : 'text-slate-400'}`}
                    >
                        {label}
                    </button>
                ))}
            </div>

            {section === 'plan' && (
                <PlanTab
                    car={car}
                    openItemId={openItemId}
                    setOpenItemId={setOpenItemId}
                    onLog={itemIds => setDraft({ itemIds })}
                    onEditItem={item => setItemForm({ item })}
                />
            )}
            {section === 'history' && <HistoryTab car={car} onLog={() => setDraft({})} onEdit={record => setDraft({ record })} />}
            {section === 'problems' && <ProblemsTab car={car} onFix={issue => setDraft({ type: 'repair', issue })} />}
            {section === 'specs' && <SpecsTab car={car} />}

            {draft && <RecordFormModal car={car} draft={draft} onClose={() => setDraft(null)} />}
            {itemForm && <ItemFormModal car={car} item={itemForm.item} onClose={() => setItemForm(null)} />}
            {editingCar && <CarFormModal car={car} onClose={() => setEditingCar(false)} onDeleted={onBack} />}
        </div>
    );
};
