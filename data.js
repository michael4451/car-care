/* Static knowledge for the app. Nothing personal lives here: the repo is public.
   Plate, VIN and owner details are entered in the app and kept only in the browser. */

const DEFAULT_CAR = {
  nickname: 'My Leaf',
  make: 'Nissan',
  model: 'Leaf',
  generation: 'ZE1 (2nd gen)',
  trim: 'Acenta-Tech',
  year: 2019,
  onRoad: '2019-08',
  builtIn: 'Sunderland, UK',
  color: 'White',
  fuel: 'Electric',
  powerHp: 150,
  batteryKwh: 40,
  tires: '215/50R17 91V',
  weightKg: 1580,
  grossKg: 1995,
  plate: '',
  vin: '',
  odometer: 151832,
  odoDate: '2026-09-03',
  licenseExpiry: '2027-07-31',
  lastTest: '2026-09-03',
  ownedSince: '2026-12-18',
  purchaseKm: 151832,
  insuranceMandatoryExpiry: '',
  insuranceComprehensiveExpiry: '',
  notes: 'Originally registered to a driving school. 2 previous owners. Towing hitch not allowed.'
};

/* Intervals are typical for a 2nd-gen Leaf. Check them against the Nissan service book
   and edit any of them in the Maintenance tab. km = 0 or months = 0 means "not used". */
const DEFAULT_TASKS = [
  { id: 'annual-service', name: 'Annual service / inspection at garage', cat: 'General', km: 30000, months: 12, why: 'Nissan inspects brakes, suspension, steering, drive-shaft boots, HV cabling and runs a battery report.' },
  { id: 'tire-rotate', name: 'Rotate tires', cat: 'Tires', km: 10000, months: 0, why: 'EVs are heavy and torquey; rotating evens out wear and saves money.' },
  { id: 'tire-replace', name: 'Check tire tread depth (replace under 3 mm)', cat: 'Tires', km: 5000, months: 3, why: 'Legal minimum in Israel is 1.6 mm, but wet grip drops a lot below 3 mm.' },
  { id: 'alignment', name: 'Wheel alignment check', cat: 'Tires', km: 20000, months: 12, why: 'Uneven inner/outer wear on the front tires usually means alignment.' },
  { id: 'brake-fluid', name: 'Replace brake fluid', cat: 'Brakes', km: 0, months: 24, why: 'Brake fluid absorbs water over time even if you barely use the brakes (regen does most braking on an EV).' },
  { id: 'brakes-inspect', name: 'Inspect brake pads, discs & clean/lube calipers', cat: 'Brakes', km: 20000, months: 12, why: 'Regen means pads last forever, but rear discs and caliper slides rust and seize from lack of use.' },
  { id: 'cabin-filter', name: 'Replace cabin (A/C) filter', cat: 'Climate', km: 20000, months: 12, why: 'Keeps A/C airflow strong and the heat pump/AC efficient. Cheap DIY job behind the glovebox.' },
  { id: 'ac-service', name: 'A/C performance check', cat: 'Climate', km: 0, months: 24, why: 'The A/C also cools the cabin only; weak A/C in an Israeli summer is miserable. Leaf uses an electric compressor (special oil).' },
  { id: '12v-battery', name: 'Test 12V battery', cat: 'Electrical', km: 0, months: 12, why: 'The #1 cause of a "dead" Leaf. If the 12V is weak the car will not go READY even with a full traction battery.' },
  { id: '12v-replace', name: 'Replace 12V battery', cat: 'Electrical', km: 0, months: 48, why: 'Typically lasts 3-5 years on a Leaf. Replace proactively if older than 4 years or tests weak.' },
  { id: 'coolant', name: 'Check inverter/motor coolant level & condition', cat: 'Drivetrain', km: 30000, months: 12, why: 'Cools the motor, inverter and charger (not the battery). Replace on the interval in the Nissan service book.' },
  { id: 'gear-oil', name: 'Inspect reduction-gear oil', cat: 'Drivetrain', km: 60000, months: 48, why: 'Single-speed gearbox oil. Rarely needs changing, but worth checking on a high-km car.' },
  { id: 'battery-soh', name: 'Read traction battery health (SOH) with LeafSpy', cat: 'EV Battery', km: 0, months: 6, why: 'Track degradation over time. Needs an OBD2 Bluetooth dongle + the LeafSpy app.' },
  { id: 'wipers', name: 'Replace wiper blades', cat: 'Body', km: 0, months: 12, why: 'The sun in Israel kills wiper rubber in about a year.' },
  { id: 'washer', name: 'Top up washer fluid', cat: 'Body', km: 0, months: 2, why: 'Easy to forget until you need it.' },
  { id: 'suspension', name: 'Inspect suspension, bushings & drive-shaft boots', cat: 'Chassis', km: 30000, months: 12, why: 'Heavy battery + high km = worn bushings/links. Clunks over bumps are the first sign.' },
  { id: 'wash-underbody', name: 'Wash incl. underbody', cat: 'Body', km: 0, months: 1, why: 'Dust and salt (near the sea) attack brake parts and connectors.' },
  { id: 'key-battery', name: 'Replace key fob battery (CR2032)', cat: 'Electrical', km: 0, months: 24, why: 'Car shows "Key battery low" when weak. Cheap and DIY.' }
];

/* Quick walk-around / monthly check. */
const CHECK_ITEMS = [
  { id: 'tire-pressure', group: 'Tires', text: 'Tire pressure (cold) matches the door-jamb sticker, roughly 2.5 bar / 36 psi' },
  { id: 'tire-tread', group: 'Tires', text: 'Tread depth OK, no bulges, cuts or nails' },
  { id: 'tire-wear', group: 'Tires', text: 'Wear is even across each tire (no inner-edge wear)' },
  { id: 'lights', group: 'Lights', text: 'Headlights, brake lights, indicators, reverse & plate light work' },
  { id: 'dash', group: 'Dashboard', text: 'No warning lights after the car goes READY' },
  { id: 'range', group: 'EV', text: 'Range / battery bars look normal for the temperature' },
  { id: 'charge-port', group: 'EV', text: 'Charge ports clean, flap closes, charging starts normally' },
  { id: '12v', group: 'EV', text: 'Car goes READY first time, no 12V warning' },
  { id: 'brakes', group: 'Brakes', text: 'Brakes feel firm, no grinding or pulling to one side' },
  { id: 'brake-fluid', group: 'Fluids', text: 'Brake fluid between MIN and MAX' },
  { id: 'coolant', group: 'Fluids', text: 'Coolant reservoir between MIN and MAX' },
  { id: 'washer', group: 'Fluids', text: 'Washer fluid topped up' },
  { id: 'wipers', group: 'Body', text: 'Wipers clear the screen without streaks' },
  { id: 'glass', group: 'Body', text: 'No windshield chips or cracks' },
  { id: 'leaks', group: 'Body', text: 'No fluid spots under the car' },
  { id: 'ac', group: 'Climate', text: 'A/C blows cold within a minute' },
  { id: 'noises', group: 'Driving', text: 'No new clunks, rattles or humming while driving' },
  { id: 'kit', group: 'Safety', text: 'Reflective vest, warning triangle & spare/repair kit in the car' }
];

/* For someone who just bought this used Leaf. */
const NEW_OWNER_ITEMS = [
  { id: 'transfer', text: 'Ownership transfer is done (license shows you as owner)' },
  { id: 'insurance', text: 'Mandatory (חובה) insurance is in your name. Add comprehensive/third-party if you want it.' },
  { id: 'recall', text: 'Check open recalls for your plate (Info tab, Recalls). ZE1 Leafs had VCM software recalls.' },
  { id: 'soh', text: 'Get the traction battery SOH read (LeafSpy, or ask the dealer for a battery report)' },
  { id: '12v', text: 'Test the 12V battery. Replace if weak or unknown age.' },
  { id: 'records', text: 'Get service records from the seller. It was a driving-school car, so expect hard use.' },
  { id: 'brake-fluid', text: 'Replace brake fluid (unknown history = do it now)' },
  { id: 'cabin-filter', text: 'Replace the cabin filter' },
  { id: 'tires', text: 'Check all 4 tires: tread, age (DOT date), even wear' },
  { id: 'brakes', text: 'Have rear brakes and caliper slides checked; they seize on Leafs' },
  { id: 'clutch-wear', text: 'Driving-school cars: check suspension bushings, seats and steering for extra wear' },
  { id: 'keys', text: 'You have 2 working keys. Replace the fob batteries.' },
  { id: 'cable', text: 'You have a charging cable (Type 2 for public AC). Note: CHAdeMO for fast charging.' },
  { id: 'apps', text: 'Install a charging app for Israeli networks (e.g. the ones near your home and work)' },
  { id: 'baseline', text: 'Log your odometer and a full-charge range estimate today as a baseline' }
];

const SPECS = [
  ['Model', 'Nissan Leaf ZE1 (2nd generation)'],
  ['Trim', 'Acenta-Tech'],
  ['First on road', 'August 2019'],
  ['Built', 'Sunderland, UK'],
  ['Motor', '110 kW / 150 hp, 320 Nm, front-wheel drive'],
  ['Traction battery', '40 kWh lithium-ion, passively air-cooled (no liquid cooling)'],
  ['Range when new', 'about 270 km WLTP; real-world varies with speed, heat and battery health'],
  ['AC charging', 'Type 2 socket, 6.6 kW on-board charger (about 7 h for 0-100%)'],
  ['DC fast charging', 'CHAdeMO, up to about 50 kW (slows down when the battery is hot)'],
  ['12V battery', 'Conventional 12V lead-acid, charged from the traction battery'],
  ['Tires', '215/50R17 91V front & rear'],
  ['Weight', '1580 kg empty, 1995 kg gross'],
  ['Wheelbase', '2.70 m'],
  ['Safety equipment level', '2'],
  ['Towing', 'Tow hitch NOT allowed (license restriction)'],
  ['Importer', 'Carasso Motors (Nissan Israel), *6020, nissan.co.il']
];

const WARNING_LIGHTS = [
  { icon: '🐢', name: 'Turtle (power limit)', color: 'amber', meaning: 'Power is limited: battery very low, battery too hot or too cold, or a system fault.', action: 'Drive gently to a charger. If it appears with charge left, the battery may be overheated; let it cool. If it stays on after charging, see a dealer.' },
  { icon: '🚗❗', name: 'EV system warning (red car with !)', color: 'red', meaning: 'Fault in the high-voltage/EV system.', action: 'Stop safely as soon as possible. Switch off, wait a few minutes, restart. If it stays, do not drive; call Nissan roadside assistance.' },
  { icon: '🔋', name: '12V charge warning (battery symbol)', color: 'red', meaning: 'The 12V battery is not being charged.', action: 'Car may shut down soon. Head to safety and get the 12V system checked.' },
  { icon: '⚠️', name: 'Master warning (triangle)', color: 'amber', meaning: 'A message is shown on the display.', action: 'Read the message on the dash display and act on it.' },
  { icon: '(!)', name: 'Brake system (red circle !)', color: 'red', meaning: 'Parking brake is on, brake fluid is low, or a brake/regen fault.', action: 'Release the parking brake. If it stays on, check the brake fluid level and do not drive until checked.' },
  { icon: 'ABS', name: 'ABS', color: 'amber', meaning: 'Anti-lock brakes not working (normal brakes still work).', action: 'Drive carefully and book a check soon.' },
  { icon: '(!)⊙', name: 'Tire pressure (TPMS)', color: 'amber', meaning: 'One or more tires is under-inflated.', action: 'Check and inflate all 4 tires cold. Look for nails. Flashing = sensor fault.' },
  { icon: '👤💥', name: 'Airbag', color: 'red', meaning: 'Airbag/seatbelt pretensioner fault; may not deploy in a crash.', action: 'Get it checked promptly. It will also fail the annual test.' },
  { icon: '🔁', name: 'Steering warning', color: 'red', meaning: 'Electric power steering fault. Steering becomes heavy.', action: 'Stop safely, restart. If it stays, get it checked.' },
  { icon: '🔌', name: 'Plug-in indicator', color: 'green', meaning: 'Charging cable is connected.', action: 'Normal. The car will not drive while plugged in.' },
  { icon: 'READY', name: 'READY to drive', color: 'green', meaning: 'Car is on and ready to move (silent).', action: 'Normal. If it does not appear, suspect the 12V battery first.' },
  { icon: '🔋↓', name: 'Low traction battery', color: 'amber', meaning: 'Battery charge is low.', action: 'Charge soon. Below about 10% range estimates drop quickly.' },
  { icon: 'SLIP', name: 'Slip / VDC', color: 'amber', meaning: 'Flashing: traction control working. Solid: VDC off or fault.', action: 'Flashing is normal on slippery roads. Solid while not switched off = get checked.' }
];

const SYMPTOMS = [
  { q: 'Car will not go READY / totally dead', a: 'Almost always the 12V battery. Try a jump to the 12V terminals under the bonnet (like a normal car), then drive for 30+ min or leave plugged in. Get the 12V tested and probably replaced.' },
  { q: 'Range dropped suddenly', a: 'Check: cold or very hot weather, high speed (110+ km/h costs a lot), A/C/heater use, tire pressure, a recent battery-capacity bar loss. Log a SOH reading to see if it is real degradation.' },
  { q: 'Fast charging is very slow ("rapidgate")', a: 'The 40 kWh battery has no active cooling. After a fast charge or a long fast drive it gets hot and the car limits DC charging speed. Charge at AC when you can, start DC charges with a cool battery, avoid two fast charges in a row on hot days.' },
  { q: 'Grinding / scraping noise when braking', a: 'Often rust on discs (regen means friction brakes are rarely used). Do a few firm stops. If it persists, worn pads or seized calipers; get brakes inspected.' },
  { q: 'Clunk over bumps', a: 'Worn suspension parts (anti-roll bar links, bushings, top mounts). Common on heavy, high-km cars. Book a suspension inspection.' },
  { q: 'A/C not cold', a: 'Check the cabin filter first (airflow). If airflow is fine but air is not cold, it may be low on refrigerant. Leaf uses an electric compressor that needs special oil; go to a garage that knows EVs.' },
  { q: 'Car pulls to one side', a: 'Check tire pressures, then alignment. A sticking brake caliper can also cause it (that wheel will be hotter).' },
  { q: 'Will not charge at home / public charger', a: 'Check: charge timer settings in the car, charge port lock, the cable/EVSE fault light, try another charger. If AC fails everywhere, the on-board charger may need checking.' },
  { q: 'Whining / humming noise while driving', a: 'Some motor whine is normal. A new humming that changes with speed is often a wheel bearing or tire noise. Get it checked.' },
  { q: 'Lost a battery capacity bar', a: 'The 12 bars on the right of the battery gauge show health. The first bar drops at about 85% SOH, then about every 6%. Log it in the Battery tab.' }
];

const BATTERY_TIPS = [
  'Day to day, charge to 80% and keep it above about 20%. Charge to 100% only before a long trip, and leave soon after.',
  'Heat is this battery\'s enemy (no liquid cooling). Park in shade or underground in summer.',
  'Prefer AC (Type 2) charging. Use DC fast charging when you need it, not every day.',
  'Avoid leaving the car at 100% or near 0% for days.',
  'Use the timer to finish charging shortly before you leave, especially in summer.',
  'Turn on ECO and B mode or e-Pedal for more regen and better range in the city.',
  'Pre-cool the cabin while plugged in so the A/C uses grid power, not the battery.',
  'Keep tires at the right pressure: under-inflation costs range quickly.'
];

const IL_INFO = [
  { title: 'Annual test (טסט)', text: 'A 7-year-old car needs a yearly roadworthiness test. Pay the annual license fee (אגרת רישוי) first, then go to a licensed test station before the license expiry date.' },
  { title: 'Vehicle license', text: 'The license (רישיון רכב) is valid until the date printed on it. Driving with an expired license also voids your insurance.' },
  { title: 'Mandatory insurance (ביטוח חובה)', text: 'Required by law. Covers bodily injury. Usually renewed together with the annual license.' },
  { title: 'Comprehensive / third-party', text: 'Optional. Covers damage to your car (comprehensive) or other people\'s property (third-party). Highly recommended.' },
  { title: 'Recalls', text: 'The Ministry of Transport publishes open recalls per plate. Recall repairs are free at the importer (Carasso / Nissan, *6020).' },
  { title: 'Roadside help', text: 'Check what your insurance or Nissan roadside assistance covers. Tell them it is an EV: it must be towed on a flatbed or with the front wheels lifted.' }
];

/* Public open-data endpoints (data.gov.il, CORS enabled). */
const GOV = {
  base: 'https://data.gov.il/api/3/action/datastore_search',
  registry: '053cea08-09bc-40ec-8f7a-156f0677aff3',
  history: '56063a99-8a3e-4ff4-912e-5966c0279bad',
  openRecalls: '36bf1404-0be4-49d2-82dc-2f1ead4a8b93',
  makerRecalls: '2c33523f-87aa-44ec-a736-edbb0a82975e'
};
