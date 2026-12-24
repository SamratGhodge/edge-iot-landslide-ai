"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { CircleCheck, CircleHelp, OctagonAlert, TriangleAlert, Zap } from "lucide-react";
import ReadingsChart, { METRICS } from "@/components/ReadingsChart";
import { IS_DEMO, listen, simulateDanger } from "@/lib/api";
import { STATUS_STYLE, type Status } from "@/lib/status";
import type { DashboardState } from "@/lib/types";

const LiveMap = dynamic(() => import("@/components/Map"), { ssr: false });

const STATUS_ICON = { Normal: CircleCheck, Warning: TriangleAlert, Danger: OctagonAlert, "No data": CircleHelp };

// Readings arrive every 2 seconds. After this long without one, the status is unknown.
const STALE_AFTER_SECONDS = 15;

const time = (timestamp: string) => new Date(timestamp).toLocaleTimeString();

function Panel({ title, className = "", children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <section className={`rounded-xl border border-slate-800 bg-slate-900 p-5 ${className}`}>
      <h2 className="mb-4 text-lg font-semibold text-slate-200">{title}</h2>
      {children}
    </section>
  );
}

function Severity({ value }: { value: Status }) {
  const Icon = STATUS_ICON[value];
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${STATUS_STYLE[value].text}`}>
      <Icon size={14} aria-hidden /> {value}
    </span>
  );
}

export default function Dashboard() {
  const [state, setState] = useState<DashboardState | null>(null);
  const [connected, setConnected] = useState(false);
  const [now, setNow] = useState(0);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");

  useEffect(() => listen(setState, setConnected), []);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const latest = state?.telemetry[0];
  const age = latest && now ? Math.max(0, Math.round((now - Date.parse(latest.timestamp)) / 1000)) : null;
  const live = connected && age !== null && age <= STALE_AFTER_SECONDS;
  const status: Status = live && state ? state.status : "No data";
  const StatusIcon = STATUS_ICON[status];

  const sendDanger = async () => {
    setSending(true);
    setSendError("");
    try {
      await simulateDanger();
    } catch {
      setSendError("Couldn't reach the API. Check that it is running on port 8000.");
    } finally {
      setSending(false);
    }
  };

  return (
    <main className="mx-auto max-w-7xl p-4 sm:p-6">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-blue-400 sm:text-3xl">Agentic AI Landslide Command Center</h1>
          <p className="mt-1 text-slate-400">Simulated slope sensor, judged by three rule-based agents</p>
          {IS_DEMO && (
            <p className="mt-1 text-sm text-slate-400">
              This demo runs in your browser and starts again when you reload.{" "}
              <a className="text-blue-400 underline" href="https://github.com/SamratGhodge/edge-iot-landslide-ai">
                See the full version with the Python API
              </a>
            </p>
          )}
        </div>
        <div>
          <button
            onClick={sendDanger}
            disabled={sending}
            className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          >
            <Zap size={18} aria-hidden /> Simulate danger
          </button>
          {sendError && <p role="alert" className="mt-2 max-w-64 text-sm text-red-400">{sendError}</p>}
        </div>
      </header>

      <div className="grid gap-5 lg:grid-cols-4">
        <section aria-live="polite" className={`flex flex-col items-center justify-center rounded-xl border p-6 text-center ${STATUS_STYLE[status].panel}`}>
          <StatusIcon size={48} className={STATUS_STYLE[status].text} aria-hidden />
          <h2 className="mt-3 text-2xl font-bold">{status}</h2>
          <p className="mt-2 text-sm text-slate-300">{STATUS_STYLE[status].hint}</p>
        </section>

        <Panel title="Latest reading">
          <dl className="space-y-3">
            {Object.values(METRICS).map(({ label, unit, limit, value }) => {
              const reading = latest && value(latest);
              const over = reading !== undefined && reading > limit;
              return (
                <div key={label} className="flex items-baseline justify-between gap-2">
                  <dt className="text-sm text-slate-400">{label}</dt>
                  <dd className="text-right font-semibold tabular-nums">
                    {reading === undefined ? "–" : `${reading.toFixed(2)} ${unit}`}
                    <span className={`block text-xs font-normal ${over ? "text-yellow-400" : "text-slate-500"}`}>
                      {over ? "above" : "limit"} {limit} {unit}
                    </span>
                  </dd>
                </div>
              );
            })}
          </dl>
        </Panel>

        <Panel title="Sensor node">
          <dl className="space-y-3 text-sm">
            {[
              ["Node", latest?.node_id ?? "–"],
              ["Source", IS_DEMO ? "Browser demo" : connected ? "API connected" : "API not connected"],
              ["Last reading", age === null ? "–" : `${age} s ago`],
              ["Readings stored", state?.reading_count.toLocaleString() ?? "–"],
            ].map(([label, value]) => (
              <div key={label} className="flex justify-between gap-2">
                <dt className="text-slate-400">{label}</dt>
                <dd className="font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {!connected && <p className="mt-4 text-sm text-slate-400">Trying to reach the API on port 8000…</p>}
        </Panel>

        <section aria-label="Map" className="relative z-0 h-64 rounded-xl border border-slate-800 bg-slate-900 p-2">
          <LiveMap status={status} />
        </section>

        <Panel title="Readings" className="min-w-0 lg:col-span-2">
          <ReadingsChart readings={state?.telemetry ?? []} />
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer text-slate-300">Show the last 10 readings as a table</summary>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left tabular-nums">
                <thead className="text-slate-400">
                  <tr>
                    <th className="py-1 pr-4 font-medium">Time</th>
                    {Object.values(METRICS).map(({ label, unit }) => (
                      <th key={label} className="py-1 pr-4 font-medium">{label} ({unit})</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {state?.telemetry.slice(0, 10).map((reading) => (
                    <tr key={reading.id} className="border-t border-slate-800">
                      <td className="py-1 pr-4 whitespace-nowrap">{time(reading.timestamp)}</td>
                      {Object.values(METRICS).map(({ label, value }) => (
                        <td key={label} className="py-1 pr-4">{value(reading).toFixed(2)}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </Panel>

        <Panel title="Agent reasoning" className="min-w-0">
          <ul className="max-h-80 space-y-3 overflow-y-auto" tabIndex={0} aria-label="Agent reasoning, newest first">
            {state?.ai_logs.map((log) => (
              <li key={log.id} className="rounded-lg bg-slate-800 p-3 text-xs leading-relaxed text-slate-300">
                <div className="mb-1 flex justify-between gap-2">
                  <Severity value={log.severity} />
                  <time className="text-slate-400">{time(log.timestamp)}</time>
                </div>
                <p className="whitespace-pre-wrap">{log.reasoning}</p>
              </li>
            ))}
            {!state?.ai_logs.length && <li className="text-sm text-slate-400">Waiting for the first reading.</li>}
          </ul>
        </Panel>

        <Panel title="Recent alerts" className="min-w-0">
          <ul className="space-y-2 text-sm">
            {state?.alerts.map((alert) => (
              <li key={alert.id} className="flex justify-between gap-2 border-b border-slate-800 pb-2">
                <Severity value={alert.severity} />
                <time className="text-slate-400 tabular-nums">{time(alert.timestamp)}</time>
              </li>
            ))}
            {!state?.alerts.length && <li className="text-slate-400">No alerts yet.</li>}
          </ul>
        </Panel>
      </div>
    </main>
  );
}
