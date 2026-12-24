import type { Severity } from "./types";

/** "No data" is shown when readings stop, so a silent sensor never looks safe. */
export type Status = Severity | "No data";

export const STATUS_STYLE: Record<Status, { color: string; panel: string; text: string; hint: string }> = {
  Normal: { color: "#22c55e", panel: "border-green-600 bg-green-950/40", text: "text-green-400", hint: "The slope is steady." },
  Warning: { color: "#eab308", panel: "border-yellow-600 bg-yellow-950/40", text: "text-yellow-400", hint: "Something unusual. Watch this slope closely." },
  Danger: { color: "#ef4444", panel: "border-red-500 bg-red-950/50", text: "text-red-400", hint: "Signs of a landslide. Send the alert now." },
  "No data": { color: "#94a3b8", panel: "border-slate-600 bg-slate-900", text: "text-slate-300", hint: "No recent readings, so the slope's state is unknown." },
};
