import { MapContainer, TileLayer, Marker, Popup, GeoJSON, CircleMarker, Tooltip, Pane } from "react-leaflet";
import { useEffect, useState } from "react";
import L from "leaflet";
import { kurdishCities } from "../data/kurdishCities";
import kurdistanRegions from "../data/kurdistanRegions.json";

// The four parts of Kurdistan, each with its own color
const REGION_STYLES = {
  bakur: { color: "#c62828", label: [38.75, 40.5] },
  basur: { color: "#2e7d32", label: [36.5, 43.75] },
  rojhilat: { color: "#e0a100", label: [33.85, 47.95] },
  rojava: { color: "#6a3fb5", label: [36.72, 39.6] },
};

const regionById = Object.fromEntries(
  kurdistanRegions.regions.features.map((f) => [f.properties.id, f.properties])
);

// Map a city's region name (e.g. "Başûr") to its region color
const regionColorByName = Object.fromEntries(
  kurdistanRegions.regions.features.map((f) => [f.properties.name, REGION_STYLES[f.properties.id].color])
);

const regionLabelIcon = (props, color) =>
  new L.DivIcon({
    className: "region-label",
    html: `<div style="--region-color:${color}"><span class="region-name">${props.name}</span><span class="region-sub">${props.english}</span></div>`,
    iconSize: [140, 40],
    iconAnchor: [70, 20],
  });

const outlineBounds = L.geoJSON(kurdistanRegions.outline).getBounds();

// Fix Leaflet default icon URLs
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl:
    "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
});

// Star DivIcon for Diyarbakır / Amed
const starIcon = new L.DivIcon({
  html: `<div style="font-size:48px; color:gold; text-shadow:0 0 5px black;">★</div>`,
  className: "",
  iconSize: [48, 48],
  iconAnchor: [24, 24],
});

export default function MapView() {
  const [weatherData, setWeatherData] = useState({});
  const [unit, setUnit] = useState("metric"); // °C or °F
  const [loading, setLoading] = useState(true);

  // Fetch weather for all cities
  useEffect(() => {
    // Weather comes from our own server function (api/weather.js),
    // which holds the OpenWeather key so it never reaches the browser.
    const fetchWeather = async () => {
      try {
        const res = await fetch(`/api/weather?units=${unit}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setWeatherData(await res.json());
      } catch (err) {
        console.error("Weather fetch error:", err);
      }
      setLoading(false);
    };

    fetchWeather();
  }, [unit]);

  const regionStyle = (feature) => ({
    color: REGION_STYLES[feature.properties.id].color,
    weight: 0,
    fillColor: REGION_STYLES[feature.properties.id].color,
    fillOpacity: 0.2,
  });

  const provinceStyle = (feature) => ({
    color: REGION_STYLES[feature.properties.region].color,
    weight: 1,
    opacity: 0.7,
    dashArray: "4 4",
    fillColor: REGION_STYLES[feature.properties.region].color,
    fillOpacity: 0,
  });

  const onEachProvince = (feature, layer) => {
    const region = regionById[feature.properties.region];
    layer.bindTooltip(
      `<strong>${feature.properties.name}</strong><br/>${region.name} · ${region.english}<br/><span style="color:#666">${feature.properties.country}</span>`,
      { sticky: true, direction: "top", offset: [0, -8] }
    );
    layer.on({
      mouseover: (e) => e.target.setStyle({ fillOpacity: 0.25, weight: 2, dashArray: null, opacity: 1 }),
      mouseout: (e) => e.target.setStyle(provinceStyle(feature)),
    });
  };

  // Map temperature to a 20-step HSL gradient (blue → red)
  const getTempColor = (temp) => {
    if (temp == null) return "gray";
    const tC = unit === "metric" ? temp : (temp - 32) * 5 / 9;
    const min = -10;
    const max = 40;
    let ratio = (tC - min) / (max - min);
    ratio = Math.min(Math.max(ratio, 0), 1);
    const hue = 240 - 240 * ratio; // blue → red
    return `hsl(${hue}, 85%, 50%)`;
  };

  const getMarkerRadius = (city) => {
    const majorCities = ["Erbil", "Hewler", "Kermanshah", "Batman", "Van", "Diyarbakır"];
    if (majorCities.includes(city.name)) return 12;
    if (city.population > 500000) return 10;
    return 6;
  };

  return (
    <div style={{ height: "100vh", width: "100%", position: "relative" }}>
      {/* Header with Kurdish flag */}
      <div
        style={{
          position: "absolute",
          top: 10,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 1000,
          display: "flex",
          alignItems: "center",
          background: "rgba(255,255,255,0.9)",
          padding: "5px 15px",
          borderRadius: 10,
          boxShadow: "0 2px 5px rgba(0,0,0,0.3)",
        }}
      >
        <img
          src="/kurdish-flag.png" // put the flag in public folder
          alt="Kurdish flag"
          style={{ width: 40, marginRight: 10 }}
        />
        <h2 style={{ margin: 0, fontFamily: "Arial, sans-serif", color: "#333" }}>
          Kurdistan Weather Map
        </h2>
        <img
          src="/kurdish-flag.png" // put the flag in public folder
          alt="Kurdish flag"
          style={{ width: 40, marginLeft: 10 }}
        />
      </div>

      {/* Unit toggle */}
      <div style={{ position: "absolute", top: 10, right: 10, zIndex: 1000 }}>
        <button
          onClick={() => setUnit(unit === "metric" ? "imperial" : "metric")}
          style={{
            padding: "5px 10px",
            borderRadius: 5,
            border: "1px solid #ccc",
            background: "#fff",
            cursor: "pointer",
          }}
        >
          Show in {unit === "metric" ? "°F" : "°C"}
        </button>
      </div>

      {/* Legend */}
      <div className="map-legend">
        <div className="legend-title">Parts of Kurdistan</div>
        {kurdistanRegions.regions.features.map((f) => (
          <div key={f.properties.id} className="legend-row">
            <span className="legend-swatch" style={{ background: REGION_STYLES[f.properties.id].color }} />
            <span>
              <strong>{f.properties.name}</strong> · {f.properties.country}
            </span>
          </div>
        ))}
        <div className="legend-title" style={{ marginTop: 8 }}>Temperature</div>
        <div className="legend-temp" />
        <div className="legend-temp-labels">
          <span>{unit === "metric" ? "-10°C" : "14°F"}</span>
          <span>{unit === "metric" ? "40°C" : "104°F"}</span>
        </div>
      </div>

      <MapContainer bounds={outlineBounds} boundsOptions={{ padding: [20, 20] }} zoomSnap={0.5} style={{ height: "100%", width: "100%" }}>
        {/* Street map base */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {/* Fade everything outside Kurdistan */}
        <GeoJSON
          data={kurdistanRegions.mask}
          style={{ stroke: false, fillColor: "#f4f1ea", fillOpacity: 0.55 }}
          interactive={false}
        />

        {/* The four parts of Kurdistan */}
        <GeoJSON data={kurdistanRegions.regions} style={regionStyle} interactive={false} />

        {/* Provinces inside Kurdistan (hover for names) */}
        <GeoJSON data={kurdistanRegions.provinces} style={provinceStyle} onEachFeature={onEachProvince} />

        {/* Kurdistan outer border: white halo + bold red line */}
        <GeoJSON
          data={kurdistanRegions.outline}
          style={{ color: "#fff", weight: 7, opacity: 0.9, fill: false }}
          interactive={false}
        />
        <GeoJSON
          data={kurdistanRegions.outline}
          style={{ color: "#b71c1c", weight: 3, fill: false }}
          interactive={false}
        />

        {/* Region name labels sit above the colored regions, below city markers */}
        <Pane name="labels" style={{ zIndex: 450, pointerEvents: "none" }}>
          {kurdistanRegions.regions.features.map((f) => (
            <Marker
              key={f.properties.id}
              position={REGION_STYLES[f.properties.id].label}
              icon={regionLabelIcon(f.properties, REGION_STYLES[f.properties.id].color)}
              interactive={false}
              pane="labels"
            />
          ))}
        </Pane>

        {/* Weather markers */}
        {kurdishCities.map((city) => {
          const weather = weatherData[city.id];
          const temp = weather?.main?.temp ?? null;

          // Star for Diyarbakır
          if (city.name.toLowerCase().includes("diyarbakır")) {
            return (
              <Marker key={`${city.id}-${temp}`} position={[city.lat, city.lon]} icon={starIcon}>
                <Popup>
                  <strong>{city.name} (Capital)</strong>
                  <br />
                  Temp: {temp ?? "N/A"}°{unit === "metric" ? "C" : "F"}
                  <br />
                  Condition: {weather?.weather?.[0]?.description ?? "N/A"}
                </Popup>
                <Tooltip direction="top" offset={[0, -10]} opacity={0.9}>
                  {city.name}
                </Tooltip>
              </Marker>
            );
          }

          return (
            <CircleMarker
              key={`${city.id}-${temp}`} // re-render when temp changes
              center={[city.lat, city.lon]}
              radius={getMarkerRadius(city)}
              fillColor={getTempColor(temp)}
              color="black"
              weight={1}
              fillOpacity={0.9}
            >
              <Popup>
                <strong>{city.name}</strong>
                <br />
                Region:{" "}
                <span style={{ color: regionColorByName[city.region], fontWeight: 600 }}>{city.region}</span>
                <br />
                Country: {city.country}
                <br />
                Temp: {temp ?? "N/A"}°{unit === "metric" ? "C" : "F"}
                <br />
                Condition: {weather?.weather?.[0]?.description ?? "N/A"}
              </Popup>
              <Tooltip direction="top" offset={[0, -10]} opacity={0.9}>
                {city.name}
              </Tooltip>
            </CircleMarker>
          );
        })}
      </MapContainer>
    </div>
  );
}
