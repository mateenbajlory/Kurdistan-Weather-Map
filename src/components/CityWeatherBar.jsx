// Bottom bar that shows the full weather details for the selected city.

const COMPASS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
const compass = (deg) => COMPASS[Math.round(deg / 45) % 8];

// OpenWeather gives Unix times in UTC plus the city's offset in seconds,
// so shift and format as UTC to get the city's local time.
const localTime = (unixSeconds, offsetSeconds) =>
  new Date((unixSeconds + offsetSeconds) * 1000).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });

const round = (n) => (n == null ? "–" : Math.round(n));

export default function CityWeatherBar({ city, weather, unit, regionColor, isCapital, onClose }) {
  const t = unit === "metric" ? "°C" : "°F";
  const windUnit = unit === "metric" ? "m/s" : "mph";
  const condition = weather?.weather?.[0];

  return (
    <div className="city-bar" role="region" aria-label={`Weather in ${city.name}`}>
      <button className="city-bar-close" onClick={onClose} aria-label="Close">
        ×
      </button>

      {/* City + current conditions */}
      <div className="city-bar-main">
        {condition && (
          <img
            className="city-bar-icon"
            src={`https://openweathermap.org/img/wn/${condition.icon}@2x.png`}
            alt=""
          />
        )}
        <div>
          <div className="city-bar-name">
            {city.name}
            {isCapital && <span className="city-bar-badge">Capital</span>}
          </div>
          <div className="city-bar-place">
            <span style={{ color: regionColor, fontWeight: 700 }}>{city.region}</span> · {city.country}
          </div>
        </div>
        {weather && (
          <div className="city-bar-temp">
            <span className="city-bar-temp-value">
              {round(weather.main.temp)}
              {t}
            </span>
            <span className="city-bar-condition">{condition?.description}</span>
            <span className="city-bar-feels">
              Feels like {round(weather.main.feels_like)}
              {t}
            </span>
          </div>
        )}
      </div>

      {/* Detailed stats */}
      {weather ? (
        <div className="city-bar-stats">
          <Stat label="High / Low" value={`${round(weather.main.temp_max)}° / ${round(weather.main.temp_min)}°`} />
          <Stat label="Humidity" value={`${weather.main.humidity}%`} />
          <Stat
            label="Wind"
            value={`${round(weather.wind?.speed)} ${windUnit} ${weather.wind?.deg != null ? compass(weather.wind.deg) : ""}`}
          />
          <Stat label="Clouds" value={`${weather.clouds?.all ?? "–"}%`} />
          <Stat label="Pressure" value={`${weather.main.pressure} hPa`} />
          <Stat
            label="Visibility"
            value={weather.visibility != null ? `${(weather.visibility / 1000).toFixed(1)} km` : "–"}
          />
          <Stat label="Sunrise" value={localTime(weather.sys.sunrise, weather.timezone)} />
          <Stat label="Sunset" value={localTime(weather.sys.sunset, weather.timezone)} />
        </div>
      ) : (
        <div className="city-bar-empty">Weather data isn’t available for this city right now.</div>
      )}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="city-bar-stat">
      <span className="city-bar-stat-label">{label}</span>
      <span className="city-bar-stat-value">{value}</span>
    </div>
  );
}
