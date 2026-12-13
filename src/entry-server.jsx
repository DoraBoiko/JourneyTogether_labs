import React from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router-dom/server.js";
import { App } from "./App.jsx";
export function render(url, initial) {
  return renderToString(
    <StaticRouter location={url}>
      <App initial={initial} />
    </StaticRouter>,
  );
}
