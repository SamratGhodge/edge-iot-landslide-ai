export type Severity = "Normal" | "Warning" | "Danger";

export type Reading = {
  id: number;
  timestamp: string;
  node_id: string;
  radar_displacement: number;
  imu_vibration_x: number;
  imu_vibration_y: number;
  imu_vibration_z: number;
  soil_moisture: number;
};

export type Alert = { id: number; timestamp: string; node_id: string; severity: Severity; message: string };
export type AgentLog = { id: number; timestamp: string; node_id: string; severity: Severity; reasoning: string };

/** What the API sends after every reading. Each list is newest first. */
export type DashboardState = {
  status: Severity;
  reading_count: number;
  telemetry: Reading[];
  alerts: Alert[];
  ai_logs: AgentLog[];
};
