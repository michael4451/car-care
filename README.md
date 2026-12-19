# Car Care 🚗🔋

A small web app for looking after my 2019 Nissan Leaf (ZE1, 40 kWh): what needs servicing, what's broken, whether it's road-legal, and how the battery is doing.

It's a plain static site (HTML/CSS/JS, no build step), so it runs on GitHub Pages as-is and works offline once loaded. You can install it on your phone's home screen.

## What it does

- **Home:** a health score with the reasons behind it, upcoming service, open problems, license, insurance and battery at a glance, plus a new-owner checklist.
- **Service:** a maintenance schedule with intervals by km and/or months. Tap *Done* and it logs the job and works out the next due date from the odometer.
- **Fix:** a problem tracker. Report an issue with a severity, follow it until it's fixed, and the repair cost goes into the log.
- **Check:** a 5-minute walk-around checklist. Anything that fails can become a tracked problem.
- **EV:** battery health (SOH and capacity bars) over time, a charging log with cost per kWh and fast-charge share, and battery-care tips for a hot climate.
- **Log:** the full history of service, repairs, charging and expenses, totals per year, and odometer history.
- **3D:** an interactive, roughly to-scale model of the car's mechanicals: battery, motor, inverter, charger, brakes, suspension, steering, cooling and more. Tap any part to see what it does, how it works, signs of trouble and its service items. Explode the car apart, or watch animated power flow for driving, regen, AC/DC charging, the 12V system and the coolant loop. The 3D engine is Three.js, loaded from jsDelivr and cached for offline use.
  - **Real car:** the default view shows the detailed "Nissan Leaf 2018" model by Gov3dstudio through Sketchfab's official embedded viewer (the model file is not stored in this repo). X-ray, parts and power flows use the app's own mechanical model.
  - **Detailed model:** tap *Load a detailed model file…* to swap the built-in body for a downloaded 3D model (`.glb` works best; `.gltf`, `.fbx` and `.obj` also work). It is scaled and centred automatically, and *Rotate 90°*, *Turn around* and *Tip 90°* fix its orientation. The file is stored only in your browser (IndexedDB) and is never uploaded, so the model's licence isn't affected by this public repo.
- **Info:** live recall lookups from the Israeli Ministry of Transport open data, warning-light meanings, a symptom troubleshooter, specs, and Israeli paperwork (annual test, license, insurance).
- **Car:** car details, *Sync from registry* (license expiry, last test date and km from data.gov.il), and backup export/import plus CSV export.

## Privacy

Nothing personal is in this repository. The plate, VIN, dates and everything you log are stored only in the browser's `localStorage`. The only network calls are the registry and recall lookups, which go straight from your browser to `data.gov.il` when you tap the button. Use **Car → Export backup** now and then, and use Import to move your data to another device.

## Run locally

Any static server works, for example:

```
npx http-server . -p 5173
```

## Deploy to GitHub Pages

1. Create a repository and push this folder to its `main` branch.
2. In the repository, go to **Settings → Pages → Build and deployment**, choose **Deploy from a branch**, then **main** / **(root)**.
3. The app will be at `https://<your-username>.github.io/<repo-name>/`.

## Maintenance intervals

The default intervals are typical for a 2nd-gen Leaf in a hot climate. They are not official Nissan figures. Check them against the service book and edit any item in the app.
