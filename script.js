// =========================================
// CONFIGURAÇÃO DO SUPABASE (para salves globais)
// Cole aqui a URL e a chave pública (anon) do seu projeto Supabase:
// =========================================
const SUPABASE_URL = "https://bjollfdfuivjmsmjopoi.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJqb2xsZmRmdWl2am1zbWpvcG9pIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzNDAwMTIsImV4cCI6MjExMTkxNjAxMn0.4hoWXVvnxk2SWoR5aJ40x5dAuveMupWS-pJyxpuEgoM";

let globeInstance = null;

// Relógio discreto de Olinda - PE
function updateClock() {
  const clockEl = document.getElementById("olinda-clock");
  if (!clockEl) return;

  const time = new Date().toLocaleTimeString("pt-BR", {
    timeZone: "America/Recife",
    hour: "2-digit",
    minute: "2-digit",
  });

  clockEl.textContent = `Olinda · ${time}`;
}

updateClock();
setInterval(updateClock, 30000);

// Alternar modo claro / escuro
const toggleBtn = document.getElementById("theme-toggle");
const themeIcon = document.getElementById("theme-icon");

function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("lucas-theme", theme);
  if (themeIcon) themeIcon.textContent = theme === "dark" ? "☀️" : "🌙";
  if (typeof applyGlobeTheme === "function") applyGlobeTheme();
}

const savedTheme = localStorage.getItem("lucas-theme") || "light";
setTheme(savedTheme);

toggleBtn?.addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  setTheme(current === "dark" ? "light" : "dark");
});

// Toast de aviso
let toastTimer;
function showToast(msg) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
}

// Botão "Mandar um salve" com detecção automática da cidade
const salveCountEl = document.getElementById("salve-count");
const salveListEl = document.getElementById("salve-list");

function detectTimezoneFallback() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    const cityPart = tz.split("/").pop()?.replace(/_/g, " ");
    return cityPart || "Brasil";
  } catch {
    return "Brasil";
  }
}

const OLINDA_COORDS = {
  lat: 50.0164818,
  lng: 13.1606015,
  city: "Kostel sv. Jiří",
};

let detectedLocation = null;

async function reverseGeocodeGPS(lat, lng) {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=pt-BR`
    );
    const data = await res.json();
    const addr = data?.address || {};
    const city =
      addr.city || addr.town || addr.village || addr.municipality || addr.suburb;
    const iso = addr["ISO3166-2-lvl4"];
    const state = iso ? iso.split("-").pop() : addr.state;
    if (city && state) return `${city}, ${state}`;
    if (city) return city;
  } catch {
    // Se falhar o nome da cidade, usa IP/fallback abaixo
  }
  return null;
}

function getGPSPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Sem suporte a GPS"));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 10000,
      maximumAge: 60000,
    });
  });
}

async function getVisitorLocation() {
  if (detectedLocation?.fromGPS) return detectedLocation;

  // 1. Tenta localização exata via GPS / Wi-Fi do navegador
  try {
    const pos = await getGPSPosition();
    const lat = pos.coords.latitude;
    const lng = pos.coords.longitude;
    const cityName = await reverseGeocodeGPS(lat, lng);
    detectedLocation = {
      city: cityName || `${lat.toFixed(2)}, ${lng.toFixed(2)}`,
      lat,
      lng,
      fromGPS: true,
    };
    return detectedLocation;
  } catch {
    // Se o usuário recusar o GPS ou o Windows estiver com localização desligada, cai para o IP
  }

  // 2. Fallback automático por IP
  try {
    const res = await fetch("https://ipwho.is/");
    const data = await res.json();
    if (data?.success && data.city) {
      const city = data.region_code
        ? `${data.city}, ${data.region_code}`
        : data.city;
      return {
        city,
        lat: Number(data.latitude) || OLINDA_COORDS.lat,
        lng: Number(data.longitude) || OLINDA_COORDS.lng,
        fromGPS: false,
      };
    }
  } catch {
    // Se bloqueado ou offline, usa o fuso horário como fallback
  }

  return {
    city: detectTimezoneFallback(),
    lat: OLINDA_COORDS.lat,
    lng: OLINDA_COORDS.lng,
    fromGPS: false,
  };
}

// Limpa os dados de simulação caso ainda existam no navegador
if (localStorage.getItem("lucas-300-demo") || localStorage.getItem("lucas-ny-demo")) {
  localStorage.removeItem("lucas-salves-log");
  localStorage.removeItem("lucas-300-demo");
  localStorage.removeItem("lucas-ny-demo");
}

let salvesLog = [];
try {
  salvesLog = JSON.parse(localStorage.getItem("lucas-salves-log") || "[]");
} catch {
  salvesLog = [];
}

function renderSalves() {
  if (salveCountEl) salveCountEl.textContent = salvesLog.length;
  const mapSalveEl = document.getElementById("map-salve-count");
  if (mapSalveEl) mapSalveEl.textContent = salvesLog.length;
  if (!salveListEl) return;

  salveListEl.innerHTML = "";
  if (salvesLog.length === 0) {
    const empty = document.createElement("li");
    empty.className = "salve-empty";
    empty.textContent = "Nenhum salve ainda. Seja o primeiro!";
    salveListEl.appendChild(empty);
    return;
  }

  salvesLog.slice(0, 20).forEach((item) => {
    const li = document.createElement("li");
    const place = document.createElement("span");
    place.textContent = `📍 ${item.city}`;
    const time = document.createElement("span");
    time.className = "salve-time";
    time.textContent = item.time;
    li.append(place, time);
    salveListEl.appendChild(li);
  });
}

function formatSalveTime(isoOrStr) {
  if (!isoOrStr) return "";
  if (/^\d{2}:\d{2}$/.test(isoOrStr)) return isoOrStr;
  const d = new Date(isoOrStr);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

async function loadGlobalSalves() {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
  try {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/salves?select=city,lat,lng,created_at&order=created_at.desc&limit=100`,
      {
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        },
      }
    );
    if (!res.ok) return;
    const rows = await res.json();
    salvesLog = rows.map((r) => ({
      city: r.city,
      lat: r.lat,
      lng: r.lng,
      time: formatSalveTime(r.created_at),
    }));
    renderSalves();
    if (typeof updateGlobeSalves === "function") updateGlobeSalves();
  } catch {
    // Mantém os dados locais se estiver offline
  }
}

async function saveGlobalSalve(entry) {
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) return;
  try {
    await fetch(`${SUPABASE_URL}/rest/v1/salves`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        city: entry.city,
        lat: entry.lat,
        lng: entry.lng,
      }),
    });
  } catch {
    // Ignora falha de rede silenciosamente
  }
}

renderSalves();
loadGlobalSalves();

document.getElementById("btn-salve")?.addEventListener("click", async () => {
  const loc = await getVisitorLocation();
  const time = new Date().toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });

  const entry = {
    city: loc.city,
    lat: loc.lat,
    lng: loc.lng,
    time,
  };

  salvesLog.unshift(entry);
  localStorage.setItem("lucas-salves-log", JSON.stringify(salvesLog));
  renderSalves();
  if (typeof updateGlobeSalves === "function") updateGlobeSalves();
  saveGlobalSalve(entry);

  if (globeInstance) {
    globeInstance.flyTo({
      center: [
        (loc.lng + OLINDA_COORDS.lng) / 2,
        (loc.lat + OLINDA_COORDS.lat) / 2,
      ],
      zoom: 1.8,
      speed: 1.1,
    });
  }

  showToast(
    loc.fromGPS
      ? `Salve via GPS de ${loc.city}! 📍`
      : `Salve de ${loc.city} (GPS indisponível, usado IP) 👋`
  );
});

// =========================================
// GLOBO 3D INTERATIVO COM MAPA REAL (MapLibre GL v5)
// Mostra países, estados, cidades e ruas ao dar zoom
// =========================================
function getMapStyle() {
  return "https://tiles.openfreemap.org/styles/dark";
}

function applyTechMapStyling() {
  if (!globeInstance) return;
  try {
    const layers = globeInstance.getStyle()?.layers || [];
    for (const layer of layers) {
      if (layer.id === "background") {
        globeInstance.setPaintProperty(layer.id, "background-color", "#081226");
      } else if (layer.id.includes("water") && layer.type === "fill") {
        globeInstance.setPaintProperty(layer.id, "fill-color", "#030917");
      } else if (layer.id.includes("boundary") && layer.type === "line") {
        globeInstance.setPaintProperty(layer.id, "line-color", "#38bdf8");
        globeInstance.setPaintProperty(layer.id, "line-opacity", 0.55);
      } else if (
        (layer.id.includes("highway") || layer.id.includes("road")) &&
        layer.type === "line"
      ) {
        globeInstance.setPaintProperty(layer.id, "line-color", "#0ea5e9");
        globeInstance.setPaintProperty(layer.id, "line-opacity", 0.35);
      } else if (layer.id.includes("building") && layer.type === "fill-extrusion") {
        globeInstance.setPaintProperty(layer.id, "fill-extrusion-color", "#1e3a5f");
        globeInstance.setPaintProperty(layer.id, "fill-extrusion-opacity", 0.75);
      }
    }

    if (typeof globeInstance.setSky === "function") {
      globeInstance.setSky({
        "sky-color": "#020617",
        "horizon-color": "#0c4a6e",
        "atmosphere-blend": [
          "interpolate",
          ["linear"],
          ["zoom"],
          0,
          0.9,
          5,
          0.7,
          7,
          0,
        ],
      });
    }
  } catch {
    // Mantém estilo padrão se alguma camada variar
  }
}

let cachedArcPaths = [];

function buildSalvesGeoJSON() {
  const uniqueCities = [];
  const seen = new Set();
  for (const s of salvesLog) {
    if (s.lat && s.lng && !seen.has(s.city)) {
      seen.add(s.city);
      uniqueCities.push(s);
      if (uniqueCities.length >= 25) break;
    }
  }

  const pointFeatures = [
    {
      type: "Feature",
      properties: { kind: "olinda", city: OLINDA_COORDS.city },
      geometry: {
        type: "Point",
        coordinates: [OLINDA_COORDS.lng, OLINDA_COORDS.lat],
      },
    },
    ...uniqueCities.map((s) => ({
      type: "Feature",
      properties: { kind: "salve", city: s.city },
      geometry: { type: "Point", coordinates: [s.lng, s.lat] },
    })),
  ];

  // Gera arcos curvos suaves ligando cada cidade até a localização fixa
  cachedArcPaths = [];
  const arcFeatures = uniqueCities.map((s, idx) => {
    const steps = 36;
    const coords = [];
    const dist = Math.hypot(OLINDA_COORDS.lng - s.lng, OLINDA_COORDS.lat - s.lat);
    const curve = Math.min(18, dist * 0.14) * (idx % 2 === 0 ? 1 : -1);

    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const lng = s.lng + (OLINDA_COORDS.lng - s.lng) * t;
      const lat =
        s.lat +
        (OLINDA_COORDS.lat - s.lat) * t +
        Math.sin(t * Math.PI) * curve * 0.35;
      coords.push([lng, Math.max(-85, Math.min(85, lat))]);
    }
    cachedArcPaths.push({ coords, offset: (idx * 0.17) % 1 });
    return {
      type: "Feature",
      geometry: { type: "LineString", coordinates: coords },
    };
  });

  return {
    points: { type: "FeatureCollection", features: pointFeatures },
    arcs: { type: "FeatureCollection", features: arcFeatures },
  };
}

let salveAnimStarted = false;
function startSalvesAnimation() {
  if (salveAnimStarted) return;
  salveAnimStarted = true;

  function tick(now) {
    requestAnimationFrame(tick);
    if (!globeInstance) return;

    const t = now * 0.00038;

    // Pulso suave no marcador principal e nos salves
    if (globeInstance.getLayer("salves-points-halo")) {
      const pulse = (now * 0.0012) % 1;
      globeInstance.setPaintProperty(
        "salves-points-halo",
        "circle-radius",
        ["case", ["==", ["get", "kind"], "olinda"], 8 + pulse * 16, 5 + pulse * 8]
      );
      globeInstance.setPaintProperty(
        "salves-points-halo",
        "circle-opacity",
        Math.max(0.08, 0.5 * (1 - pulse))
      );
    }

    // Pontos luminosos viajando fluidamente pelos arcos até o destino
    const travelerSrc = globeInstance.getSource("salves-travelers");
    if (travelerSrc && cachedArcPaths.length > 0) {
      const features = cachedArcPaths.map((arc) => {
        const p = (t + arc.offset) % 1;
        const idx = Math.min(
          arc.coords.length - 1,
          Math.floor(p * (arc.coords.length - 1))
        );
        return {
          type: "Feature",
          geometry: { type: "Point", coordinates: arc.coords[idx] },
        };
      });
      travelerSrc.setData({ type: "FeatureCollection", features });
    }
  }

  requestAnimationFrame(tick);
}

let styleReady = false;

function ensureSalvesLayers() {
  if (!globeInstance || !styleReady) return;
  const data = buildSalvesGeoJSON();

  if (!globeInstance.getSource("salves-arcs")) {
    globeInstance.addSource("salves-arcs", { type: "geojson", data: data.arcs });
    globeInstance.addLayer({
      id: "salves-arcs-layer",
      type: "line",
      source: "salves-arcs",
      paint: {
        "line-color": "#22c55e",
        "line-width": 2.4,
        "line-opacity": 0.72,
      },
    });
  } else {
    globeInstance.getSource("salves-arcs").setData(data.arcs);
  }

  if (!globeInstance.getSource("salves-travelers")) {
    globeInstance.addSource("salves-travelers", {
      type: "geojson",
      data: { type: "FeatureCollection", features: [] },
    });
    globeInstance.addLayer({
      id: "salves-travelers-layer",
      type: "circle",
      source: "salves-travelers",
      paint: {
        "circle-radius": 6,
        "circle-color": "#38bdf8",
        "circle-stroke-width": 2,
        "circle-stroke-color": "#ffffff",
      },
    });
  }

  if (!globeInstance.getSource("salves-points")) {
    globeInstance.addSource("salves-points", {
      type: "geojson",
      data: data.points,
    });
    globeInstance.addLayer({
      id: "salves-points-halo",
      type: "circle",
      source: "salves-points",
      paint: {
        "circle-radius": [
          "case",
          ["==", ["get", "kind"], "olinda"],
          12,
          7,
        ],
        "circle-color": "#22c55e",
        "circle-opacity": 0.3,
      },
    });
    globeInstance.addLayer({
      id: "salves-points-core",
      type: "circle",
      source: "salves-points",
      paint: {
        "circle-radius": [
          "case",
          ["==", ["get", "kind"], "olinda"],
          6,
          4,
        ],
        "circle-color": [
          "case",
          ["==", ["get", "kind"], "olinda"],
          "#16a34a",
          "#22c55e",
        ],
        "circle-stroke-width": 1.5,
        "circle-stroke-color": "#ffffff",
      },
    });
  } else {
    globeInstance.getSource("salves-points").setData(data.points);
  }

  startSalvesAnimation();
}

function applyGlobeTheme() {
  // O mapa tecnológico mantém a estética cyber azul-escura em ambos os temas
}

function updateGlobeSalves() {
  ensureSalvesLayers();
}

(function initMapLibreGlobe() {
  try {
    const container = document.getElementById("globe-3d");
    if (!container || typeof maplibregl === "undefined") return;

    globeInstance = new maplibregl.Map({
      container,
      style: getMapStyle(),
      center: [OLINDA_COORDS.lng, OLINDA_COORDS.lat],
      zoom: 1.8,
      minZoom: 0.8,
      maxZoom: 18,
      attributionControl: { compact: true },
    });

    globeInstance.addControl(
      new maplibregl.NavigationControl({ showCompass: false }),
      "bottom-right"
    );

    globeInstance.on("style.load", () => {
      styleReady = true;
      globeInstance.setProjection({ type: "globe" });
      applyTechMapStyling();
      ensureSalvesLayers();
      const attrib = container.querySelector(".maplibregl-ctrl-attrib");
      attrib?.classList.remove("maplibregl-compact-show");
    });
  } catch (err) {
    console.warn("Erro ao iniciar globo 3D:", err);
  }
})();
