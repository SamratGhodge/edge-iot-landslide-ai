"""Three rule-based agents that judge one sensor reading.

Each one adds its own line of reasoning and passes the result on:
Sentinel (is anything moving?) -> Analyst (does the soil make it worse?) -> Commander (how serious is it?)
"""
from pydantic import BaseModel, Field

# A reading above these limits counts as unusual
MOVEMENT_LIMIT = 0.5   # millimetres
VIBRATION_LIMIT = 0.5  # sideways, either axis
MOISTURE_LIMIT = 60.0  # percent


class SensorData(BaseModel):
    node_id: str = Field(min_length=1, max_length=64)
    radar_displacement: float = Field(allow_inf_nan=False)
    imu_vibration_x: float = Field(allow_inf_nan=False)
    imu_vibration_y: float = Field(allow_inf_nan=False)
    imu_vibration_z: float = Field(allow_inf_nan=False)
    soil_moisture: float = Field(ge=0, le=100, allow_inf_nan=False)


def sentinel(data: SensorData) -> tuple[int, str]:
    """2 points for ground movement, 1 point for vibration."""
    score = 0
    if abs(data.radar_displacement) > MOVEMENT_LIMIT:
        score += 2
        movement = f"ground moved {data.radar_displacement} mm"
    else:
        movement = "ground is steady"
    if max(abs(data.imu_vibration_x), abs(data.imu_vibration_y)) > VIBRATION_LIMIT:
        score += 1
        vibration = "tremors detected"
    else:
        vibration = "no tremors"
    return score, f"Sentinel: {movement}, {vibration}."


def analyst(data: SensorData, score: int) -> tuple[float, str]:
    """Wet soil makes the same movement 1.5 times as risky."""
    if data.soil_moisture > MOISTURE_LIMIT:
        return score * 1.5, f"Analyst: soil is saturated ({data.soil_moisture}%), risk raised."
    return score, f"Analyst: soil moisture is safe ({data.soil_moisture}%)."


def commander(score: float) -> tuple[str, str]:
    if score >= 3:
        return "Danger", "Commander: DANGER. Send the alert now."
    if score >= 1:
        return "Warning", "Commander: WARNING. Watch this slope closely."
    return "Normal", "Commander: normal. No action needed."


def judge(data: SensorData) -> tuple[str, str]:
    """Runs all three agents. Returns the severity and the full reasoning."""
    score, sentinel_text = sentinel(data)
    score, analyst_text = analyst(data, score)
    severity, commander_text = commander(score)
    return severity, "\n".join([sentinel_text, analyst_text, commander_text])
