"use client";

import React from "react";

// Flat, theme-aware canvas. The old purple/coral gradient blobs were removed in the
// college redesign; surfaces now come from the design tokens in app/globals.css.
// `app-backdrop` lets a school opt into a soft/mesh tint (see the data-backdrop rules in globals.css).
export function GlobalBackground() {
  return <div aria-hidden className="app-backdrop pointer-events-none fixed inset-0 z-[-1] bg-canvas" />;
}
