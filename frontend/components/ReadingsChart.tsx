"use client";

import { useState } from "react";
import { CategoryScale, Chart as ChartJS, Legend, LinearScale, LineElement, PointElement, Tooltip } from "chart.js";
import { Line } from "react-chartjs-2";
import type { Reading } from "@/lib/types";

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Legend);

/** Sideways shaking: the stronger of the two horizontal axes */
export const vibration = (reading: Reading) =>
  Math.max(Math.abs(reading.imu_vibration_x), Math.abs(reading.imu_vibration_y));

// The limits match ai_core/agents.py
export const METRICS = {
  movement: { label: "Ground movement", unit: "mm", limit: 0.5, value: (r: Reading) => r.radar_displacement },
  moisture: { label: "Soil moisture", unit: "%", limit: 60, value: (r: Reading) => r.soil_moisture },
  vibration: { label: "Vibration", unit: "m/s²", limit: 0.5, value: vibration },
};
type Metric = keyof typeof METRICS;

const RANGES = { "Last minute": 30, "Last 5 minutes": 150 };
type Range = keyof typeof RANGES;

function Choice<T extends string>({ name, options, value, onChange }: {
  name: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div role="group" aria-label={name} className="flex flex-wrap rounded-lg border border-slate-700 bg-slate-800 p-1">
      {options.map(({ id, label }) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          aria-pressed={value === id}
          className={`rounded-md px-3 py-1.5 text-xs font-semibold ${value === id ? "bg-blue-600 text-white" : "text-slate-300 hover:text-white"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** `readings` is newest first, as the API sends it. */
export default function ReadingsChart({ readings }: { readings: Reading[] }) {
  const [metric, setMetric] = useState<Metric>("movement");
  const [range, setRange] = useState<Range>("Last minute");

  const { label, unit, limit, value } = METRICS[metric];
  const shown = readings.slice(0, RANGES[range]).reverse();

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Choice
          name="Measurement"
          value={metric}
          onChange={setMetric}
          options={(Object.keys(METRICS) as Metric[]).map((id) => ({ id, label: METRICS[id].label }))}
        />
        <Choice
          name="Time range"
          value={range}
          onChange={setRange}
          options={(Object.keys(RANGES) as Range[]).map((id) => ({ id, label: id }))}
        />
      </div>
      <div className="h-64">
        <Line
          aria-label={`${label} over time`}
          data={{
            labels: shown.map((r) => new Date(r.timestamp).toLocaleTimeString()),
            datasets: [
              { label: `${label} (${unit})`, data: shown.map(value), borderColor: "#338ced", backgroundColor: "#338ced", borderWidth: 2, pointRadius: 0, pointHoverRadius: 5 },
              { label: `Limit (${limit} ${unit})`, data: shown.map(() => limit), borderColor: "#94a3b8", backgroundColor: "#94a3b8", borderWidth: 1.5, borderDash: [5, 5], pointRadius: 0, pointHoverRadius: 0 },
            ],
          }}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            animation: false,
            interaction: { mode: "index", intersect: false },
            plugins: { legend: { align: "start", labels: { color: "#cbd5e1", boxWidth: 20, boxHeight: 1 } } },
            scales: {
              x: { grid: { display: false }, ticks: { color: "#94a3b8", maxTicksLimit: 6, autoSkipPadding: 24, maxRotation: 0 } },
              y: { beginAtZero: true, grid: { color: "#1e293b" }, ticks: { color: "#94a3b8" } },
            },
          }}
        />
      </div>
    </>
  );
}
