# FarmRobo 3D Terrain Explorer

React (JavaScript) + Vite + three.js. No backend.

| Page | URL | Code |
| --- | --- | --- |
| Terrain simulator | `/#/` | `src/App.jsx`, `src/scene`, `src/sim`, `src/robot`, `src/ui` |
| Robot explorer (R1V2) | `/#/robot` | `src/explorer` |

```
npm run dev      # local server
npm run build    # production build in dist/
npm run lint
```

## Robot explorer

- **Data:** `src/explorer/data/robotDemoData.js` holds static demo data. Each value is marked `published`
  (FarmRobo R1V2 product page) or `demo` (placeholder). The UI shows a "demo" tag on placeholders.
- **Connecting an API:** change only `loadRobot()` in `src/explorer/data/robotDataSource.js`.
- **3D model:** `src/explorer/model/R1Model.jsx` shows the R1V2 without a tool, built from photos and scaled to the published
  dimensions. No CAD file was available. To use a CAD export, replace the contents of each part group and
  keep the part ids; marker positions are in `model/parts.js`.

### Individual tools (robot explorer page)

The row of names under the view controls shows one tool alone in place of the robot. "R1V2 Robot", "Back to robot" or Esc
returns to the robot. This is separate from the tools attached to the robot in the terrain simulator.

- Length, width and height are measured in the loaded CAD model (`src/explorer/scene/toolFrame.js`), never typed in.
- `src/explorer/data/toolSpecs.js` lists the tools and their files. The STP files hold no weights: add `weight: '… kg'` to a
  tool once it is confirmed and the panel shows it.
- `src/explorer/model/ToolModel.jsx` shows a copy of the same GLB files the simulator uses, with every part where the
  STP file has it. Parts that are not in the STP files are added there and named in each tool's `added`.

## Component Explorer and Robot View (terrain simulator page)

- The Component Explorer is shown in Robot View only.
- `src/robot/robotComponents.js` maps each component to node names in the model. Only components whose nodes
  exist are listed.
- **Switching to the CAD model:** load the GLB in place of `<R1Model/>` inside `src/robot/R1Robot.jsx` (keep the
  `<ComponentHighlighter>`), then name its nodes as in `robotComponents.js` or add the CAD names there. The
  simulation also needs the per-wheel nodes listed below.
- `src/inspect/highlight.js` tints copies of the materials and restores the originals afterwards.
- Robot View pauses the simulation without resetting it.

## R1V2 in the simulation

- `src/robot/R1Robot.jsx` wraps the R1V2 model and finds its moving nodes by name. For each wheel (`frontLeft`,
  `frontRight`, `rearLeft`, `rearRight`): `<id>` moves up/down and steers, `<id>Spin` rolls, `<id>Arm` follows the
  suspension, `<id>Strut` compresses.
- `src/robot/simRobot.js` takes wheel size, wheel positions and underside points from the model's `parts.js`.
- `src/sim/vehicleConfig.js` holds speed, steering and suspension limits. **All are unconfirmed placeholders.**
- `src/robot/FarmRobo.jsx`, `RobotBody.jsx`, `Wheel.jsx` and `robotConfig.js` are the earlier placeholder robot and
  are no longer used.
- `archive/r1v2-with-rotavator/` keeps the earlier model with the rotavator, its data and dimensions (not used by the app).

## Phone remote control (RC)

The **RC** button in the simulation controls shows a QR code. A phone on the same Wi-Fi that scans it becomes the remote
control of the simulated robot. This works with `npm run dev` and `npm run preview`. A static host such as Vercel has no
relay: it needs the online server below, and then the phone may be on any network.

| Part | Files |
| --- | --- |
| Relay between simulator and phone (WebSocket, no extra package) | `rc-server/rcHub.js`, `webSocket.js`, started by `vitePlugin.js` (local) or `server.js` (online) |
| Controller page on the phone | `rc-server/phone` |
| Button, popup, QR code, link to the simulation | `src/rc` |

- **Driving:** `rcLink.js` turns the sticks into the same `{ throttle, steer }` as the keyboard, so `vehicleModel.js` still
  does acceleration, braking and all rock, tilt and chassis checks. Left stick: drive and steer. Right stick: the same at
  35 % (`FINE` in `sticks.js`). A key pressed on the desktop goes before the phone.
- **Session:** the code works for one phone, once, within 2 minutes. That phone may come back within 20 s after a dropped
  connection. A session lasts at most 1 hour. See `LIMITS` in `rcHub.js`.
- **Stopping:** the robot stops at once on emergency stop, when the phone disconnects, or after 0.5 s without a signal, and
  must then be armed again. An emergency stop also blocks the test path and keyboard until it is released.
- **Online server:** `render.yaml` sets it up on Render (New > Blueprint). `ALLOWED_ORIGINS` there lists the web sites whose
  simulator may connect. Then set `VITE_RC_SERVER` to the server's address in Vercel and redeploy: Vite reads it while
  building. Without it the simulator uses the local relay.
- **Local network:** phones use port 5180, open only during a session and serving only the controller page. That connection
  is plain HTTP, meant for a trusted local network; the online one is HTTPS. A real robot also needs user accounts.
- **Battery** shows N/A: the simulation has no battery model. Set `battery` in `sendState()` once there is a real value.

## Rear hitch

- All tools hang on the same two pins, 170 mm apart. `HITCH` in `src/explorer/model/parts.js` holds the pins, the mast
  above them with its holes for a lift actuator, and the drive shaft outlet; `R1Model.jsx` draws them.
- Measured from the field photo of the robot with its rotavator (within about 2 cm). **Unconfirmed placeholder:** height of
  the lower pin (300 mm). Changing `lowPin` moves the hitch and every tool together.

## Tools and rocks

- The real tools do not lift themselves over rocks. While a tool is fitted, the rocks on the test path and within about 6 m
  of its centre line are removed (`pathCleared` in `simStore.js`, `getRockLayout` in `rockField.js`). Without a tool the
  rock course is there as before. Tools are lifted only in reverse.

## HTP Adjustable Sprayer and water tank

- `public/models/htp-adjustable.glb` is converted from the designers' `HTP-Adjustable.stp` at true size. Its nodes `lift`
  (height), `armA`/`armB`, `boomA`/`boomB` (horizontal to vertical) and `clampA`/`clampB` (handles) can move.
- `src/tools/htpSprayer.js` holds the connection points, limits and position on the robot; `sprayerHoses.js` the hose
  routes (from the reference photo, the CAD has no hoses); `SprayerControls.jsx` the settings in the tool panel.
- `src/tools/waterTank.js` describes the tank on the robot's rear deck, a separate module. Change `STANDARD_LITRES` or
  pass `litres` for another size.
- **Unconfirmed placeholders:** height adjustment limits, outside dimensions of the tank.

## Seeder

- `public/models/seeder.glb` is converted from the designers' `seeder.stp` at true size. Moving nodes: `frame` (hinge rod),
  `actuator`/`actuatorRod`, `wheelL`/`wheelM`/`wheelR`.
- `src/tools/seederUnit.js` holds its dimensions and mechanism: the lift actuator swings the frame until the discs run on
  the soil, and seed drops each time one of the 7 beaks reaches the bottom (every 19 cm).
- `src/tools/models/seedBox.js` adds what the STP file does not have, built from the customer's field photo: the clear seed
  box with seed on each wheel, the clear seed disc and the blue blocks around the drum. Sizes are estimates (about 2 cm);
  replace them when their CAD file is available. The frame and wheel colours follow the same photo.

## Rotavator

- `public/models/rotavator.glb` is converted from the designers' `Rotavator.stp` at true size. Moving nodes: `rotor`
  (blades), `rear` (everything behind the arms), `armsTop`/`armsBottom`, `actuator`/`actuatorRod`.
- The blade cover is not in the STP file. It is built in `src/tools/models/Rotavator.jsx` from the dimensions of the
  designers' drawing (accurate to about 6 mm). Replace it when its CAD file is available.
- `src/tools/rotavatorUnit.js` holds the dimensions and mechanism: the actuator lifts the tool on its parallel arms.
  Its front eye is pinned to the top of the hitch mast and a drive shaft joins the robot to the gearbox, as in the field
  photo. The shaft is not in the STP file. Fully lifted, the blades clear the ground by only about 10 cm.
- **Unconfirmed placeholders:** working depth (9 cm), blade speed and direction.

## Stubble mower

- `public/models/stubble-mower.glb` is converted from the designers' `Stubble Mower.stp` at true size. Moving nodes:
  `armsTop`/`armsBottom`, `rear` (housing) with `rotor`, `drivePulley` and `roller`, and `actuator`/`actuatorRod`.
- `src/tools/mowerUnit.js` holds the dimensions and mechanism: the actuator lowers the housing on its parallel arms until
  the rear roller runs on the ground. It lifts by only about 9 cm.
- The bolts of the parallel arms are on the designers' drawing but not in the STP file; they are added in
  `src/tools/hitch.js` (`armBolts`). The colours follow the product picture, not the CAD.
- **Unconfirmed placeholders:** cutting height (14 mm, skids as drawn), rotor direction. The rotor is
  shown much slower than the real 1800-2500 rpm. The actuator is pinned to the lowest hole of the hitch mast.

## Trailers

- One tool with two types, chosen in the tool panel: `public/models/static-trolley.glb` and `hydraulic-trolley.glb`,
  converted from the designers' `Static_trolley.stp` and `Hydraulic_trolley.stp` at true size. Moving nodes: `wheelL`/
  `wheelR`, `stand`, `gate`, and on the hydraulic one `bed`, `barrel` and `rod`.
- `trailer-coupler.glb` is the robot-side coupler from `Hydraulic_trolley.stp`. The static file has no such part, so the
  same coupler is used for both.
- `src/tools/trailerUnit.js` holds the dimensions and settings, `src/tools/models/Trailer.jsx` the motion: the towing eye
  turns on the coupler pin, the axle follows, both wheels rest on the ground. The stand is raised for driving.
- The rear gate opens before the bed tips.
- Colours follow the customer's photo and reference picture: orange load box, gray corner posts, chassis and wheels.
- **Unconfirmed placeholder:** greatest bed tilt (40 degrees). With the common pin height both trailers lean about 3 degrees:
  the static one is drawn for a lower pin (233 mm), the hydraulic one for a higher pin (356 mm).

## Cultivator

- One tool with two types, chosen in the tool panel: `public/models/cultivator-blade.glb` and `cultivator-duck-foot.glb`,
  converted from the designers' `Cultivator_Blade.stp` and `Cultivator_Duck_Foot.stp` at true size. Moving nodes:
  `armsTop`/`armsBottom`, `rear` (toolbar and ground tools), `actuator`/`actuatorRod`.
- `src/tools/cultivatorUnit.js` holds the dimensions and mechanism. The lift actuator sits between the arms, so it does not
  use the hitch mast.
- The bolts of the arms are not in the STP files (`armBolts`). The Blade file has no colours; both types get the orange
  arms and toolbar of the Duck Foot file.
- **Unconfirmed placeholders:** working depth (5 cm blade, 8 cm duck foot).
