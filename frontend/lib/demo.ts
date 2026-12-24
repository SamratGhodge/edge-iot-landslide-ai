// The online demo: the simulator, agents and storage from the Python version, running in the browser.
// The rules match ai_core/agents.py and the story matches simulation/sensor_sim.py.
import type { DashboardState, Reading, Severity } from "./types.ts";

const MOVEMENT_LIMIT = 0.5; // millimetres
const VIBRATION_LIMIT = 0.5; // sideways, either axis
const MOISTURE_LIMIT = 60; // percent
const STATUS_HOLD_SECONDS = 20;
const SECONDS_BETWEEN_READINGS = 2;

export type Measurements = Omit<Reading, "id" | "timestamp">;

/** Runs the three agents on one reading. */
export function judge(data: Measurements): { severity: Severity; reasoning: string } {
  const moved = Math.abs(data.radar_displacement) > MOVEMENT_LIMIT;
  const shook = Math.max(Math.abs(data.imu_vibration_x), Math.abs(data.imu_vibration_y)) > VIBRATION_LIMIT;
  const wet = data.soil_moisture > MOISTURE_LIMIT;

  const score = ((moved ? 2 : 0) + (shook ? 1 : 0)) * (wet ? 1.5 : 1);
  const severity = score >= 3 ? "Danger" : score >= 1 ? "Warning" : "Normal";

  const decision = {
    Danger: "DANGER. Send the alert now.",
    Warning: "WARNING. Watch this slope closely.",
    Normal: "normal. No action needed.",
  }[severity];
  const reasoning = [
    `Sentinel: ${moved ? `ground moved ${data.radar_displacement} mm` : "ground is steady"}, ${shook ? "tremors detected" : "no tremors"}.`,
    `Analyst: soil ${wet ? `is saturated (${data.soil_moisture}%), risk raised` : `moisture is safe (${data.soil_moisture}%)`}.`,
    `Commander: ${decision}`,
  ].join("\n");
  return { severity, reasoning };
}

type Range = [number, number];
const PHASES: { readings: number; moisture: Range; movement: Range; vibration: Range }[] = [
  { readings: 10, moisture: [25, 25], movement: [0, 0.05], vibration: [0, 0.02] }, // Calm
  { readings: 10, moisture: [25, 80], movement: [0, 0.15], vibration: [0, 0.1] }, // Rain
  { readings: 5, moisture: [80, 88], movement: [0.1, 0.4], vibration: [0.6, 0.9] }, // Tremors
  { readings: 5, moisture: [88, 92], movement: [0.8, 3.5], vibration: [0.9, 1.5] }, // Slide
  { readings: 10, moisture: [55, 25], movement: [0, 0.1], vibration: [0, 0.05] }, // Recovery
];

const between = ([low, high]: Range, digits = 4) => Number((low + Math.random() * (high - low)).toFixed(digits));
const eitherWay = (value: number) => (Math.random() < 0.5 ? -value : value);

/** The simulated slope: calm, rain, tremors, slide, recovery, and round again. */
export function* story(): Generator<Measurements, never> {
  while (true) {
    for (const { readings, moisture: [from, to], movement, vibration } of PHASES) {
      for (let step = 0; step < readings; step++) {
        const moisture = from + ((to - from) * step) / (readings - 1);
        yield {
          node_id: "node_alpha_01",
          radar_displacement: between(movement),
          imu_vibration_x: eitherWay(between(vibration)),
          imu_vibration_y: eitherWay(between([0, vibration[1]])),
          imu_vibration_z: between([9.81 - vibration[1], 9.81 + vibration[1]]),
          soil_moisture: between([moisture - 1.5, moisture + 1.5], 2),
        };
      }
    }
  }
}

const dangerousReading = (): Measurements => ({
  node_id: "node_alpha_01",
  radar_displacement: between([1.5, 4]),
  imu_vibration_x: between([0.8, 2]),
  imu_vibration_y: between([-2, 2]),
  imu_vibration_z: between([7, 12]),
  soil_moisture: between([85, 98], 2),
});

/** Adds a reading to the state, the way the API and its database do. */
export function addReading(state: DashboardState, data: Measurements, now = Date.now()): DashboardState {
  const { severity, reasoning } = judge(data);
  const id = state.reading_count + 1;
  const row = { id, timestamp: new Date(now).toISOString(), node_id: data.node_id };

  const alerts = severity === "Normal" ? state.alerts : [{ ...row, severity, message: reasoning }, ...state.alerts];
  const recent = alerts.filter((alert) => now - Date.parse(alert.timestamp) <= STATUS_HOLD_SECONDS * 1000);
  return {
    status: recent.some((alert) => alert.severity === "Danger") ? "Danger" : recent.length ? "Warning" : "Normal",
    reading_count: id,
    telemetry: [{ ...data, ...row }, ...state.telemetry].slice(0, 150),
    // Enough to cover the hold time; the dashboard shows the newest five
    alerts: alerts.slice(0, 50),
    ai_logs: [{ ...row, severity, reasoning }, ...state.ai_logs].slice(0, 10),
  };
}

export const EMPTY: DashboardState = { status: "Normal", reading_count: 0, telemetry: [], alerts: [], ai_logs: [] };

let send: (data: Measurements) => void = () => {};

export function listenToDemo(onState: (state: DashboardState) => void, onConnected: (connected: boolean) => void) {
  let state = EMPTY;
  const readings = story();
  send = (data) => {
    state = addReading(state, data);
    onState({ ...state, alerts: state.alerts.slice(0, 5) });
  };
  const next = () => send(readings.next().value);

  onConnected(true);
  next();
  const timer = setInterval(next, SECONDS_BETWEEN_READINGS * 1000);
  return () => clearInterval(timer);
}

export const simulateDangerInDemo = () => send(dangerousReading());
