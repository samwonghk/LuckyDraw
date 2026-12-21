# Lucky Day

The app synchronizes its title, draw items, spins, and result dialog through a single Node.js WebSocket server.

## Run locally

```sh
npm install
npm start
```

Open `http://localhost:3000` on the host computer. For other devices on the same network, open the host computer's LAN address on port 3000.

## Deploy for internet access

Deploy this folder as a single Node.js web service on a host that supports WebSocket upgrades. Use `npm start` as the start command and let the host provide the `PORT` environment variable. Open the deployed HTTPS URL from each client; the app automatically uses a secure WebSocket connection.

The server saves the shared title and items in `.lucky-draw-state.json`. Keep the service on one instance and attach persistent storage for that file if the host uses an ephemeral filesystem. Anyone who can reach the service can edit the shared draw and spin it, so only share the URL with trusted participants.
