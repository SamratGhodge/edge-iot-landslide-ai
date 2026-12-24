// Where the Python API (ai_core/main.py) runs
const API_HOST = "localhost:8000";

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

/** Listens for live updates and reconnects by itself. Returns a function that stops listening. */
export function listen(onState: (state: DashboardState) => void, onConnected: (connected: boolean) => void) {
  let socket: WebSocket;
  let retry: ReturnType<typeof setTimeout>;
  let stopped = false;

  const connect = () => {
    socket = new WebSocket(`ws://${API_HOST}/live`);
    socket.onopen = () => !stopped && onConnected(true);
    socket.onmessage = (event) => !stopped && onState(JSON.parse(event.data));
    socket.onclose = () => {
      if (stopped) return;
      onConnected(false);
      retry = setTimeout(connect, 2000);
    };
  };
  connect();

  return () => {
    stopped = true;
    clearTimeout(retry);
    socket.close();
  };
}

export async function simulateDanger() {
  const response = await fetch(`http://${API_HOST}/trigger-anomaly`, { method: "POST" });
  if (!response.ok) throw new Error(`The API answered with ${response.status}`);
}
