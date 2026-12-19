/* Explanations for each part in the 3D view. General Leaf ZE1 (40 kWh) knowledge;
   exact part details can differ by market and build date. */

export const CATEGORIES = {
  ev: { name: 'EV powertrain', color: '#f97316' },
  chassis: { name: 'Wheels, brakes & suspension', color: '#22c55e' },
  systems: { name: 'Cooling, climate & 12V', color: '#38bdf8' },
  body: { name: 'Body', color: '#a78bfa' }
};

export const PARTS = {
  battery: {
    name: 'Traction battery (high voltage)', cat: 'ev',
    what: 'The big battery that drives the car. It stores the energy that a petrol car would keep in its fuel tank.',
    how: 'Lithium-ion pouch cells are grouped into modules and wired in series to make about 350 V DC. A battery management system (the "LBC" on a Leaf) watches every cell\'s voltage and temperature, balances them, and limits power when the pack is too hot, too cold, nearly empty or nearly full.',
    yours: '40 kWh, about 192 cells in 24 modules, roughly 300 kg, under the floor between the axles. Passively air-cooled: no fans or liquid cooling.',
    wear: 'Capacity slowly drops with age, heat and fast charging. Signs: lower range at 100%, lost capacity bars, the turtle symbol, or slow fast-charging on hot days.',
    care: 'Charge to about 80% day to day, avoid sitting at 0% or 100%, park in shade, and prefer AC charging. Log SOH every 6 months.',
    tasks: ['battery-soh']
  },
  modules: {
    name: 'Battery modules & cells', cat: 'ev',
    what: 'The building blocks inside the battery case.',
    how: 'Each module holds several flat pouch cells. Cells in a module are connected together, and modules are chained in series. The weakest cell limits the whole pack, which is why balancing matters.',
    yours: '24 modules. The 40 kWh pack uses a newer, denser cell chemistry than the first-gen Leaf\'s 24/30 kWh packs.',
    wear: 'A single weak cell pair shows up in LeafSpy as a large voltage spread between cells (more than about 50 mV at rest).',
    care: 'Occasionally charge to 100% and let it sit plugged in a little: this gives the BMS a chance to balance the cells.',
    tasks: ['battery-soh']
  },
  motor: {
    name: 'Electric motor (EM57)', cat: 'ev',
    what: 'Turns electricity into motion, and motion back into electricity when you slow down (regenerative braking).',
    how: 'A permanent-magnet synchronous AC motor. The inverter feeds the stator coils with 3-phase AC; the rotating magnetic field drags the magnet rotor around. Faster AC means a faster motor. When you lift off, the spinning rotor makes the motor act as a generator.',
    yours: '110 kW (150 hp), 320 Nm available from 0 rpm, spins to about 10,000 rpm. Liquid-cooled.',
    wear: 'Very few wearing parts: just bearings. A new whine or hum that rises with speed is worth checking (it could also be a wheel bearing or the gearbox).',
    care: 'Nothing routine. Keep the coolant level right, because the motor shares that cooling loop.',
    tasks: ['coolant']
  },
  gearbox: {
    name: 'Reduction gear & differential', cat: 'ev',
    what: 'A single-speed gearbox. There are no gear changes and no clutch.',
    how: 'The motor spins fast with modest torque. A fixed reduction of about 8.2:1 slows it down and multiplies torque for the wheels. The differential lets the left and right wheels turn at different speeds in corners. Reverse is just the motor spinning backwards.',
    yours: 'Fixed ratio, oil-filled, bolted to the side of the motor.',
    wear: 'Leaks around seals, or a whine that changes with speed. Clunking when going on/off the throttle can mean worn motor mounts.',
    care: 'Inspect the oil on high-km cars. Rarely needs changing.',
    tasks: ['gear-oil']
  },
  inverter: {
    name: 'Inverter', cat: 'ev',
    what: 'The motor\'s "brain and muscle". It converts the battery\'s DC into the AC the motor needs.',
    how: 'Power transistors (IGBTs) switch thousands of times per second to build 3-phase AC from DC. Changing the frequency sets motor speed, changing the current sets torque. In regen it works in reverse, turning AC from the motor back into DC to charge the battery.',
    yours: 'Mounted directly on top of the motor, liquid-cooled.',
    wear: 'Rarely fails. Faults show as the red EV-system warning and/or the turtle (limited power).',
    care: 'Keep the coolant healthy; the inverter is cooled by it.',
    tasks: ['coolant']
  },
  pdm: {
    name: 'PDM: charger, DC/DC & junction box', cat: 'ev',
    what: 'A "3-in-1" box that handles charging, the 12V supply and high-voltage distribution.',
    how: 'The on-board charger turns household or public AC into DC for the battery. The DC/DC converter steps 350 V down to about 14 V to charge the 12V battery (it replaces the alternator). The junction box has relays that route DC fast-charge current straight to the battery.',
    yours: '6.6 kW on-board charger (Type 2 AC). Sits on top of the inverter under the bonnet.',
    wear: 'AC charging fails everywhere while DC still works = suspect the on-board charger. A 12V warning while driving = the DC/DC may not be charging the 12V battery.',
    care: 'Nothing routine.',
    tasks: []
  },
  chargeport: {
    name: 'Charge ports', cat: 'ev',
    what: 'Where you plug in. They sit behind the flap in the nose.',
    how: 'The larger round CHAdeMO socket is for DC fast charging: the car and charger talk to each other and DC goes almost straight to the battery. The Type 2 socket is for AC (home, workplace or public AC). The car\'s own charger converts that AC, so it is slower.',
    yours: 'CHAdeMO (DC, up to about 50 kW) + Type 2 (AC, 6.6 kW). There is a charge-port light and a cable lock.',
    wear: 'Dirt or bent pins, a broken flap latch, or a cable that won\'t unlock (there is a manual release under the bonnet).',
    care: 'Keep the caps closed, and wipe away dust and sand.',
    tasks: []
  },
  hvcables: {
    name: 'High-voltage cables (orange)', cat: 'ev',
    what: 'Thick orange cables that carry battery power to the PDM, inverter and motor, and charging power back.',
    how: 'Orange always means high voltage (about 350 V DC here): dangerous to touch. The system isolates itself whenever the car is off or detects a fault, and a service plug on the battery lets technicians disconnect it completely.',
    yours: 'Run from the front of the battery up into the motor bay.',
    wear: 'Damage from accidents or rodents. Never cut or touch orange cables. EV-trained mechanics only.',
    care: 'Leave them alone. Mention "EV" whenever someone works on the car or tows it.',
    tasks: []
  },
  battery12v: {
    name: '12V battery', cat: 'systems',
    what: 'A normal car battery that wakes the car up: it powers the computers, lights and the relays that connect the high-voltage battery.',
    how: 'When you press the power button, the 12V battery powers the control units, which close the main relays to the traction battery. Once the car is READY, the DC/DC converter keeps the 12V battery charged.',
    yours: 'Lead-acid, on the front left under the bonnet.',
    wear: 'The #1 reason a Leaf "dies". Symptoms: car won\'t go READY, random warning lights, dim lights, odd electrical behaviour.',
    care: 'Test yearly. Replace about every 4 years or when weak. You can jump-start it like any car.',
    tasks: ['12v-battery', '12v-replace']
  },
  cooling: {
    name: 'Cooling system (radiator, pump, reservoir)', cat: 'systems',
    what: 'Keeps the motor, inverter and charger at a safe temperature. (It does NOT cool the traction battery.)',
    how: 'An electric pump circulates coolant through the PDM, inverter and motor, then through the radiator at the front, where the air and an electric fan take the heat away. The reservoir lets you check the level.',
    yours: 'Long-life coolant, electric pump, radiator behind the front grille.',
    wear: 'Low level, sweet smell, pink/green crust around joints, or power limitation on hot days.',
    care: 'Check the level when cold. Replace on the interval in the service book.',
    tasks: ['coolant']
  },
  climate: {
    name: 'Climate: electric A/C compressor & heater', cat: 'systems',
    what: 'Cools and heats the cabin using battery power.',
    how: 'There is no engine to drive a belt, so the A/C compressor has its own high-voltage electric motor. Heat comes from an electric (PTC) heater, and on many trims a heat pump that runs the A/C system in reverse for efficient heating.',
    yours: 'Electric scroll compressor near the motor. Uses special insulating oil, so the garage must use EV-safe A/C equipment.',
    wear: 'Weak cooling, unusual noises, or a big range drop when the climate is on.',
    care: 'Replace the cabin filter yearly. Pre-cool while plugged in.',
    tasks: ['ac-service', 'cabin-filter']
  },
  cabinfilter: {
    name: 'Cabin (pollen/A/C) filter', cat: 'systems',
    what: 'Cleans the air that comes into the cabin.',
    how: 'All outside air for the vents passes through this pleated filter. When it clogs, airflow drops and the A/C works harder.',
    yours: 'Behind the glovebox. An easy DIY swap.',
    wear: 'Musty smell, weak airflow, windows fogging.',
    care: 'Replace yearly (more often in dusty areas).',
    tasks: ['cabin-filter']
  },
  wheels: {
    name: 'Wheels & tires', cat: 'chassis',
    what: 'The only thing touching the road.',
    how: 'Size 215/50R17 91V means: 215 mm wide, sidewall 50% of the width, 17-inch rim, load index 91 (615 kg per tire), speed rating V (240 km/h). EVs are heavy and have instant torque, so tires wear faster, especially the front ones.',
    yours: '215/50R17 91V all round. Pressure is on the sticker in the driver\'s door jamb.',
    wear: 'Tread under 3 mm, inner-edge wear (alignment), bulges, cracks, or tires older than about 6 years (check the DOT date code).',
    care: 'Check pressure monthly, rotate every 10,000 km, and check alignment yearly.',
    tasks: ['tire-rotate', 'tire-replace', 'alignment']
  },
  brakes: {
    name: 'Brakes (discs, calipers & pads)', cat: 'chassis',
    what: 'Friction brakes that back up regenerative braking.',
    how: 'Most gentle braking on a Leaf is done by the motor (regen). The brake system blends regen with the hydraulic brakes: when you press harder, calipers squeeze pads onto the discs. ABS and stability control pulse individual brakes to prevent skids.',
    yours: 'Discs front (vented) and rear, with an electrically assisted brake system (an EV has no engine vacuum).',
    wear: 'Because they are rarely used, discs rust and caliper slides seize, especially at the rear. Grinding, pulling or a hot wheel are the signs.',
    care: 'Brake fluid every 2 years. Clean and lube the calipers yearly. Do a few firm stops now and then.',
    tasks: ['brake-fluid', 'brakes-inspect']
  },
  brakeunit: {
    name: 'Brake actuator & fluid reservoir', cat: 'chassis',
    what: 'Creates the brake pressure and decides how much braking is regen and how much is friction.',
    how: 'Pedal force is measured electronically, and an electric pump/actuator creates the hydraulic pressure. The control unit uses regen first and adds friction braking as needed. The fluid reservoir sits on top.',
    yours: 'Near the bulkhead on the driver\'s side of the motor bay.',
    wear: 'Brake warning light, a spongy pedal, or fluid below MIN.',
    care: 'Check the fluid level monthly, and replace the fluid every 2 years.',
    tasks: ['brake-fluid']
  },
  frontsusp: {
    name: 'Front suspension (MacPherson struts)', cat: 'chassis',
    what: 'Holds the front wheels, soaks up bumps, and lets them steer.',
    how: 'Each side has a strut: a coil spring that carries the weight, with a damper (shock absorber) inside that controls bouncing. A lower arm locates the bottom of the wheel, and an anti-roll bar links both sides to reduce body lean.',
    yours: 'MacPherson struts, lower control arms and an anti-roll bar. They carry the weight of the motor bay.',
    wear: 'Clunks over bumps (anti-roll bar links, top mounts), bouncy ride (worn dampers), uneven tire wear.',
    care: 'Inspect yearly. High-km driving-school cars often need links and bushings.',
    tasks: ['suspension', 'alignment']
  },
  rearsusp: {
    name: 'Rear suspension (torsion beam)', cat: 'chassis',
    what: 'Holds the rear wheels and carries the back of the car.',
    how: 'A torsion beam is a U-shaped cross beam joining two trailing arms. It twists slightly when one wheel moves, which works as a built-in anti-roll bar. Separate coil springs and dampers carry the weight and control bouncing.',
    yours: 'Torsion beam, coil springs and dampers. Simple and robust.',
    wear: 'Worn pivot bushings cause rear-end vagueness and clunks. Leaking dampers make the ride bouncy.',
    care: 'Inspect yearly.',
    tasks: ['suspension']
  },
  steering: {
    name: 'Steering (electric power steering)', cat: 'chassis',
    what: 'Turns the front wheels.',
    how: 'Rack-and-pinion: the steering column turns a pinion gear that slides a toothed rack left and right, pushing the wheels via tie rods. An electric motor on the column adds assistance based on speed and how hard you turn.',
    yours: 'Electric power steering with no hydraulic fluid to check.',
    wear: 'Knocking when turning (tie-rod ends), a steering wheel that isn\'t straight (alignment), or heavy steering with a warning light (EPS fault).',
    care: 'Alignment check yearly or after hitting a curb.',
    tasks: ['alignment']
  },
  driveshafts: {
    name: 'Drive shafts & CV joints', cat: 'chassis',
    what: 'Carry torque from the gearbox to the front wheels.',
    how: 'Each shaft has constant-velocity (CV) joints at both ends, so the wheel can steer and move up and down while still being driven smoothly. Rubber boots keep grease in and dirt out.',
    yours: 'Front-wheel drive, so two shafts.',
    wear: 'Torn boot (grease sprayed inside the wheel), then clicking when turning sharply under power.',
    care: 'Check the boots at every service.',
    tasks: ['suspension']
  },
  body: {
    name: 'Body shell', cat: 'body',
    what: 'The steel unibody that holds everything together and protects you in a crash.',
    how: 'Crumple zones front and rear absorb crash energy. The heavy battery under the floor keeps the centre of gravity low, which helps handling and makes rollover less likely.',
    yours: 'White 5-door hatchback, 4.49 m long, 2.70 m wheelbase. A tow hitch is not allowed.',
    wear: 'Rust at stone chips, and damage under the car (the battery case!) from curbs or speed bumps.',
    care: 'Wash including underneath, and fix chips early.',
    tasks: ['wash-underbody']
  }
};

/* Animated energy / fluid flows. */
export const FLOWS = {
  drive: {
    name: '⚡ Driving',
    steps: [
      'The traction battery supplies about 350 V DC through the orange cables.',
      'The inverter chops the DC into 3-phase AC. The pedal sets how much current flows.',
      'The motor\'s rotating magnetic field spins the rotor: full torque instantly.',
      'The reduction gear multiplies torque (about 8.2:1). The differential splits it between the front wheels via the drive shafts.'
    ]
  },
  regen: {
    name: '♻️ Regen braking',
    steps: [
      'You lift off the pedal (or use e-Pedal / B mode). The wheels now drive the motor.',
      'The motor works as a generator and makes AC. Resisting the wheels slows the car down.',
      'The inverter converts that AC back into DC.',
      'The DC flows back into the battery: you recover energy instead of wasting it as brake heat.'
    ]
  },
  ac: {
    name: '🔌 AC charging (Type 2)',
    steps: [
      'AC from your home or a public charger comes in through the Type 2 socket.',
      'The on-board charger in the PDM converts AC to DC (max 6.6 kW). That is why AC charging is slower.',
      'DC goes through the junction box and the orange cables into the battery.',
      'The battery management system slows charging as the battery gets full.'
    ]
  },
  dc: {
    name: '🚀 DC fast charging (CHAdeMO)',
    steps: [
      'The fast charger already makes DC itself, so the car\'s on-board charger is skipped.',
      'Relays in the junction box connect the CHAdeMO socket straight to the battery.',
      'Up to about 50 kW, but the car asks for less when the battery is hot (no liquid cooling) or nearly full.',
      'Tip: on hot days, charge to about 80% and avoid back-to-back fast charges.'
    ]
  },
  twelve: {
    name: '🔋 12V system',
    steps: [
      'When the car is READY, the DC/DC converter in the PDM takes about 350 V from the battery…',
      '…and steps it down to about 14 V to charge the 12V battery (there is no alternator).',
      'The 12V battery powers the computers, lights and the relays that switch the high-voltage battery on.',
      'If the 12V battery is flat, the car can\'t switch the big battery on, so it won\'t start.'
    ]
  },
  coolant: {
    name: '💧 Coolant loop',
    steps: [
      'An electric pump pushes coolant through the PDM (charger/DC-DC)…',
      '…then the inverter and the motor, picking up heat.',
      'The hot coolant flows to the radiator at the front, where air and the fan cool it.',
      'Note: the traction battery is NOT in this loop. It is cooled only by passing air.'
    ]
  }
};
