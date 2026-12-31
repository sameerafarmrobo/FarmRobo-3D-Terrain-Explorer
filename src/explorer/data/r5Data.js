// FarmRobo R5 for the technical overview. Same shape as ROBOT_DEMO_DATA.
//   'published' - printed on the FarmRobo R5 product page
//   'estimate'  - read from photos, to be replaced by measurements
// Nothing else is stated: functions that cannot be seen in the photos are named as open.

const published = (label, value) => ({ label, value, source: 'published' })
const estimate = (label, value) => ({ label, value, source: 'estimate' })

export const R5_DATA = {
  isDemo: false,
  id: 'r5',
  name: 'R5',
  tagline: 'Tracked mowing robot',
  note: 'The 3D model is drawn from photos, because there is no CAD file yet. Values tagged “estimated” were read from those photos; the rest are published R5 figures.',
  specs: [
    published('Length with mower', '1590 mm'),
    published('Width with mower', '730 mm'),
    published('Height', '457 mm'),
    published('Ground clearance', '100 mm'),
    published('Weight', '210 kg + 45 kg tool'),
    published('Drive', 'Tracked, skid-steer'),
    published('Rated speed', '~3.8 km/h'),
    published('Turning radius', '0.7–1 m'),
    published('Battery', '8 kWh'),
    published('Endurance', '6–8 hr'),
    published('Operation', 'Remote control'),
  ],
  components: [
    {
      id: 'hood',
      name: 'Hood and Decks',
      type: 'Body',
      description: 'Sheet-metal hood with two low side decks above the tracks. The two hook plates at the front hold the springs that balance the tool.',
      specs: [published('Height', '457 mm'), estimate('Width over decks', '610 mm')],
    },
    {
      id: 'tracks',
      name: 'Rubber Tracks',
      type: 'Mobility',
      description: 'Two rubber tracks with staggered lugs, each around a large rear wheel and a smaller front wheel. Running them at different speeds turns the robot.',
      specs: [published('Steering', 'Skid-steer'), estimate('Track length', '850 mm'), estimate('Track width', '170 mm'), estimate('Lugs per row', '34')],
    },
    {
      id: 'frames',
      name: 'Track Frames',
      type: 'Chassis',
      description: 'Orange side plates between the wheels of each track, with an inspection hole and the screw that tensions the track.',
      specs: [estimate('Length', '550 mm')],
    },
    {
      id: 'bay',
      name: 'Rear Equipment Bay',
      type: 'Electrical',
      description: 'Cover with a perforated rear plate, open at the sides. The photos show wiring inside; what exactly is fitted there is to be confirmed.',
      specs: [estimate('Length', '385 mm'), estimate('Width', '260 mm')],
    },
    {
      id: 'estop',
      name: 'Emergency Stop',
      type: 'Safety',
      description: 'Red push button on the right side deck, at the rear.',
      specs: [],
    },
    {
      id: 'breaker',
      name: 'Circuit Breaker',
      type: 'Electrical',
      description: 'Breaker switch on the right side deck. The circuit it protects is to be confirmed.',
      specs: [],
    },
    {
      id: 'socket',
      name: 'Power Socket',
      type: 'Electrical',
      description: 'Orange two-pole socket at the front of the right deck. Its use is to be confirmed.',
      specs: [],
    },
    {
      id: 'mount',
      name: 'Front Tool Mount',
      type: 'Tool interface',
      description: 'Two double orange brackets with rows of holes that carry the front tool. Hole positions and lift drive are to be confirmed.',
      specs: [published('Position', 'Front-mounted'), estimate('Bracket spacing', '260 mm')],
    },
  ],
}
