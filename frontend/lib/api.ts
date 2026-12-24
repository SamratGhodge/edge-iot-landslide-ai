import type { DashboardState } from "./types.ts";
import { listenToDemo, simulateDangerInDemo } from "./demo.ts";

// Where the Python API (ai_core/main.py) runs
const API_HOST = "localhost:8000";

/** True on the public website, which has no API: the simulator and agents then run in the browser. */
export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO === "true";

/** Listens for live updates and reconnects by itself. Returns a function that stops listening. */
export function listen(onState: (state: DashboardState) => void, onConnected: (connected: boolean) => void) {
  if (IS_DEMO) return listenToDemo(onState, onConnected);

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
  if (IS_DEMO) return simulateDangerInDemo();

  const response = await fetch(`http://${API_HOST}/trigger-anomaly`, { method: "POST" });
  if (!response.ok) throw new Error(`The API answered with ${response.status}`);
}
