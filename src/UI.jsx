import React from "react";

const paths = {
  menu: "M4 6h16M4 12h16M4 18h16",
  grid: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  user: "M20 21v-2a5 5 0 0 0-5-5H9a5 5 0 0 0-5 5v2M12 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  shield: "M12 22S3 18 3 10V5l9-3 9 3v5c0 8-9 12-9 12zM8 12l3 3 5-6",
  pin: "M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  heart: "M12 21 4 13C-3 6 7-1 12 7c5-8 15-1 8 6z",
  vote: "M4 12l5 5L20 6M4 4h16v16H4z",
  calendar: "M3 5h18v16H3zM7 2v6M17 2v6M3 10h18M7 14h2m4 0h2m-8 4h2m4 0h2",
  map: "M3 5l6-3 6 3 6-3v17l-6 3-6-3-6 3zM9 2v17M15 5v17",
  weather: "M12 3v2M4 11H2M5 5l2 2M15 5l2-2M8 11a4 4 0 1 1 7 2M7 20h12a3 3 0 0 0 0-6 5 5 0 0 0-9 0 3 3 0 0 0-3 6z",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-4-4M16 3a4 4 0 0 1 0 8",
  wallet: "M3 6h18v15H3zM3 6l14-4v4M21 11h-7v5h7M16 13.5h.1",
  chart: "M3 3v18h18M7 17v-5M12 17V7M17 17V4",
  check: "M3 3h18v18H3zM7 12l3 3 7-7",
  camera: "M3 6h5l2-3h4l2 3h5v15H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  book: "M3 4h6a3 3 0 0 1 3 3v14a3 3 0 0 0-3-3H3zM21 4h-6a3 3 0 0 0-3 3v14a3 3 0 0 1 3-3h6z",
  bell: "M5 17h14l-2-4V8a5 5 0 0 0-10 0v5zM10 21h4",
  settings: "M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2M12 18a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  card: "M2 5h20v14H2zM2 10h20M6 15h3",
  search: "M16 16l5 5M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14z",
  sun: "M12 2v2M12 20v2M2 12h2M20 12h2M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10z",
  cloud: "M6 18h13a4 4 0 0 0 0-8 6 6 0 0 0-11-2 5 5 0 0 0-2 10z",
  rain: "M6 15h13a4 4 0 0 0 0-8 6 6 0 0 0-11-2 5 5 0 0 0-2 10zM8 18l-1 3M13 18l-1 3M18 18l-1 3",
  snow: "M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3",
  fog: "M3 7h18M5 12h14M3 17h18",
  storm: "M6 14h13a4 4 0 0 0 0-8 6 6 0 0 0-11-2 5 5 0 0 0-2 10zM13 13l-4 5h5l-3 5",
};

export function Icon({ name }) {
  return <svg className="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] || paths.pin} /></svg>;
}

export function formatDate(value) {
  if (!value) return "";
  const date = new Date(`${value.slice(0, 10)}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

export function Status({ value }) {
  return <span className={`tag status-tag status-${value.toLowerCase().replaceAll(" ", "-")}`}>{value}</span>;
}

export function EmptyState({ title, text, onClear }) {
  return <div className="card empty-state" role="status"><Icon name="search" /><h3>{title}</h3><p className="muted">{text}</p>{onClear && <button className="btn secondary" onClick={onClear}>Clear filters</button>}</div>;
}
