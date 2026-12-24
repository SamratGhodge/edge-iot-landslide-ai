# Landslide Early Warning Prototype

**[Try the online demo](https://samratghodge.github.io/edge-iot-landslide-ai/)**

A prototype that takes sensor readings from a slope, judges how risky they are and shows the result on a live dashboard.

The sensor data is **simulated**, so you can run the whole system without any hardware. The three agents are rule-based: they use fixed limits, not a trained model.

![Dashboard showing a danger alert](docs/dashboard.png)

## Run it

There are no accounts, keys or settings files. The project needs Python 3.10+ and Node.js 20.9+. If yours are older, `start.sh` downloads private copies into the project folder and leaves your own versions alone.

```bash
git clone https://github.com/SamratGhodge/edge-iot-landslide-ai.git
cd edge-iot-landslide-ai
bash start.sh
```

The first run installs the packages. Then open http://localhost:3000. Press Ctrl+C in the terminal to stop everything.

`start.sh` works on macOS and Linux. On Windows, run it inside WSL.

## The online demo

The demo is the same dashboard with the simulator and agents running in your browser, so it needs no server. It uses the same rules as the Python version, and both are tested with the same cases (`tests/agent_cases.json`). It doesn't use the API or the database.

## What you will see

The simulator sends a reading every 2 seconds and repeats an 80-second story:

| Phase | What happens | Status |
|---|---|---|
| Calm | Dry, steady slope | Normal |
| Rain | Soil moisture climbs | Normal |
| Tremors | Vibration on wet soil | Warning |
| Slide | The ground moves | Danger |
| Recovery | Movement stops and the soil dries | Normal, 20 seconds after the last alert |

The **Simulate danger** button sends a dangerous reading straight away. If readings stop for 15 seconds, the dashboard shows **No data** instead of a status that may be out of date.

## How it works

1. **Simulator** (`simulation/sensor_sim.py`) sends readings to the API.
2. **Agents** (`ai_core/agents.py`) judge each reading:
   - **Sentinel** gives 2 points for ground movement above 0.5 mm and 1 point for sideways vibration above 0.5 m/s².
   - **Analyst** multiplies the points by 1.5 when soil moisture is above 60%.
   - **Commander** decides: 3 or more is Danger, 1 or more is Warning, anything lower is Normal.
3. **API** (`ai_core/main.py`, FastAPI) stores each reading and pushes it to open dashboards over a WebSocket.
4. **Database** (`ai_core/database.py`, SQLite) is one local file, `landslide.db`. The API creates it. Delete the file to start again from empty.
5. **Dashboard** (`frontend/`, Next.js) shows the status, readings, map, reasoning and alerts.

## Tests

After the first run:

```bash
.venv/bin/python -m pip install -r requirements-dev.txt
.venv/bin/python -m pytest
npm --prefix frontend test
```

GitHub runs the tests and builds the dashboard on every change.

## Limits

- The limits (0.5 mm, 0.5 m/s², 60%) are examples and are not calibrated for a real slope. Don't use this to protect people.
- It handles one simulated sensor, and everything runs on one computer.
- The map background needs an internet connection.

## Tech stack

Python, FastAPI, SQLite, WebSockets, Next.js, TypeScript, Tailwind CSS, Chart.js, Leaflet
