import { MapContainer, TileLayer, Marker, GeoJSON, CircleMarker, Tooltip, ZoomControl, useMapEvents } from "react-leaflet";
import { useEffect, useState } from "react";
import L from "leaflet";
import { kurdishCities } from "../data/kurdishCities";
import kurdistanRegions from "../data/kurdistanRegions.json";
import CityWeatherBar from "./CityWeatherBar";

const isCapital = (city) => city.name.toLowerCase().includes("diyarbakır");

// Clicking empty map space closes the city details bar
function MapClickHandler({ onClick }) {
  useMapEvents({ click: onClick });
  return null;
}

// The four parts of Kurdistan, each with its own color
const REGION_STYLES = {
  bakur: { color: "#c62828" },
  basur: { color: "#2e7d32" },
  rojhilat: { color: "#e0a100" },
  rojava: { color: "#6a3fb5" },
};

const regionById = Object.fromEntries(
  kurdistanRegions.regions.features.map((f) => [f.properties.id, f.properties])
);

// Map a city's region name (e.g. "Başûr") to its region color
const regionColorByName = Object.fromEntries(
  kurdistanRegions.regions.features.map((f) => [f.properties.name, REGION_STYLES[f.properties.id].color])
);

const outlineBounds = L.geoJSON(kurdistanRegions.outline).getBounds();

// Bounding box of each region, used to zoom to it from the key
const regionBounds = Object.fromEntries(
  kurdistanRegions.regions.features.map((f) => [f.properties.id, L.geoJSON(f).getBounds()])
);

// Users can't pan far away from Kurdistan
const panLimit = outlineBounds.pad(0.6);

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
  const [map, setMap] = useState(null);
  const [activeRegion, setActiveRegion] = useState(null); // region id, or null for all
  const [selectedCityId, setSelectedCityId] = useState(null);
  const selectedCity = kurdishCities.find((c) => c.id === selectedCityId);

  // Escape closes the city details bar
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && setSelectedCityId(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Don't allow zooming out further than "all of Kurdistan fits on screen".
  // Recalculated when the window is resized.
  useEffect(() => {
    if (!map) return;
    const updateMinZoom = () => map.setMinZoom(map.getBoundsZoom(outlineBounds.pad(0.1)));
    updateMinZoom();
    map.on("resize", updateMinZoom);
    return () => map.off("resize", updateMinZoom);
  }, [map]);

  const zoomToRegion = (id) => {
    setActiveRegion(id);
    map?.flyToBounds(id ? regionBounds[id] : outlineBounds, { padding: [40, 40], duration: 1 });
  };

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
    // When a region is selected it stands out and the others fade
    fillOpacity: activeRegion == null ? 0.2 : feature.properties.id === activeRegion ? 0.35 : 0.08,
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
        <h2 className="map-title">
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

      {/* Region key: click a name to zoom to that part of Kurdistan */}
      <div className="region-key">
        <div className="legend-title">Parts of Kurdistan</div>
        {kurdistanRegions.regions.features.map((f) => {
          const { id, name, english, country } = f.properties;
          return (
            <button
              key={id}
              className={`region-key-item${activeRegion === id ? " active" : ""}`}
              style={{ "--region-color": REGION_STYLES[id].color }}
              onClick={() => zoomToRegion(id)}
            >
              <span className="legend-swatch" />
              <span className="region-key-text">
                <strong>{name}</strong>
                <small>
                  {english} · {country}
                </small>
              </span>
            </button>
          );
        })}
        <button
          className={`region-key-item region-key-all${activeRegion == null ? " active" : ""}`}
          onClick={() => zoomToRegion(null)}
        >
          Show all of Kurdistan
        </button>
      </div>

      {/* Temperature scale */}
      <div className="map-legend">
        <div className="legend-title">Temperature</div>
        <div className="legend-temp" />
        <div className="legend-temp-labels">
          <span>{unit === "metric" ? "-10°C" : "14°F"}</span>
          <span>{unit === "metric" ? "40°C" : "104°F"}</span>
        </div>
      </div>

      <MapContainer
        ref={setMap}
        bounds={outlineBounds}
        boundsOptions={{ padding: [20, 20] }}
        zoomSnap={0.5}
        maxBounds={panLimit}
        maxBoundsViscosity={1.0}
        zoomControl={false}
        style={{ height: "100%", width: "100%" }}
      >
        <ZoomControl position="bottomright" />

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

        <MapClickHandler onClick={() => setSelectedCityId(null)} />

        {/* Weather markers: click one to show its details in the bottom bar */}
        {kurdishCities.map((city) => {
          const temp = weatherData[city.id]?.main?.temp ?? null;
          const selected = city.id === selectedCityId;
          const select = { click: () => setSelectedCityId(city.id) };

          // Star for Diyarbakır
          if (isCapital(city)) {
            return (
              <Marker key={city.id} position={[city.lat, city.lon]} icon={starIcon} eventHandlers={select}>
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
              radius={getMarkerRadius(city) + (selected ? 2 : 0)}
              fillColor={getTempColor(temp)}
              color={selected ? "#111" : "black"}
              weight={selected ? 3 : 1}
              fillOpacity={0.9}
              bubblingMouseEvents={false}
              eventHandlers={select}
            >
              <Tooltip direction="top" offset={[0, -10]} opacity={0.9}>
                {city.name}
              </Tooltip>
            </CircleMarker>
          );
        })}
      </MapContainer>

      {selectedCity && (
        <CityWeatherBar
          city={selectedCity}
          weather={weatherData[selectedCity.id]}
          unit={unit}
          regionColor={regionColorByName[selectedCity.region]}
          isCapital={isCapital(selectedCity)}
          onClose={() => setSelectedCityId(null)}
        />
      )}
    </div>
  );
}
