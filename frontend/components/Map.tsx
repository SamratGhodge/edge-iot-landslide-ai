"use client";

import { Circle, CircleMarker, MapContainer, Popup, TileLayer } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { STATUS_STYLE, type Status } from "@/lib/status";

const NODE_POSITION: [number, number] = [18.5204, 73.8567];

export default function Map({ status }: { status: Status }) {
  const { color } = STATUS_STYLE[status];

  return (
    <MapContainer center={NODE_POSITION} zoom={13} scrollWheelZoom={false} className="h-full w-full rounded-lg" style={{ background: "#1e293b" }}>
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
      />
      {status === "Danger" && (
        <Circle center={NODE_POSITION} radius={500} pathOptions={{ color, fillColor: color, fillOpacity: 0.3 }} />
      )}
      <CircleMarker center={NODE_POSITION} radius={9} pathOptions={{ color: "#ffffff", weight: 2, fillColor: color, fillOpacity: 1 }}>
        <Popup>
          Node Alpha 01
          <br />
          Status: {status}
        </Popup>
      </CircleMarker>
    </MapContainer>
  );
}
