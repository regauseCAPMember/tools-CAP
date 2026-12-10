# ELT Circumcenter Offline

Serve this folder over HTTPS (for example, as a folder on GitHub Pages). For a local desktop check, run `python3 -m http.server 8000` from this folder and open `http://localhost:8000/`. On your flight device, open the HTTPS page while connected and wait for **Ready to reopen offline**. If prompted, reload normally while online. Use the same browser or installed web app for setup and field use. Before flight, disconnect Wi-Fi and cellular data, reopen the page, and check whether GPS records a fresh fix outdoors. Verify with the actual device and browser you intend to use. Browser location permission, a usable position source, and retained site data are required.

1. Tap **Start GPS Tracking** and allow location access.
2. Tap **Record Circumcenter** at each observation. The table shows fix time in UTC, coordinates, and reported GPS accuracy.
3. Use the trash icon to remove a bad observation. The estimate recalculates immediately. Recorded points survive a reload when browser storage is available. Delete prior points individually before starting a new set.
4. Read the estimate, true bearing and distance in nautical miles above the controls. Bearing and distance update with the current GPS fix. Aircraft GPS track is the direction of travel over the ground and may differ from the nose direction. It displays when the browser supplies it.

The solver projects points to a local east/north plane and solves the perpendicular-bisector equations. Three well-spaced points define one circumcenter. Four or more produce a least-squares estimate across all chords, with longer chords having more influence than shorter ones. The displayed radial RMS measures how closely points agree with the fitted circle. It cannot quantify the actual ELT location error, and three points provide no independent fit check. The method assumes the observations represent approximately equal range to the source. Nearly collinear points can produce a distant or unstable estimate. The application is a search aid and requires field validation on the intended equipment.

The page requires zero map, tile, font, API or CDN requests. The service worker caches the app shell after the first successful load. Keep the page in the foreground for GPS updates. Site-data deletion or browser eviction can remove both cached assets and recorded points. When updating deployed assets, bump the service worker cache version and close existing app tabs to let its replacement activate.

Geometry lives in `js/geometry.js`, and GPS, display and storage live in `js/app.js`. A future handoff can use the recorded `{lat, lon, time, accuracy}` objects, the estimated center and fit, and the live fix and track.
