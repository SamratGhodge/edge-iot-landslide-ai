"""Stores readings, reasoning and alerts in a local SQLite file (landslide.db)."""
import sqlite3
from contextlib import closing
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "landslide.db"
SCHEMA_PATH = ROOT / "database" / "schema.sql"


def connect() -> sqlite3.Connection:
    connection = sqlite3.connect(DB_PATH)
    connection.row_factory = sqlite3.Row
    return connection


def create_tables() -> None:
    with closing(connect()) as db:
        db.executescript(SCHEMA_PATH.read_text(encoding="utf-8"))


def save_reading(reading: dict, severity: str, reasoning: str) -> None:
    """Saves a reading with its judgement. Either everything is saved or nothing is."""
    node_id = reading["node_id"]
    with closing(connect()) as db, db:
        db.execute(
            """insert into telemetry_data
               (node_id, radar_displacement, imu_vibration_x, imu_vibration_y, imu_vibration_z, soil_moisture)
               values (:node_id, :radar_displacement, :imu_vibration_x, :imu_vibration_y, :imu_vibration_z, :soil_moisture)""",
            reading,
        )
        db.execute(
            "insert into ai_logs (node_id, severity, reasoning) values (?, ?, ?)",
            (node_id, severity, reasoning),
        )
        if severity != "Normal":
            db.execute(
                "insert into alerts (node_id, severity, message) values (?, ?, ?)",
                (node_id, severity, reasoning),
            )


def dashboard_state(hold_seconds: int) -> dict:
    """Everything the dashboard shows. Each list is newest first.

    The status is the worst alert of the last `hold_seconds`, so a short event stays visible
    for a while and the status still returns to Normal afterwards.
    """
    with closing(connect()) as db:
        def rows(query: str, *values) -> list[dict]:
            return [dict(row) for row in db.execute(query, values)]

        recent = rows(
            """select severity from alerts
               where timestamp >= strftime('%Y-%m-%dT%H:%M:%fZ', 'now', ?)
               order by severity = 'Danger' desc limit 1""",
            f"-{hold_seconds} seconds",
        )
        return {
            "status": recent[0]["severity"] if recent else "Normal",
            "reading_count": rows("select count(*) as total from telemetry_data")[0]["total"],
            "telemetry": rows("select * from telemetry_data order by id desc limit 150"),
            "alerts": rows("select * from alerts order by id desc limit 5"),
            "ai_logs": rows("select * from ai_logs order by id desc limit 10"),
        }
