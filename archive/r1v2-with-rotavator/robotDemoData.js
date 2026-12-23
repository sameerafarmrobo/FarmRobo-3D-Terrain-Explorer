// STATIC DEMO DATA for the Robot Explorer. Nothing here is live telemetry.
//
// `source` says where a value comes from:
//   'published' - printed on the FarmRobo R1V2 product page
//   'demo'      - placeholder to be confirmed by the design team / replaced by the API
//
// The object below is the contract the UI relies on. A backend response only has
// to be mapped to this shape inside robotDataSource.js.

const published = (label, value) => ({ label, value, source: 'published' })
const demo = (label, value) => ({ label, value, source: 'demo' })

export const ROBOT_DEMO_DATA = {
  isDemo: true,
  id: 'r1v2',
  name: 'R1V2',
  tagline: 'Electric agri robot',
  specs: [
    published('Length', '5 ft / 1.52 m'),
    published('Width', '2.2 ft / 0.67 m'),
    published('Height', '4 ft / 1.22 m'),
    published('Clearance', '170 mm'),
    published('Drive', '4-wheel drive'),
    published('Battery', '8 kW / 150 Ah'),
    published('Endurance', '6–7 hr'),
    published('Remote range', '500 m'),
  ],
  components: [
    {
      id: 'sensors',
      name: 'Sensor Suite',
      type: 'Perception',
      description:
        'Mast-top LiDAR with obstacle sensors along the front bumper. Together they detect rocks, animals and people around the robot.',
      status: 'Nominal',
      specs: [
        published('Main sensor', 'LiDAR'),
        demo('Scan coverage', '360°'),
        demo('Detection range', '30 m'),
        demo('Bumper sensors', '4 × ultrasonic'),
      ],
    },
    {
      id: 'camera',
      name: 'Camera System',
      type: 'Vision',
      description:
        'Forward camera pair under the mast crossbar for Vision AI, and a rear camera that watches the attached tool.',
      status: 'Nominal',
      specs: [
        published('Processing', 'Vision AI'),
        demo('Front cameras', '2 × 1080p'),
        demo('Rear camera', '1 × 1080p'),
        demo('Field of view', '110°'),
      ],
    },
    {
      id: 'gps',
      name: 'GPS / Navigation System',
      type: 'Positioning',
      description:
        'Two satellite antennas at the ends of the mast crossbar give position and heading. Whip antennas carry the correction and remote-control links.',
      status: 'Nominal',
      specs: [
        published('Technology', 'GPS RTK'),
        published('Remote range', '500 m'),
        demo('Antennas', '2 × GNSS'),
        demo('Position accuracy', '±2 cm'),
      ],
    },
    {
      id: 'power',
      name: 'Power Unit',
      type: 'Electrical',
      description:
        'Power distribution enclosure below the cargo deck. It feeds the drive motors, hydraulics and electronics, and is cut by the emergency stop.',
      status: 'Nominal',
      specs: [
        demo('System voltage', '48 V DC'),
        demo('Outputs', 'Drive, tool, auxiliary'),
        demo('Emergency stop', 'Rear, hard-wired'),
        demo('Enclosure', 'IP65'),
      ],
    },
    {
      id: 'battery',
      name: 'Battery System',
      type: 'Energy storage',
      description:
        'Rechargeable pack carried low between the axles to keep the centre of gravity down. The other parts turn transparent to show it.',
      status: 'Nominal',
      specs: [
        published('Rating', '8 kW / 150 Ah'),
        published('Endurance', '6–7 hr'),
        published('Warranty', '3 years'),
        demo('Charge time', '4 hr'),
      ],
    },
    {
      id: 'motor',
      name: 'Motor System',
      type: 'Drivetrain',
      description:
        'Electric motors drive all four wheels. Running the two sides at different speeds turns the robot on the spot. Shown with one motor per side; the layout is to be confirmed.',
      status: 'Nominal',
      specs: [
        published('Drive type', '4-wheel drive'),
        published('Steering', 'Skid-steer'),
        demo('Motors', '2 × brushless DC'),
        demo('Rated output', '2 × 2 kW'),
      ],
    },
    {
      id: 'wheels',
      name: 'Wheel Assembly',
      type: 'Mobility',
      description:
        'Four agricultural tyres on steel rims. The angled lugs grip loose soil and shed mud as the wheel turns.',
      status: 'Nominal',
      specs: [
        published('Wheels', '4, all driven'),
        demo('Tyre diameter', '420 mm'),
        demo('Tyre width', '150 mm'),
        demo('Tread', 'Agricultural lug'),
      ],
    },
    {
      id: 'suspension',
      name: 'Suspension System',
      type: 'Chassis',
      description:
        'Coil spring and damper at each wheel, shown for illustration. The final suspension design has not been confirmed.',
      status: 'Design pending',
      specs: [
        demo('Layout', 'Independent, 4 corners'),
        demo('Spring type', 'Coil-over damper'),
        demo('Wheel travel', '±70 mm'),
      ],
    },
    {
      id: 'hydraulic',
      name: 'Hydraulic System',
      type: 'Actuation',
      description:
        'Rear hydraulic power pack and lift cylinder. Raises, lowers and holds the attached tool.',
      status: 'Standby',
      specs: [
        demo('Actuator', '1 × lift cylinder'),
        demo('Working pressure', '120 bar'),
        demo('Lift capacity', '150 kg'),
        demo('Reservoir', '3 L'),
      ],
    },
    {
      id: 'attachments',
      name: 'Attachments / Tools',
      type: 'Implement',
      description:
        'Rear linkage for interchangeable tools, shown here with the rotavator. Also takes the boom sprayer, seeder, stubble mower, brush cutter, trailer and earth auger.',
      status: 'Attached',
      specs: [
        published('Fitted tool', 'Rotavator'),
        published('Working width', '2 ft'),
        published('Tool speed', '250 rpm'),
        published('Coverage', '1.5 hr/acre'),
      ],
    },
  ],
}
