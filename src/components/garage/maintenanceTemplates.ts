import type { Car, ServiceItem, ServiceTier } from '../../types/Garage';

/**
 * A mechanic's starting plan. Intervals are common defaults, NOT the manufacturer's figures for a
 * particular car — every one of them is editable, and the owner's manual wins.
 */
interface Template {
    key: string;
    name: string;
    tier: ServiceTier;
    mi: number | null;
    km: number | null;
    months: number | null;
    steps: string[];
    parts: string;
    note?: string;
    severe?: boolean;
    when?: (car: Pick<Car, 'powertrain' | 'transmission' | 'drivetrain' | 'timing'>) => boolean;
}

type Spec = Parameters<NonNullable<Template['when']>>[0];
const hasEngine = (c: Spec) => c.powertrain !== 'electric';
const hasSparkPlugs = (c: Spec) => c.powertrain === 'gas' || c.powertrain === 'hybrid';

const TEMPLATES: Template[] = [
    {
        key: 'monthly-check', name: 'Check tire pressure, fluids & lights', tier: 'check', mi: null, km: null, months: 1,
        steps: [
            'Check tire pressures cold, including the spare',
            'Check engine oil, coolant, brake fluid and washer fluid levels',
            'Test headlights, brake lights, turn signals',
            'Look under the car for fresh drips or puddles',
        ],
        parts: 'Tire gauge, washer fluid',
    },
    {
        key: 'oil', name: 'Change engine oil & filter', tier: 'minor', mi: 5000, km: 8000, months: 6, severe: true, when: hasEngine,
        steps: [
            'Warm the engine a few minutes, then switch off',
            'Drain the old oil and replace the drain-plug washer',
            'Replace the oil filter (oil the new gasket first)',
            'Fill to the specified capacity and check the dipstick',
            'Run it, look for leaks, reset the oil-life reminder',
        ],
        parts: 'Oil (grade from the manual), oil filter, drain-plug washer',
        note: 'Many full-synthetic cars allow 7,500–10,000 mi. Follow your manual.',
    },
    {
        key: 'rotation', name: 'Rotate tires', tier: 'minor', mi: 5000, km: 8000, months: 6,
        steps: [
            'Rotate in the pattern for your drivetrain (see manual)',
            'Check tread depth on all four tires',
            'Look for uneven wear, cuts or bulges',
            'Torque the wheel nuts to spec and set pressures',
        ],
        parts: 'None (torque wrench)',
    },
    {
        key: 'brakes', name: 'Inspect brakes', tier: 'minor', mi: 10000, km: 16000, months: 12, severe: true,
        steps: [
            'Measure pad thickness (replace around 3 mm)',
            'Check rotors for grooves, ridges or heat spots',
            'Check hoses and lines for cracks or leaks',
            'Test the parking brake',
        ],
        parts: 'Pads / rotors only if worn',
    },
    {
        key: 'wipers', name: 'Replace wiper blades', tier: 'minor', mi: null, km: null, months: 12,
        steps: ['Replace front (and rear) blades', 'Test the washer spray'],
        parts: 'Wiper blades (sizes in the spec sheet)',
    },
    {
        key: 'engine-filter', name: 'Replace engine air filter', tier: 'intermediate', mi: 15000, km: 24000, months: 24, severe: true, when: hasEngine,
        steps: ['Open the air box', 'Clean out leaves and dust', 'Fit the new filter and close every clip'],
        parts: 'Engine air filter',
    },
    {
        key: 'cabin-filter', name: 'Replace cabin air filter', tier: 'intermediate', mi: 15000, km: 24000, months: 12, severe: true,
        steps: ['Find the filter (often behind the glove box)', 'Fit the new one with the airflow arrow correct'],
        parts: 'Cabin air filter',
    },
    {
        key: 'alignment', name: 'Check wheel alignment', tier: 'intermediate', mi: 15000, km: 24000, months: 12,
        steps: ['Have alignment measured', 'Check suspension and steering joints for play'],
        parts: 'Shop service',
        note: 'Do it sooner after hitting a big pothole or if the car pulls to one side.',
    },
    {
        key: 'battery', name: 'Test 12 V battery', tier: 'intermediate', mi: null, km: null, months: 12,
        steps: ['Load-test the battery', 'Clean and tighten the terminals', 'Check the manufacture date'],
        parts: 'Battery only if it fails',
        note: 'Typical life is 3–5 years, less in very hot climates.',
    },
    {
        key: 'brake-fluid', name: 'Replace brake fluid', tier: 'intermediate', mi: 30000, km: 48000, months: 24,
        steps: ['Flush old fluid at all four wheels', 'Refill with the specified DOT fluid', 'Bleed until the pedal is firm'],
        parts: 'Brake fluid (DOT rating on the reservoir cap)',
    },
    {
        key: 'trans-auto', name: 'Change automatic transmission fluid', tier: 'major', mi: 60000, km: 96000, months: 48, severe: true,
        when: c => hasEngine(c) && c.transmission === 'automatic',
        steps: ['Check fluid colour and smell', 'Drain and fill (or exchange) with the exact specified fluid', 'Replace filter / gasket if serviceable'],
        parts: 'ATF of the exact specification, filter kit if applicable',
    },
    {
        key: 'trans-cvt', name: 'Change CVT fluid', tier: 'major', mi: 40000, km: 64000, months: 48, severe: true,
        when: c => hasEngine(c) && c.transmission === 'cvt',
        steps: ['Drain and fill with the maker’s CVT fluid only', 'Set level at the correct temperature'],
        parts: 'Genuine / specified CVT fluid',
        note: 'CVTs are fussy: the wrong fluid can damage them.',
    },
    {
        key: 'trans-manual', name: 'Change manual transmission oil', tier: 'major', mi: 45000, km: 72000, months: 48, severe: true,
        when: c => hasEngine(c) && c.transmission === 'manual',
        steps: ['Drain the gear oil', 'Refill to the fill-hole level', 'Check clutch feel and fluid if hydraulic'],
        parts: 'Gear oil of the specified grade, plug washers',
    },
    {
        key: 'coolant', name: 'Replace coolant', tier: 'major', mi: 60000, km: 96000, months: 60,
        steps: ['Only open the system fully cold', 'Drain and refill with the matching coolant type', 'Bleed air and check for leaks'],
        parts: 'Coolant of the correct type, distilled water if concentrate',
        note: 'Ranges from 30,000 to 100,000+ miles by coolant type. Set yours from the manual.',
    },
    {
        key: 'plugs', name: 'Replace spark plugs', tier: 'major', mi: 60000, km: 96000, months: null, when: hasSparkPlugs,
        steps: ['Replace plugs one at a time on a cold engine', 'Check gap and torque', 'Inspect coils and wires'],
        parts: 'Spark plugs (exact part number)',
        note: 'Copper plugs ~30,000 mi, iridium/platinum up to ~100,000 mi.',
    },
    {
        key: 'fuel-filter', name: 'Replace fuel filter', tier: 'major', mi: 20000, km: 32000, months: 24, severe: true,
        when: c => c.powertrain === 'diesel',
        steps: ['Replace the filter and drain the water separator', 'Prime the system and check for leaks'],
        parts: 'Fuel filter',
    },
    {
        key: 'differential', name: 'Change differential / transfer case oil', tier: 'major', mi: 45000, km: 72000, months: null, severe: true,
        when: c => hasEngine(c) && c.drivetrain !== 'fwd',
        steps: ['Drain and refill each unit', 'Check seals for leaks'],
        parts: 'Gear oil of the specified grade',
    },
    {
        key: 'drive-belt', name: 'Inspect drive belt & hoses', tier: 'long', mi: 60000, km: 96000, months: 48, when: hasEngine,
        steps: ['Inspect the serpentine belt for cracks or glazing', 'Squeeze coolant hoses for soft or swollen spots', 'Check the tensioner'],
        parts: 'Belt / hoses as needed',
    },
    {
        key: 'timing-belt', name: 'Replace timing belt & water pump', tier: 'long', mi: 90000, km: 144000, months: 84,
        when: c => hasEngine(c) && c.timing !== 'chain',
        steps: ['Replace the timing belt, tensioner and idlers', 'Replace the water pump while it is open', 'Verify timing marks before closing'],
        parts: 'Timing belt kit, water pump, coolant',
        note: 'A snapped belt can destroy the engine. If your engine uses a chain, delete this item.',
    },
    {
        key: 'tires', name: 'Check tires for replacement', tier: 'long', mi: 50000, km: 80000, months: 72,
        steps: ['Replace below 4/32" (3 mm) tread', 'Check the date code: replace around 6 years old', 'Align after fitting new tires'],
        parts: 'Tires (size in the spec sheet)',
    },
    {
        key: 'ev-coolant', name: 'Service battery coolant & reduction gear oil', tier: 'major', mi: 60000, km: 96000, months: 48,
        when: c => c.powertrain === 'electric',
        steps: ['Have the high-voltage cooling loop checked', 'Check or replace reduction gear oil if specified'],
        parts: 'Maker-specified fluids (dealer or EV shop)',
        note: 'High-voltage work is for a qualified technician only.',
    },
];

/** Names used before items were worded as tasks, so cars saved then read the same as new ones. */
const FORMER_NAMES: Record<string, string> = {
    'Monthly walk-around check': 'Check tire pressure, fluids & lights',
    'Engine oil & filter': 'Change engine oil & filter',
    'Tire rotation': 'Rotate tires',
    'Brake inspection': 'Inspect brakes',
    'Wiper blades': 'Replace wiper blades',
    'Engine air filter': 'Replace engine air filter',
    'Cabin air filter': 'Replace cabin air filter',
    'Wheel alignment check': 'Check wheel alignment',
    'Battery test (12 V)': 'Test 12 V battery',
    'Brake fluid replacement': 'Replace brake fluid',
    'Automatic transmission fluid': 'Change automatic transmission fluid',
    'CVT fluid': 'Change CVT fluid',
    'Manual transmission oil': 'Change manual transmission oil',
    'Coolant (antifreeze)': 'Replace coolant',
    'Spark plugs': 'Replace spark plugs',
    'Fuel filter': 'Replace fuel filter',
    'Differential / transfer case oil': 'Change differential / transfer case oil',
    'Drive belt & hoses': 'Inspect drive belt & hoses',
    'Timing belt & water pump': 'Replace timing belt & water pump',
    'Tire replacement check': 'Check tires for replacement',
    'Battery coolant & reduction gear oil': 'Service battery coolant & reduction gear oil',
};

export const currentName = (name: string): string => FORMER_NAMES[name] ?? name;

/** The default maintenance plan for a car, in its own distance unit. */
export const defaultPlan = (
    car: Pick<Car, 'powertrain' | 'transmission' | 'drivetrain' | 'timing' | 'unit'>,
    makeId: () => string
): ServiceItem[] =>
    TEMPLATES.filter(t => !t.when || t.when(car)).map(t => ({
        id: makeId(),
        name: t.name,
        tier: t.tier,
        everyDistance: car.unit === 'km' ? t.km : t.mi,
        everyMonths: t.months,
        steps: [...t.steps],
        parts: t.parts,
        note: t.note,
        severeSensitive: !!t.severe,
    }));
