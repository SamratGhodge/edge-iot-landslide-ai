"""The API: receives sensor readings, judges them, stores them and keeps dashboards up to date."""
import random
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from ai_core import database
from ai_core.agents import SensorData, judge

# How long an alert keeps the status raised after the last bad reading
STATUS_HOLD_SECONDS = 20


@asynccontextmanager
async def lifespan(app: FastAPI):
    database.create_tables()
    yield


app = FastAPI(title="Agentic AI Landslide Command Center", lifespan=lifespan)

# Only a dashboard on this computer may call the API from a browser
app.add_middleware(
    CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):\d+",
    allow_methods=["*"],
    allow_headers=["*"],
)

dashboards: set[WebSocket] = set()


async def process_reading(data: SensorData) -> str:
    severity, reasoning = judge(data)
    database.save_reading(data.model_dump(), severity, reasoning)
    state = database.dashboard_state(STATUS_HOLD_SECONDS)
    for socket in list(dashboards):
        try:
            await socket.send_json(state)
        except (WebSocketDisconnect, RuntimeError):
            dashboards.discard(socket)  # That browser tab was closed
    return severity


@app.post("/ingest-telemetry")
async def ingest_telemetry(data: SensorData):
    return {"status": "success", "severity": await process_reading(data)}


@app.post("/trigger-anomaly")
async def trigger_anomaly():
    """The dashboard's "Simulate danger" button: sends one dangerous reading."""
    data = SensorData(
        node_id="node_alpha_01",
        radar_displacement=round(random.uniform(1.5, 4.0), 4),
        imu_vibration_x=round(random.uniform(0.8, 2.0), 4),
        imu_vibration_y=round(random.uniform(-2.0, 2.0), 4),
        imu_vibration_z=round(random.uniform(7.0, 12.0), 4),
        soil_moisture=round(random.uniform(85.0, 98.0), 2),
    )
    return {"status": "success", "severity": await process_reading(data)}


@app.websocket("/live")
async def live(socket: WebSocket):
    """Sends the current state when a dashboard connects, then again after every reading."""
    await socket.accept()
    dashboards.add(socket)
    try:
        await socket.send_json(database.dashboard_state(STATUS_HOLD_SECONDS))
        while True:
            await socket.receive_text()  # Dashboards send nothing; this waits for the tab to close
    except WebSocketDisconnect:
        pass
    finally:
        dashboards.discard(socket)


@app.get("/")
def health_check():
    return {"status": "AI Core is Online"}
