import React, { useState, useRef } from "react";
import { Icon, formatDate } from "./UI.jsx";
const weatherName = (c) => c === 0 ? "Clear" : c <= 3 ? "Cloudy" : c <= 48 ? "Fog" : c <= 57 ? "Drizzle" : c <= 67 ? "Rain" : c <= 77 ? "Snow" : c <= 82 ? "Showers" : c <= 86 ? "Snow showers" : "Thunderstorm";
const symbol = (c) => c === 0 ? "sun" : c <= 3 ? "cloud" : c <= 48 ? "fog" : c <= 67 ? "rain" : c <= 77 ? "snow" : c <= 82 ? "rain" : c <= 86 ? "snow" : "storm";
export function Weather({ destination }) {
  const [city, setCity] = useState(destination || "Prague"),
    [data, setData] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false);
  const busy = useRef(false);
  async function forecast(coords) {
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setError("");
    setData(null);
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 12000);
    try {
      let location = coords;
      if (!location) {
        const response = await fetch(
          "https://geocoding-api.open-meteo.com/v1/search?name=" +
            encodeURIComponent(city.trim()) +
            "&count=1&language=en&format=json",
          { signal: controller.signal },
        );
        if (!response.ok) throw Error("Location service unavailable.");
        location = (await response.json()).results?.[0];
        if (!location) throw Error("City not found.");
      }
      const { latitude, longitude } = location;
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=auto&forecast_days=5`;
      const r = await fetch(url, { signal: controller.signal });
      if (!r.ok) throw Error("Forecast service unavailable.");
      const j = await r.json();
      if (!j.daily?.time) throw Error("Invalid weather response.");
      setData({ name: location.name || "Current location", daily: j.daily });
    } catch (e) {
      setError(
        e.name === "AbortError" ? "Request timed out. Try again." : e.message,
      );
    } finally {
      clearTimeout(timer);
      busy.current = false;
      setLoading(false);
    }
  }
  function locate() {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported.");
      return;
    }
    if (busy.current) return;
    busy.current = true;
    setLoading(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        busy.current = false;
        forecast({
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
          name: "Current location",
        });
      },
      () => {
        busy.current = false;
        setLoading(false);
        setError("Location permission denied or unavailable.");
      },
      { timeout: 10000 },
    );
  }
  return (
    <section className="card">
      <h2>Weather forecast</h2>
      <p className="muted">
        5-day outlook from Open-Meteo. Long-range trip dates may not be
        available.
      </p>
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          forecast();
        }}
      >
        <input
          aria-label="City"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          required
          disabled={loading}
        />
        <button className="btn primary" disabled={loading}>
          {loading ? "Loading…" : "Get forecast"}
        </button>
        <button
          className="btn secondary"
          type="button"
          onClick={locate}
          disabled={loading}
        >
          Use my location
        </button>
      </form>
      {loading && (
        <p role="status" className="loader">
          Loading weather data…
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {data && (
        <>
          <h3>{data.name}</h3>
          <div className="weather-grid">
            {data.daily.time.map((d, i) => (
              <WeatherDay key={d} date={d} daily={data.daily} index={i} />
            ))}
          </div>
          <p className="small muted">
            Data:{" "}
            <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
              Open-Meteo
            </a>
          </p>
        </>
      )}
    </section>
  );
}
function WeatherDay({ date, daily, index: i }) {
  return (
    <article className="weather-day">
      <time dateTime={date}>{formatDate(date)}</time>
      <span className="weather-icon" aria-hidden="true">
        <Icon name={symbol(daily.weather_code[i])} />
      </span>
      <strong>
        {daily.temperature_2m_max[i]}° / {daily.temperature_2m_min[i]}°C
      </strong>
      <small className="muted">Max / Min</small>
      <span>{weatherName(daily.weather_code[i])}</span>
      <small>
        Precip.: {daily.precipitation_probability_max[i]}% · Wind:{" "}
        {daily.wind_speed_10m_max[i]} km/h
      </small>
    </article>
  );
}
