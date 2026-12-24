import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { addReading, EMPTY, judge, type Measurements, story } from "./demo.ts";

const CALM: Measurements = {
  node_id: "n1", radar_displacement: 0.01, imu_vibration_x: 0, imu_vibration_y: 0, imu_vibration_z: 9.8, soil_moisture: 25,
};

// The same cases that the Python agents are tested with
const cases = JSON.parse(readFileSync(new URL("../../tests/agent_cases.json", import.meta.url), "utf-8"));
for (const { name, reading, severity } of cases) {
  test(`agents: ${name}`, () => assert.equal(judge({ ...CALM, ...reading }).severity, severity));
}

test("the story goes from normal to danger and back", () => {
  const readings = story();
  const seen = Array.from({ length: 40 }, () => judge(readings.next().value).severity);
  const expected = [...Array(20).fill("Normal"), ...Array(5).fill("Warning"), ...Array(5).fill("Danger"), ...Array(10).fill("Normal")];
  assert.deepEqual(seen, expected);
});

test("the status holds for 20 seconds after an alert, then clears", () => {
  const danger = addReading(EMPTY, { ...CALM, radar_displacement: 2, soil_moisture: 90 }, 0);
  assert.equal(danger.status, "Danger");
  assert.equal(addReading(danger, CALM, 20_000).status, "Danger");
  const later = addReading(danger, CALM, 21_000);
  assert.equal(later.status, "Normal");
  assert.equal(later.alerts.length, 1);
  assert.equal(later.reading_count, 2);
});
