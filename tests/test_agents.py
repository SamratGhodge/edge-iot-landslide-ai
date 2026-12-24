import pytest
from pydantic import ValidationError

from ai_core.agents import SensorData, judge

CALM = dict(node_id="n1", radar_displacement=0.01, imu_vibration_x=0, imu_vibration_y=0, imu_vibration_z=9.8, soil_moisture=25)


def severity(**changes):
    return judge(SensorData(**{**CALM, **changes}))[0]


@pytest.mark.parametrize("changes, expected", [
    ({}, "Normal"),
    ({"soil_moisture": 90}, "Normal"),                                # Wet but nothing moves
    ({"imu_vibration_x": -0.8}, "Warning"),                           # Tremors: 1 point
    ({"radar_displacement": 2}, "Warning"),                           # Movement, dry: 2 points
    ({"radar_displacement": -2}, "Warning"),                          # Movement towards the slope counts too
    ({"imu_vibration_y": 0.8, "soil_moisture": 90}, "Warning"),       # 1 x 1.5
    ({"radar_displacement": 2, "soil_moisture": 90}, "Danger"),       # 2 x 1.5
    ({"radar_displacement": 2, "imu_vibration_x": 0.8}, "Danger"),    # 2 + 1
    ({"radar_displacement": 0.5, "imu_vibration_x": 0.5}, "Normal"),  # Exactly on the limit is still fine
])
def test_severity(changes, expected):
    assert severity(**changes) == expected


def test_reasoning_has_one_line_per_agent():
    _, reasoning = judge(SensorData(**CALM))
    assert [line.split(":")[0] for line in reasoning.splitlines()] == ["Sentinel", "Analyst", "Commander"]


@pytest.mark.parametrize("bad", [{"soil_moisture": 130}, {"radar_displacement": float("nan")}, {"node_id": ""}])
def test_impossible_readings_are_rejected(bad):
    with pytest.raises(ValidationError):
        SensorData(**{**CALM, **bad})
