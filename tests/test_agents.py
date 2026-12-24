import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from ai_core.agents import SensorData, judge

CALM = dict(node_id="n1", radar_displacement=0.01, imu_vibration_x=0, imu_vibration_y=0, imu_vibration_z=9.8, soil_moisture=25)


# The online demo runs the same cases (frontend/lib/demo.test.ts), so both versions follow the same rules
CASES = json.loads((Path(__file__).parent / "agent_cases.json").read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", CASES, ids=lambda case: case["name"])
def test_severity(case):
    assert judge(SensorData(**{**CALM, **case["reading"]}))[0] == case["severity"]


def test_reasoning_has_one_line_per_agent():
    _, reasoning = judge(SensorData(**CALM))
    assert [line.split(":")[0] for line in reasoning.splitlines()] == ["Sentinel", "Analyst", "Commander"]


@pytest.mark.parametrize("bad", [{"soil_moisture": 130}, {"radar_displacement": float("nan")}, {"node_id": ""}])
def test_impossible_readings_are_rejected(bad):
    with pytest.raises(ValidationError):
        SensorData(**{**CALM, **bad})
