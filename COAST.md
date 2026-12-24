# Hack City • Motion update

Open Hack-City-Drive.html in a WebGL 2 browser to play locally. The standalone build contains the textures, character portraits and bundled game. The preview starts at noon at the Oceanfront Promenade crosswalk. The clock menu lets you compare daylight, sunset and night. The preview has its own local save slot. Use a configured server for live AI and voice.

## Source project

Use Node.js 24. Run `npm ci` and `npm run dev` in the extracted project directory. Visit http://localhost:3000/?coast=1 for the daylight preview, http://localhost:3000/?coast=1&sunset for evening, or http://localhost:3000/ for the usual landing page. The README covers optional Gemini setup. Keep secrets on the server.

Walk with WASD or arrow keys, hold Shift to sprint, drag to look around, press F near a vehicle, E near a resident, and C to switch cameras. On phones use the direction pad and context buttons.

## Changes from the first coastal preview

The waterfront no longer has floating balcony rails or the light strip above the roof. Signs and lamp poles fit the low facades. The photo-style cloud panorama stays aligned with world directions and fades with the clock. It is decorative scenery. Oceanfront Drive uses the standard city asphalt with no colored reflection layer.

Vehicle changes include split-spoke wheels, exhausts, a diffuser, glass trim, and updated lights. The player wears a two-tone jacket and cargo trousers. Character rigs retain their original faces and roles. The player walks at 4.5 m/s and sprints at 5.4 m/s before boosts. The movement update changes walking speed, stride, foot contact, arm swing and idle poses. Long trips now take more time on foot. Vehicles and fast travel remain available.

## Verification

Run `npm run lint`, `npm run build`, `npm run test:hackathon`, `node --import tsx tools/tests/offline-chat.mjs`, `node --import tsx tools/tests/performance.mjs` and `node --import tsx tools/tests/coast-motion.mjs`. Preview checks use software WebGL and desktop and phone viewport sizes. Physical Android hardware, live AI and mission balance at the revised speed have not been verified.

Press F or tap Drive near an accessible parked car, civilian vehicle or police cruiser. Traffic briefly yields when you approach on foot. The closest reachable car is selected. F or Exit parks the vehicle when there is room to step out. A claimed vehicle retains its model and stays available for the rest of this session, removing it from the moving fleet. Reloading the game resets the fleet.

Run `node --import tsx tools/tests/vehicle-access.mjs` for vehicle selection and exit checks.
