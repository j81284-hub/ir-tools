# Lesion MR teaching prototype

A teaching viewer for CT anatomy and lesions: a 3D model next to scrollable CT slices, usable on a phone, a computer,
and as a mixed reality (MR) scene on a Meta Quest 3, alone or with several people in one room.

**All images are synthetic phantoms generated in code. There is no patient data in this repository.**

## What it does

| Area | Status |
| --- | --- |
| Six lesion cases (HCC, hemangioma, colorectal metastases, intrahepatic cholangiocarcinoma, cyst, renal cell carcinoma) | Done, on the abdomen phantom |
| Normal heart case: four chambers, great vessels, coronary arteries | Done, on the chest phantom |
| 3D reconstruction from the segmented volume, four view modes, per-structure switches | Done |
| Labels, measurements (lesion diameter, volume, nearest vessel, skin distance; chamber volumes for the heart) | Done |
| CT slices: axial / coronal / sagittal, four contrast phases, four windows, cine, slice shown on the model, cut-away | Done |
| Guided tour of the controls, on the page and in the headset | Done |
| English and Traditional Chinese interface | Done |
| MR mode (WebXR passthrough): ray buttons, grab, two-hand turn and resize, thumbstick scrolling | Passing in Meta's emulator. **Not yet tried on a real headset.** |
| Multi-user rooms: presenter and followers, shared case, view, CT slices and model pose | Passing between browsers and emulated headsets. **Not yet tried on real headsets.** |
| Space alignment so everyone sees the model in the same physical place | Two-mark manual alignment, checked in the emulator. **Not yet tried on real headsets.** |
| Real patient CT | Not started. Needs de-identified data and a conversion script. |

## Run it

No build step. The page is plain HTML and ES modules. three.js 0.187.0 is kept in `vendor/`, so the page needs no outside
network once it has loaded (the fonts fall back to system fonts when Google Fonts is unreachable).

```
npm install
npm run serve
```

Then open `http://localhost:8080/` on the same computer.

## Several people in one room

The room server serves the page and relays messages between everyone in a room. Start it on a laptop that is on the
same Wi-Fi as the headsets:

```
npm run room
```

It prints an address such as `https://192.168.1.23:8443/`. Open that address in the Meta Quest Browser on each headset
(and on any phone or computer that should follow along).

- The server uses a self-signed certificate, created on first start in `artifacts/cert`. Each device shows a
  certificate warning once: choose **Advanced**, then continue. Headsets need HTTPS for MR mode.
- If the hospital Wi-Fi blocks devices from reaching each other, use a separate wireless router.
- In the page, open the **Room** panel, enter the same room code on every device and press **Create or join**.
  The first person in the room presents. Do this before entering MR; inside MR the console has a **Join room** button
  that uses the last code.
- The presenter's case, view mode, labels, cut-away, CT slice and model pose are followed by everyone.
  The presenter can stop syncing CT slices (everyone then scrolls on their own) and can let everyone control.
  Anyone can take over with **Become presenter**.
- Without the room server the page still offers rooms, but only between tabs of one browser. Inside Claude, the page
  links everyone who has the artifact open.

### Space alignment

Each headset tracks from its own origin, so the model needs a common anchor in the real room.

1. Put two marks on a table, 30 to 60 cm apart (tape crosses work). Call them A and B.
2. In MR, press **Align space** on the console.
3. Touch the front of the controller to mark A and pull the trigger, then do the same on mark B. Squeeze the grip to cancel.
4. Every person repeats steps 2 and 3 on the same marks.

The model then sits 30 cm above the midpoint of the marks, in the same place for everyone. Use controllers for this
step, not hand tracking. Alignment lasts until you leave MR.

## Tests

```
npm test
npm run test:browser
```

- `npm test` checks both phantoms, the surface reconstruction, the measurements, the slice orientation, the guide logic
  and the room logic (presenter election, permissions, hand-over, timeouts).
- `npm run test:browser` runs two scripts in headless Chrome. The first walks through every case and view, completes
  the guide, then runs MR mode in Meta's WebXR emulator (IWER): ray buttons, grab, two-hand resize, thumbstick, exit.
  The second starts the room server, puts two pages in a room and checks following, permissions and hand-over, then
  aligns two emulated headsets that have different tracking origins and checks that both place the model at the same
  physical position and orientation. Screenshots go to `artifacts/shots`.
  Set `CHROME` to the Chrome binary if it is not at `/usr/bin/google-chrome`.

## Deployment

This folder lives inside the `ir-tools` site repository and goes online with it.

- Pushing to `main` runs `node --test` for the whole repository, which includes the unit tests in `lesion-mr/tests/`.
  When they pass, the site is published to GitHub Pages and this page is at `<site address>/lesion-mr/`.
- `.github/workflows/lesion-mr-browser.yml` runs the browser tests when something under `lesion-mr/` changes.
  It does not block publishing.
- The published page is enough for one headset. Rooms between headsets need the room server, because a static site has no relay.
- This folder is left out of the site's offline pre-cache on purpose (three.js is about 2 MB).

## Layout

```
index.html            page and styles
src/phantom.js        synthetic abdomen CT (labels, HU per phase, noise) and shared building blocks
src/heart.js          synthetic chest CT with a normal heart
src/cases.js          the cases and their teaching text
src/surfacenets.js    surface reconstruction and smoothing
src/slices.js         CT slice rendering and windowing
src/measure.js        diameter and distance measurements
src/guide.js          guided tour: steps and completion checks
src/net.js            multi-user rooms: transports and room logic
src/app.js            3D scene, CT viewer, page interface
src/xr.js             MR mode, space alignment, shared pointers
src/i18n.js           interface text
vendor/               three.js 0.187.0 (MIT licence) and its orbit controls
tools/server.mjs      web server and room relay
tools/                screenshot and browser test scripts
tests/                unit tests
```

## Limits

- Teaching use only. Measurements are estimates from the reconstruction and must not be used for diagnosis or treatment.
- The phantoms are schematic: shapes are simple, enhancement values are typical textbook numbers, and the coronary
  arteries are drawn thicker than in life so they stay visible at 2 mm voxels.
- Rooms have no password. Anyone on the same network who knows the room code can join and can take over as presenter.
