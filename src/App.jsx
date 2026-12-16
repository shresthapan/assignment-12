import { useState, useEffect } from "react";
import "./App.css";

const codes = { 0: "☀️ Clear", 1: "🌤️ Mainly Clear", 2: "⛅ Partly Cloudy", 3: "☁️ Overcast", 45: "🌫️ Foggy", 48: "🌫️ Fog", 51: "🌦️ Light Drizzle", 61: "🌧️ Light Rain", 63: "🌧️ Rain", 65: "🌧️ Heavy Rain", 71: "🌨️ Light Snow", 73: "🌨️ Snow", 75: "❄️ Heavy Snow", 80: "🌧️ Showers", 95: "⛈️ Thunderstorm" };

export default function App() {
  const [city, setCity] = useState("Kolkata");
  const [search, setSearch] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [unit, setUnit] = useState("C");
  const [recent, setRecent] = useState(() => JSON.parse(localStorage.getItem("cities") || "[]"));

  const fetchWeather = async (name) => {
    setLoading(true); setError("");
    try {
      const g = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en&format=json`);
      const gj = await g.json();
      if (!gj.results?.length) throw new Error("City not found!");
      const place = gj.results[0];
      const w = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`);
      const wj = await w.json();
      setData({ name: `${place.name}, ${place.country}`, ...wj });
      setCity(place.name);
      setRecent(prev => {
        const n = [place.name, ...prev.filter(c => c !== place.name)].slice(0, 5);
        localStorage.setItem("cities", JSON.stringify(n)); return n;
      });
    } catch (e) { setError(e.message || "Kichu vul hoyeche!"); }
    setLoading(false);
  };

  useEffect(() => { fetchWeather("Kolkata"); }, []);
  const toTemp = (c) => unit === "C" ? `${Math.round(c)}°C` : `${Math.round(c * 9 / 5 + 32)}°F`;

  const handleSearch = (e) => {
    e.preventDefault();
    if (search.trim()) { fetchWeather(search.trim()); setSearch(""); }
  };

  return (
    <div className="wrap">
      <h1>🌦️ Weather App</h1>
      <div className="unit">
        <button onClick={() => setUnit("C")} className={unit === "C" ? "on" : ""}>°C</button>
        <button onClick={() => setUnit("F")} className={unit === "F" ? "on" : ""}>°F</button>
      </div>

      <form onSubmit={handleSearch} className="search">
        <input value={search} onChange={e => setSearch(e.target.value)} placeholder="🔍 Search city... e.g. Delhi, London" />
        <button type="submit">Search</button>
      </form>

      {recent.length > 0 && <div className="recent">Recent: {recent.map(c => <button key={c} onClick={() => fetchWeather(c)}>{c}</button>)}</div>}

      {loading && <p>⏳ Loading weather...</p>}
      {error && <p style={{ color: "red" }}>{error}</p>}

      {data && !loading && (
        <>
          <div className="current">
            <h2>{data.name}</h2>
            <div className="big">{codes[data.current.weather_code] || "🌤️"}</div>
            <h1>{toTemp(data.current.temperature_2m)}</h1>
            <p>Feels like {toTemp(data.current.apparent_temperature)}</p>
            <div className="stats">
              <span>💧 Humidity: {data.current.relative_humidity_2m}%</span>
              <span>💨 Wind: {data.current.wind_speed_10m} km/h</span>
            </div>
          </div>

          <h3>📅 5-Day Forecast</h3>
          <div className="forecast">
            {data.daily.time.slice(0, 5).map((d, i) => (
              <div key={d} className="day">
                <b>{new Date(d).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" })}</b>
                <span>{codes[data.daily.weather_code[i]] || "🌤️"}</span>
                <span>🔺 {toTemp(data.daily.temperature_2m_max[i])}</span>
                <span>🔻 {toTemp(data.daily.temperature_2m_min[i])}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}