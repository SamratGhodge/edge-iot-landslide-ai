import sqlite3

import pytest
from fastapi.testclient import TestClient

from ai_core import database
from ai_core.main import app
from simulation.sensor_sim import PHASES, story

CALM = dict(node_id="n1", radar_displacement=0.01, imu_vibration_x=0, imu_vibration_y=0, imu_vibration_z=9.8, soil_moisture=25)


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(database, "DB_PATH", tmp_path / "test.db")
    with TestClient(app) as client:
        yield client


def test_dashboard_gets_the_state_on_connect_and_after_each_reading(client):
    with client.websocket_connect("/live") as socket:
        assert socket.receive_json() == {"status": "Normal", "reading_count": 0, "telemetry": [], "alerts": [], "ai_logs": []}

        client.post("/ingest-telemetry", json=CALM)
        state = socket.receive_json()
        assert state["status"] == "Normal"
        assert state["telemetry"][0]["soil_moisture"] == 25
        assert state["alerts"] == []

        assert client.post("/trigger-anomaly").json()["severity"] == "Danger"
        state = socket.receive_json()
        assert state["status"] == "Danger"
        assert state["reading_count"] == 2
        assert len(state["alerts"]) == 1


def test_status_returns_to_normal_once_the_alert_is_old(client):
    client.post("/trigger-anomaly")
    with sqlite3.connect(database.DB_PATH) as db:
        db.execute("update alerts set timestamp = strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '-1 hour')")
    state = database.dashboard_state(20)
    assert state["status"] == "Normal"
    assert len(state["alerts"]) == 1  # It stays in the history


def test_a_later_warning_does_not_hide_a_recent_danger(client):
    client.post("/trigger-anomaly")
    client.post("/ingest-telemetry", json={**CALM, "imu_vibration_x": 0.8})
    assert database.dashboard_state(20)["status"] == "Danger"


def test_bad_readings_are_refused_and_not_stored(client):
    assert client.post("/ingest-telemetry", json={**CALM, "soil_moisture": 500}).status_code == 422
    assert client.post("/ingest-telemetry", json={"node_id": "n1"}).status_code == 422
    assert database.dashboard_state(20)["reading_count"] == 0


def test_readings_survive_a_restart(client):
    client.post("/ingest-telemetry", json=CALM)
    with TestClient(app):
        assert database.dashboard_state(20)["reading_count"] == 1


def test_simulated_story_goes_from_normal_to_danger(client):
    expected = {"Calm": "Normal", "Rain": "Normal", "Tremors": "Warning", "Slide": "Danger", "Recovery": "Normal"}
    readings = story()
    for _ in range(sum(phase[1] for phase in PHASES)):
        phase, reading = next(readings)
        assert client.post("/ingest-telemetry", json=reading).json()["severity"] == expected[phase], (phase, reading)
