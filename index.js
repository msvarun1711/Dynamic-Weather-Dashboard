
// 1) Configuration
const API_KEY = "bd5e378503939ddaee76f12ad7a97608";   // Put your key here
const BASE = "https://api.openweathermap.org/data/2.5";
const UNITS = "metric";                                      // Keep Celsius simple
const iconURL = (id) => `https://openweathermap.org/img/wn/${id}@2x.png`;

// 2) Grab needed elements once
const form = document.getElementById("search-form");
const input = document.getElementById("city-input");
const locBtn = document.getElementById("loc-btn");
const msg = document.getElementById("message");

const placeEl = document.getElementById("place");
const dateEl = document.getElementById("date");
const iconEl = document.getElementById("current-icon");
const tempEl = document.getElementById("temp");
const descEl = document.getElementById("desc");
const feelsEl = document.getElementById("feels");
const humidityEl = document.getElementById("humidity");
const windEl = document.getElementById("wind");
const pressureEl = document.getElementById("pressure");
const sunriseEl = document.getElementById("sunrise");
const sunsetEl = document.getElementById("sunset");

const todayStrip = document.getElementById("today-strip");
const forecastGrid = document.getElementById("forecast-grid");

// 3) Small helpers
function show(text, type = "") {
  msg.className = "message";
  if (type) msg.classList.add(type);
  msg.textContent = text || "";
}
const t = (n) => `${Math.round(n)}°`; // temperature format
const localTime = (unix, tzSec) => new Date((unix + tzSec) * 1000);
const hhmm = (d) => d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const dayName = (d) => d.toLocaleDateString([], { weekday: "long" });
const kmh = (ms) => Math.round(ms * 3.6); // convert m/s to km/h for readability

async function getJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

// 4) Renderers for UI
function renderCurrent(current) {
  const { name, sys, weather, main, wind, timezone } = current;
  const iconId = weather?.[0]?.icon || "01d";
  const now = new Date();

  placeEl.textContent = `${name || "—"}${sys?.country ? ", " + sys.country : ""}`;
  dateEl.textContent = now.toLocaleString();
  iconEl.src = iconURL(iconId);
  iconEl.alt = weather?.[0]?.description || "Weather icon";

  tempEl.textContent = t(main.temp);
  descEl.textContent = weather?.[0]?.description || "";

  feelsEl.textContent = t(main.feels_like);
  humidityEl.textContent = `${main.humidity}%`;
  windEl.textContent = `${kmh(wind.speed)} km/h`;
  pressureEl.textContent = `${main.pressure} hPa`;
  sunriseEl.textContent = hhmm(localTime(sys.sunrise, timezone));
  sunsetEl.textContent = hhmm(localTime(sys.sunset, timezone));
}

function renderTodayHourly(list, tz) {
  // Show next ~8 entries (~24 hours)
  todayStrip.innerHTML = "";
  list.slice(0, 8).forEach(item => {
    const d = localTime(item.dt, tz);
    const iconId = item.weather?.[0]?.icon || "01d";

    const el = document.createElement("div");
    el.className = "hour";
    el.innerHTML = `
      <div class="h-time">${d.toLocaleTimeString([], { hour: "2-digit" })}</div>
      <img src="${iconURL(iconId)}" alt="${item.weather?.[0]?.description || "icon"}" />
      <div class="h-temp">${t(item.main.temp)}</div>
      <div class="muted">${item.weather?.[0]?.main || ""}</div>
    `;
    todayStrip.appendChild(el);
  });
}

function renderForecast(list, tz) {
  // Pick entries around 12:00:00 for simpler "daily" cards
  let midday = (list || []).filter(i => (i.dt_txt || "").includes("12:00:00"));
  if (midday.length < 5) {
    // Fallback: pick roughly midday by stepping every 8 entries (3h * 8 = 24h), offset ~4
    midday = (list || []).filter((_, idx) => idx % 8 === 4);
  }
  midday = midday.slice(0, 5);

  forecastGrid.innerHTML = "";
  midday.forEach(item => {
    const d = localTime(item.dt, tz);
    const iconId = item.weather?.[0]?.icon || "01d";
    const min = Math.round(item.main.temp_min);
    const max = Math.round(item.main.temp_max);

    const card = document.createElement("div");
    card.className = "day";
    card.innerHTML = `
      <p class="d-name">${dayName(d)}</p>
      <img src="${iconURL(iconId)}" alt="${item.weather?.[0]?.description || "icon"}" width="60" height="60" />
      <p class="d-range">Min ${min}° / Max ${max}°</p>
      <p class="muted">${item.weather?.[0]?.description || ""}</p>
    `;
    forecastGrid.appendChild(card);
  });
}

// 5) API calls
async function loadByCoords(lat, lon) {
  try {
    show("Loading weather…");
    const curURL = `${BASE}/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=${UNITS}`;
    const fcURL = `${BASE}/forecast?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=${UNITS}`;
    const [current, forecast] = await Promise.all([getJSON(curURL), getJSON(fcURL)]);

    renderCurrent(current);
    renderTodayHourly(forecast.list || [], forecast.city?.timezone ?? 0);
    renderForecast(forecast.list || [], forecast.city?.timezone ?? 0);
    show("");
  } catch (err) {
    show("Could not load weather for your location.", "error");
  }
}

async function loadByCity(city) {
  if (!city) return;
  try {
    show(`Loading ${city}…`);
    const curURL = `${BASE}/weather?q=${encodeURIComponent(city)}&appid=${API_KEY}&units=${UNITS}`;
    const current = await getJSON(curURL);

    const { coord, timezone } = current;
    const fcURL = `${BASE}/forecast?lat=${coord.lat}&lon=${coord.lon}&appid=${API_KEY}&units=${UNITS}`;
    const forecast = await getJSON(fcURL);

    renderCurrent(current);
    renderTodayHourly(forecast.list || [], forecast.city?.timezone ?? timezone ?? 0);
    renderForecast(forecast.list || [], forecast.city?.timezone ?? timezone ?? 0);
    show("");
  } catch (err) {
    show("City not found or request failed.", "error");
  }
}

// 6) Events (search + geolocation)
form.addEventListener("submit", (e) => {
  e.preventDefault();
  loadByCity(input.value.trim());
});

locBtn.addEventListener("click", () => {
  if (!("geolocation" in navigator)) {
    show("Geolocation not supported.", "warn");
    return;
  }
  navigator.geolocation.getCurrentPosition(
    (pos) => loadByCoords(pos.coords.latitude, pos.coords.longitude),
    () => show("Location permission denied.", "warn"),
    { enableHighAccuracy: true, timeout: 10000 }
  );
});

// 7) Initial load: try geolocation once, otherwise leave empty
// Tip: Click "Use current location" or search a city to start
