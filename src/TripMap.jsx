import React, { useEffect, useRef, useState } from "react";
export function TripMap({ destination, places, activities = [], members, onPick }) {
  const ref = useRef(null),
    mapRef = useRef(null),
    layerRef = useRef(null);
  const [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [filter, setFilter] = useState("all"),
    [author, setAuthor] = useState("all"),
    [status, setStatus] = useState("all");
  const pick = useRef(onPick);
  const initialCenter = useRef(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [selected, setSelected] = useState(null);
  const selectionLayer = useRef(null);
  const searchAbort = useRef(null);
  const coordsValid = (p) => p.lat != null && p.lng != null && Number.isFinite(Number(p.lat)) && Number.isFinite(Number(p.lng));
  function choose(lat, lng, details = {}) {
    initialCenter.current = true;
    setSelected({ lat, lng });
    pick.current?.(lat, lng, details);
  }
  async function geocode(text, signal) {
    const city = text.split(",")[0].trim();
    const response = await fetch("https://geocoding-api.open-meteo.com/v1/search?count=5&language=en&format=json&name=" + encodeURIComponent(city), { signal });
    if (!response.ok) throw Error("City search is unavailable.");
    return (await response.json()).results || [];
  }
  async function search(e) {
    e.preventDefault();
    const text = query.trim();
    if (!text || searching) return;
    setSearching(true);
    setSearchError("");
    setResults(null);
    const controller = new AbortController();
    searchAbort.current = controller;
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const saved = places.filter((p) => `${p.name} ${p.address || ""}`.toLowerCase().includes(text.toLowerCase())).map((p) => ({ ...p, saved: true }));
      if (saved.length) { setResults(saved); return; }
      const found = await geocode(text, controller.signal);
      setResults(found.map((x) => ({ id: x.id, name: x.name, address: [x.admin1, x.country].filter(Boolean).join(", "), lat: x.latitude, lng: x.longitude })));
    } catch (e) { setSearchError(e.name === "AbortError" ? "Search timed out." : e.message); }
    finally { clearTimeout(timer); setSearching(false); }
  }
  useEffect(() => () => searchAbort.current?.abort(), []);
  pick.current = onPick;
  useEffect(() => {
    let map,
      disposed = false;
    Promise.all([import("leaflet"), import("leaflet/dist/leaflet.css")])
      .then(([module]) => {
        if (disposed) return;
        const L = module.default;
        map = L.map(ref.current).setView([50.45, 30.52], 4);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
        })
          .addTo(map)
          .on("tileerror", () =>
            setError(
              "Map tiles may be unavailable. Coordinates and markers are still usable.",
            ),
          );
        map.on("click", (e) =>
          choose(e.latlng.lat.toFixed(5), e.latlng.lng.toFixed(5)),
        );
        mapRef.current = { map, L };
        layerRef.current = L.layerGroup().addTo(map);
        selectionLayer.current = L.layerGroup().addTo(map);
        setReady(true);
      })
      .catch(() => setError("Map could not be loaded."));
    return () => {
      disposed = true;
      map?.remove();
      mapRef.current = null;
    };
  }, []);
  useEffect(() => {
    if (!ready || !mapRef.current) return;
    const { map, L } = mapRef.current,
      layer = layerRef.current;
    layer.clearLayers();
    const coords = [];
    for (const p of places.filter(
      (p) =>
        coordsValid(p) &&
        (filter === "all" || p.category === filter) &&
        (author === "all" || p.authorId === author) &&
        (status === "all" ||
          activities.some((a) => a.placeId === p.id) ===
            (status === "planned")),
    )) {
      const color =
        members.find((m) => m.id === p.authorId)?.color || "#65509d";
      const marker = L.circleMarker([p.lat, p.lng], {
        color,
        fillColor: color,
        fillOpacity: 0.9,
        radius: 9,
        weight: 2,
      }).addTo(layer);
      const text = document.createElement("div");
      text.textContent = `${p.name} — ${p.category}`;
      marker.bindPopup(text);
      coords.push([p.lat, p.lng]);
    }
    if (coords.length === 1) { initialCenter.current = true; map.setView(coords[0], 13); }
    else if (coords.length > 1) { initialCenter.current = true; map.fitBounds(coords, { padding: [35, 35], maxZoom: 14 }); }
  }, [ready, places, members, filter, author, status, activities]);
  useEffect(() => {
    if (!ready || !destination || places.some(coordsValid) || initialCenter.current) return;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    geocode(destination, controller.signal).then((found) => {
      const country = destination.split(",").slice(1).join(",").trim().toLowerCase();
      const city = found.find((x) => x.country?.toLowerCase() === country) || found[0];
      if (city && !initialCenter.current && !controller.signal.aborted) {
        mapRef.current?.map.setView([city.latitude, city.longitude], 12);
        initialCenter.current = true;
      }
    }).catch(() => {}).finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); controller.abort(); };
  }, [ready, destination, places]);
  useEffect(() => {
    if (!ready || !selected || !mapRef.current) return;
    const { L } = mapRef.current;
    selectionLayer.current.clearLayers();
    L.circleMarker([selected.lat, selected.lng], { color: "#655091", fillColor: "#c2addf", fillOpacity: .8, radius: 9, dashArray: "3 3" }).addTo(selectionLayer.current);
  }, [ready, selected]);
  const savedPlaces = places.filter((p) => coordsValid(p) && (filter === "all" || p.category === filter) && (author === "all" || p.authorId === author) && (status === "all" || activities.some((a) => a.placeId === p.id) === (status === "planned")));
  return (
    <section className="card">
      <h2>Shared map</h2>
      <p className="muted">
        Explore the saved places or click the map to choose coordinates. No
        route calculation.
      </p>
      <form className="inline-form" onSubmit={search}>
        <input aria-label="Search saved places or cities" placeholder="Search saved places, addresses or cities" value={query} onChange={(e) => setQuery(e.target.value)} required />
        <button className="btn primary" disabled={searching || !ready}>{searching ? "Searching…" : "Search"}</button>
      </form>
      <p className="small muted">Search saved names and addresses, or find a city with Open-Meteo. For a new street address, locate it on the map and click to set coordinates.</p>
      {searchError && <p className="error" role="alert">{searchError}</p>}
      {results && <div className="map-search-results">{!results.length && <p className="muted">No matches found.</p>}{results.map((p) => <button key={p.id} className="btn secondary" disabled={!coordsValid(p)} onClick={() => { mapRef.current?.map.setView([p.lat, p.lng], 14); if (!p.saved) choose(String(p.lat), String(p.lng), { name: p.name, address: p.address }); }}>{p.name}{p.address ? ` · ${p.address}` : ""}{!coordsValid(p) ? " · No coordinates" : ""}</button>)}</div>}
      <div className="inline-form">
        <select
          aria-label="Filter map by category"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        >
          <option value="all">All categories</option>
          {[...new Set(places.map((p) => p.category))].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Filter map by author"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
        >
          <option value="all">All authors</option>
          {members.map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter map by status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="all">All places</option>
          <option value="planned">In itinerary</option>
          <option value="wishlist">Wishlist only</option>
        </select>
      </div>
      {error && (
        <p role="status" className="muted">
          {error}
        </p>
      )}
      <div ref={ref} className="map-canvas" aria-label="Interactive map" />
      {selected && <p className="small"><a href="#map-place-form">Selected point: {selected.lat}, {selected.lng} · Continue to add place</a></p>}
      <h3>Saved places on the map ({savedPlaces.length})</h3>
      {!savedPlaces.length && <p className="muted">No saved places with coordinates match the filters.</p>}
      <div className="map-search-results">{savedPlaces.map((p) => <button className="btn secondary" key={p.id} onClick={() => mapRef.current?.map.setView([p.lat, p.lng], 15)}>{p.name} · {p.category}</button>)}</div>
      <p className="small muted">
        Map data ©{" "}
        <a href="https://www.openstreetmap.org/copyright">
          OpenStreetMap contributors
        </a>
      </p>
    </section>
  );
}
