export type DistanceUnit = 'mi' | 'km';
export type Powertrain = 'gas' | 'diesel' | 'hybrid' | 'electric';
export type Transmission = 'automatic' | 'manual' | 'cvt';
export type Drivetrain = 'fwd' | 'rwd' | 'awd';
export type TimingDrive = 'belt' | 'chain' | 'unknown';
export type ServiceTier = 'check' | 'minor' | 'intermediate' | 'major' | 'long';
export type RecordType = 'maintenance' | 'repair';

/** One thing to do regularly. Due by distance or months, whichever comes first. */
export interface ServiceItem {
    id: string;
    name: string;
    tier: ServiceTier;
    everyDistance: number | null; // in the car's unit
    everyMonths: number | null;
    steps: string[]; // what to actually do
    parts: string; // parts / fluids to buy
    note?: string;
    severeSensitive: boolean; // shortened when the car is driven in severe conditions
}

/** Something that was done: a service visit or a repair. May cover several plan items. */
export interface ServiceRecord {
    id: string;
    type: RecordType;
    title: string;
    date: string; // YYYY-MM-DD
    odometer: number | null;
    itemIds: string[];
    checkedItemIds?: string[]; // those of itemIds that were inspected and left in place
    cost: number | null;
    shop: string;
    notes: string;
}

export interface CarIssue {
    id: string;
    title: string;
    notes: string;
    noticedOn: string; // YYYY-MM-DD
    fixedOn: string | null;
    recordId: string | null; // the repair that fixed it
}

export interface OdometerReading {
    date: string; // YYYY-MM-DD
    value: number;
}

export interface CarSpecs {
    oilType: string;
    oilCapacity: string;
    oilFilter: string;
    coolant: string;
    transmissionFluid: string;
    tireSize: string;
    tirePressureFront: string;
    tirePressureRear: string;
    battery: string;
    wipers: string;
    notes: string;
}

export interface Car {
    id: string;
    nickname: string;
    year: number | null;
    make: string;
    model: string;
    engine: string;
    powertrain: Powertrain;
    transmission: Transmission;
    drivetrain: Drivetrain;
    timing: TimingDrive;
    unit: DistanceUnit;
    plate: string;
    vin: string;
    color: string; // hex
    severe: boolean;
    yearlyDistance: number | null; // rough guess, used until there are enough odometer readings
    specs: CarSpecs;
    readings: OdometerReading[];
    items: ServiceItem[];
    records: ServiceRecord[];
    issues: CarIssue[];
    createdAt: string; // ISO
    updatedAt: string; // ISO
}
