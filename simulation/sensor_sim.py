"""Pretends to be a sensor on a slope and sends a reading to the API every 2 seconds.

It repeats an 80-second story: a calm slope, heavy rain, tremors, a slide, then recovery.
"""
import random
import time

import requests

NODE_ID = "node_alpha_01"
API_URL = "http://127.0.0.1:8000/ingest-telemetry"
SECONDS_BETWEEN_READINGS = 2

# (phase, readings, soil moisture from -> to, ground movement range, sideways vibration range)
PHASES = [
    ("Calm",     10, (25, 25), (0.0, 0.05), (0.0, 0.02)),
    ("Rain",     10, (25, 80), (0.0, 0.15), (0.0, 0.10)),
    ("Tremors",   5, (80, 88), (0.1, 0.40), (0.6, 0.90)),
    ("Slide",     5, (88, 92), (0.8, 3.50), (0.9, 1.50)),
    ("Recovery", 10, (55, 25), (0.0, 0.10), (0.0, 0.05)),
]


def story():
    """Yields (phase name, reading) for ever."""
    while True:
        for name, count, (wet_from, wet_to), movement, vibration in PHASES:
            for step in range(count):
                moisture = wet_from + (wet_to - wet_from) * step / (count - 1)
                yield name, {
                    "node_id": NODE_ID,
                    "radar_displacement": round(random.uniform(*movement), 4),
                    "imu_vibration_x": round(random.uniform(*vibration) * random.choice([-1, 1]), 4),
                    "imu_vibration_y": round(random.uniform(0, vibration[1]) * random.choice([-1, 1]), 4),
                    "imu_vibration_z": round(9.81 + random.uniform(-1, 1) * vibration[1], 4),
                    "soil_moisture": round(moisture + random.uniform(-1.5, 1.5), 2),
                }


def main():
    print(f"Sending readings for {NODE_ID} to {API_URL}. Press Ctrl+C to stop.")
    for phase, reading in story():
        while True:
            try:
                response = requests.post(API_URL, json=reading, timeout=5)
                response.raise_for_status()
                break
            except requests.ConnectionError:
                print("Waiting for the API to start...")
            except requests.RequestException as error:
                print(f"The API could not take the reading: {error}")
            time.sleep(SECONDS_BETWEEN_READINGS)
        print(
            f"{phase:<8} | {response.json()['severity']:<7} | "
            f"movement {reading['radar_displacement']} mm | soil {reading['soil_moisture']}%"
        )
        time.sleep(SECONDS_BETWEEN_READINGS)


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nSimulation stopped.")
