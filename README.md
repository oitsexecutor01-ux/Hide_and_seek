# Police-Thief-Street-Heist (Thief vs Police)

A full-stack real-time GPS multiplayer outdoor game built with the **MERN stack + Socket.IO + OpenStreetMap (Leaflet) + WebRTC**.

## Quick Start

1. **Install dependencies:**
   ```bash
   npm run install-all
   ```
2. **Configure environment variables:**
   - `server/.env` (already pre-configured for local MongoDB `mongodb://127.0.0.1:27017/police_thief_heist`)
   - `client/.env` (optional, Vite proxies `/api` and `/socket.io` to `http://localhost:5000` by default)
3. **Run backend & frontend in two terminals:**
   ```bash
   npm run dev:server
   npm run dev:client
   ```
4. **Run backend tests:**
   ```bash
   npm --prefix server test
   ```
