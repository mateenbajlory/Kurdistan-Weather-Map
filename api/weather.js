// Vercel serverless function: GET /api/weather?units=metric|imperial
// Calls OpenWeather on the server so the API key never reaches the browser.
import { kurdishCities } from "../src/data/kurdishCities.js";

export default async function handler(req, res) {
  const key = process.env.OPENWEATHER_KEY;
  if (!key) {
    return res.status(500).json({ error: "OPENWEATHER_KEY is not set on the server" });
  }

  // Only allow the two unit systems the app uses
  const units = req.query.units === "imperial" ? "imperial" : "metric";

  const data = {};
  await Promise.all(
    kurdishCities.map(async (city) => {
      try {
        const r = await fetch(
          `https://api.openweathermap.org/data/2.5/weather?lat=${city.lat}&lon=${city.lon}&units=${units}&appid=${key}`
        );
        if (r.ok) data[city.id] = await r.json();
        else console.error(`OpenWeather ${r.status} for ${city.name}`);
      } catch (err) {
        console.error(`Weather fetch error for ${city.name}:`, err);
      }
    })
  );

  // Let Vercel's CDN cache the result for 10 minutes, so visitors share one
  // set of OpenWeather calls instead of each using up your quota.
  res.setHeader("Cache-Control", "s-maxage=600, stale-while-revalidate=300");
  return res.status(200).json(data);
}
