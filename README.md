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

## HTP Adjustable Sprayer and water tank

- `public/models/htp-adjustable.glb` is converted from the designers' `HTP-Adjustable.stp` at true size. Its nodes `lift`
  (height), `armA`/`armB`, `boomA`/`boomB` (horizontal to vertical) and `clampA`/`clampB` (handles) can move.
- `src/tools/htpSprayer.js` holds the connection points, limits and position on the robot; `sprayerHoses.js` the hose
  routes (from the reference photo, the CAD has no hoses); `SprayerControls.jsx` the settings in the tool panel.
- `src/tools/waterTank.js` describes the tank on the robot's rear deck, a separate module. Change `STANDARD_LITRES` or
  pass `litres` for another size.
- **Unconfirmed placeholders:** hitch pin height, height adjustment limits, outside dimensions of the tank.
