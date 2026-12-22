# Lucky Day

The app synchronizes its title, draw items, spins, and result dialog through a single Node.js WebSocket server.

## Run offline

For a standalone version, open `luckydraw.html` directly in any modern browser (for example, double-click the file). No server, installation, or internet connection is required. In offline mode, changes are saved in that browser on that device and are not synchronized with other clients.

## Run locally

```sh
npm install
npm start
```

Open `http://localhost:3000` on the host computer. For other devices on the same network, open the host computer's LAN address on port 3000.

## Run with Docker Compose

Install Docker Desktop (or Docker Engine with the Docker Compose plugin), then run these commands from the project directory containing `docker-compose.yml` and `Dockerfile`:

```sh
docker compose up --build -d
```

Compose builds the `lucky-draw:1.0.3` image from the local `Dockerfile`, starts the `lucky-draw` service in the background, and maps host port `8888` to the app's port `3000`. Open <http://localhost:8888> on the host computer. Other devices on the same network can use `http://<host-LAN-address>:8888`.

To check the service and view its output:

```sh
docker compose ps
docker compose logs -f lucky-draw
```

Stop and remove the container and Compose network with:

```sh
docker compose down
```

The Compose file bind-mounts the project’s `./data` directory into the container at `/home/node/app/data`.

## Deploy for internet access

Deploy this folder as a single Node.js web service on a host that supports WebSocket upgrades. Use `npm start` as the start command and let the host provide the `PORT` environment variable. Open the deployed HTTPS URL from each client; the app automatically uses a secure WebSocket connection.

The server saves the shared title and items in `.lucky-draw-state.json`. Keep the service on one instance and attach persistent storage for that file if the host uses an ephemeral filesystem. Anyone who can reach the service can edit the shared draw and spin it, so only share the URL with trusted participants.
