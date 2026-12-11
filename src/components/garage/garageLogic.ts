import type { Car, CarIssue, OdometerReading, ServiceItem, ServiceRecord } from '../../types/Garage';

/** Pure countdown maths. Dates are local calendar days written YYYY-MM-DD. */

const DAY = 86_400_000;

export const toDay = (d: Date = new Date()): string =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const parse = (day: string): number => {
    const [y, m, d] = day.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
};
const format = (ms: number): string => new Date(ms).toISOString().slice(0, 10);

export const daysBetween = (from: string, to: string): number => Math.round((parse(to) - parse(from)) / DAY);
export const addDays = (day: string, days: number): string => format(parse(day) + days * DAY);

/** Same day-of-month `months` later, clamped to the end of shorter months. */
export const addMonths = (day: string, months: number): string => {
    const [y, m, d] = day.split('-').map(Number);
    const lastDay = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
    return format(Date.UTC(y, m - 1 + months, Math.min(d, lastDay)));
};

// ── Odometer ──────────────────────────────────────────────────────────────────

/** Manual readings plus the odometer written on service records, oldest first. */
export const allReadings = (car: Car): OdometerReading[] =>
    [
        ...car.readings,
        ...car.records.filter(r => r.odometer != null).map(r => ({ date: r.date, value: r.odometer as number })),
    ].sort((a, b) => a.date.localeCompare(b.date) || a.value - b.value);

export const latestReading = (car: Car): OdometerReading | null => {
    const readings = allReadings(car);
    return readings.length ? readings[readings.length - 1] : null;
};

/** Distance per day: from your readings once they span two weeks, else from the yearly guess. */
export const dailyAverage = (car: Car, today: string = toDay()): number | null => {
    const recent = allReadings(car).filter(r => daysBetween(r.date, today) <= 540);
    if (recent.length >= 2) {
        const first = recent[0];
        const last = recent[recent.length - 1];
        const span = daysBetween(first.date, last.date);
        if (span >= 14 && last.value > first.value) return (last.value - first.value) / span;
    }
    return car.yearlyDistance ? car.yearlyDistance / 365 : null;
};

/** Where the odometer probably is today. */
export const estimatedOdometer = (car: Car, today: string = toDay()): number | null => {
    const latest = latestReading(car);
    if (!latest) return null;
    const average = dailyAverage(car, today);
    if (!average) return latest.value;
    return Math.round(latest.value + average * Math.max(0, daysBetween(latest.date, today)));
};

// ── Countdown ─────────────────────────────────────────────────────────────────

export type DueStatus = 'overdue' | 'soon' | 'unknown' | 'ok';

export interface ItemDue {
    item: ServiceItem;
    status: DueStatus;
    last: ServiceRecord | null;
    everyDistance: number | null; // after the severe-driving adjustment
    everyMonths: number | null;
    dueOdometer: number | null;
    distanceLeft: number | null;
    dueDate: string | null; // earliest of the time limit and the predicted distance date
    daysLeft: number | null;
    progress: number; // 0 = just done, 1 = due, >1 = overdue
}

export const effectiveInterval = (car: Pick<Car, 'severe'>, item: ServiceItem) => {
    if (!car.severe || !item.severeSensitive) {
        return { everyDistance: item.everyDistance, everyMonths: item.everyMonths };
    }
    return {
        everyDistance: item.everyDistance ? Math.max(500, Math.round((item.everyDistance * 0.7) / 500) * 500) : null,
        everyMonths: item.everyMonths ? Math.max(1, Math.round(item.everyMonths * 0.7)) : null,
    };
};

/** The most recent record that included this item. On the same day, the one entered last wins a tie. */
export const lastDone = (car: Car, itemId: string): ServiceRecord | null =>
    car.records
        .filter(r => r.itemIds.includes(itemId))
        .reverse()
        .sort((a, b) => b.date.localeCompare(a.date) || (a.odometer != null && b.odometer != null ? b.odometer - a.odometer : 0))[0] ?? null;

/** True when that visit only inspected the item and found it fine. */
export const wasChecked = (record: ServiceRecord | null, itemId: string): boolean => !!record?.checkedItemIds?.includes(itemId);

/** "Rotate tires, Replace wiper blades (checked OK)" */
export const workTitle = (items: ServiceItem[], itemIds: string[], checkedIds: string[]): string =>
    items
        .filter(i => itemIds.includes(i.id))
        .map(i => (checkedIds.includes(i.id) ? `${i.name} (checked OK)` : i.name))
        .join(', ');

export const itemDue = (car: Car, item: ServiceItem, today: string = toDay()): ItemDue => {
    const { everyDistance, everyMonths } = effectiveInterval(car, item);
    const last = lastDone(car, item.id);
    const base: ItemDue = {
        item, status: 'unknown', last, everyDistance, everyMonths,
        dueOdometer: null, distanceLeft: null, dueDate: null, daysLeft: null, progress: 0,
    };
    if (!last) return base;

    let timeDue: string | null = null;
    let timeProgress = 0;
    if (everyMonths) {
        timeDue = addMonths(last.date, everyMonths);
        const total = Math.max(1, daysBetween(last.date, timeDue));
        timeProgress = daysBetween(last.date, today) / total;
    }

    let dueOdometer: number | null = null;
    let distanceLeft: number | null = null;
    let distanceDue: string | null = null;
    let distanceProgress = 0;
    const current = estimatedOdometer(car, today);
    if (everyDistance && last.odometer != null && current != null) {
        dueOdometer = last.odometer + everyDistance;
        distanceLeft = dueOdometer - current;
        distanceProgress = (current - last.odometer) / everyDistance;
        const average = dailyAverage(car, today);
        if (average) distanceDue = addDays(today, Math.max(-3650, Math.min(3650, Math.round(distanceLeft / average))));
    }

    // Neither limit can be worked out (e.g. a distance-only item logged without an odometer)
    if (!timeDue && distanceLeft == null) return base;

    const dueDate = [timeDue, distanceDue].filter((d): d is string => !!d).sort()[0] ?? null;
    const timeLeft = timeDue ? daysBetween(today, timeDue) : null;

    const soonDistance = everyDistance ? Math.min(car.unit === 'km' ? 1200 : 750, everyDistance * 0.15) : 0;
    const soonDays = everyMonths ? Math.min(30, Math.round(everyMonths * 30 * 0.2)) : 0;

    let status: DueStatus = 'ok';
    if ((distanceLeft != null && distanceLeft <= 0) || (timeLeft != null && timeLeft <= 0)) status = 'overdue';
    else if ((distanceLeft != null && distanceLeft <= soonDistance) || (timeLeft != null && timeLeft <= soonDays)) status = 'soon';

    return {
        ...base,
        status,
        dueOdometer,
        distanceLeft,
        dueDate,
        daysLeft: dueDate ? daysBetween(today, dueDate) : null,
        progress: Math.max(0, timeProgress, distanceProgress),
    };
};

const RANK: Record<DueStatus, number> = { overdue: 0, soon: 1, unknown: 2, ok: 3 };

const TIER_ORDER = ['check', 'minor', 'intermediate', 'major', 'long'];

/** Every plan item, most urgent first; ties go routine work first. */
export const carPlan = (car: Car, today: string = toDay()): ItemDue[] =>
    car.items
        .map(item => itemDue(car, item, today))
        .sort((a, b) => RANK[a.status] - RANK[b.status] || b.progress - a.progress || TIER_ORDER.indexOf(a.item.tier) - TIER_ORDER.indexOf(b.item.tier));

export interface CarHealth {
    overdue: number;
    soon: number;
    unknown: number;
    ok: number;
    openIssues: number;
}

export const carHealth = (car: Car, today: string = toDay()): CarHealth => {
    const health: CarHealth = { overdue: 0, soon: 0, unknown: 0, ok: 0, openIssues: car.issues.filter(i => !i.fixedOn).length };
    for (const due of carPlan(car, today)) health[due.status] += 1;
    return health;
};

/** True when the mileage countdowns are running on an old reading. */
export const odometerIsStale = (car: Car, today: string = toDay()): boolean => {
    const latest = latestReading(car);
    return !latest || daysBetween(latest.date, today) > 30;
};

// ── Entry form ────────────────────────────────────────────────────────────────

export interface EntryNumbers {
    reading: number | null;
    price: number | null;
    /** Set when the odometer would run backwards, which is usually a typo. */
    lowerThan: OdometerReading | null;
}

/** Checks what was typed for a visit. Returns the problem as text, or the numbers. */
export const readEntry = (car: Car, date: string, odometer: string, cost: string, today: string = toDay()): string | EntryNumbers => {
    if (!date) return 'Pick the date it was done.';
    if (date > today) return 'That date is in the future.';
    const reading = odometer.trim() ? Number(odometer.replace(/[,\s]/g, '')) : null;
    if (reading != null && !(Number.isFinite(reading) && reading >= 0)) return 'The odometer must be a number.';
    const price = cost.trim() ? Number(cost.replace(/[,\s$]/g, '')) : null;
    if (price != null && !(Number.isFinite(price) && price >= 0)) return 'The cost must be a number.';
    const latest = latestReading(car);
    const lowerThan = reading != null && latest && date >= latest.date && reading < latest.value ? latest : null;
    return { reading, price, lowerThan };
};

// ── Changes ───────────────────────────────────────────────────────────────────

/** Add or replace a record; optionally mark a problem as fixed by it. */
export const withRecord = (car: Car, record: ServiceRecord, issueId?: string | null): Car => ({
    ...car,
    records: [...car.records.filter(r => r.id !== record.id), record],
    issues: issueId
        ? car.issues.map(i => (i.id === issueId ? { ...i, fixedOn: record.date, recordId: record.id } : i))
        : car.issues,
});

/** Removing a record re-opens any problem it had fixed. */
export const withoutRecord = (car: Car, recordId: string): Car => ({
    ...car,
    records: car.records.filter(r => r.id !== recordId),
    issues: car.issues.map((i: CarIssue) => (i.recordId === recordId ? { ...i, fixedOn: null, recordId: null } : i)),
});

/** One reading per day: today's newer entry replaces the earlier one. */
export const withReading = (car: Car, reading: OdometerReading): Car => ({
    ...car,
    readings: [...car.readings.filter(r => r.date !== reading.date), reading].sort((a, b) => a.date.localeCompare(b.date)),
});

export const totalSpent = (records: ServiceRecord[], year?: number): number =>
    records
        .filter(r => year == null || r.date.startsWith(`${year}-`))
        .reduce((sum, r) => sum + (r.cost ?? 0), 0);

export const carName = (car: Pick<Car, 'nickname' | 'year' | 'make' | 'model'>): string =>
    car.nickname.trim() || [car.year, car.make, car.model].filter(Boolean).join(' ') || 'My car';
