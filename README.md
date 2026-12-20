# Paisa Orbit

A zero-storage **Indian bank statement analyser** and **FIRE (Financial Independence, Retire Early) calculator** built with Gemini and Three.js. Decode cashflow in today's rupees, run private in-browser statement analysis, and chart your path to FIRE with a live, reactive 3D horizon.

---

## Features

### Statement Analyser (100% In-Browser)
- **Multi-format parsing:** Supports Indian bank statements in **CSV**, **XLSX**, and **text-based PDF** formats (`DD/MM/YYYY` & INR) up to **25 MB**.
- **Zero-storage architecture:** Statements are processed exclusively in browser memory with no persistent storage. Includes a **Clear all data** reset.
- **Try sample data:** Test the full analysis and planning flow without uploading a real statement.
- **Safe spreadsheet & PDF handling:** Clean `.xlsx` parser (0 dependency audit findings) and immediate PDF password clearing after submission with browser autocomplete disabled.

### Privacy-Preserving AI Categorisation
- **Optional & consent-gated:** Requires explicit per-statement consent before calling the server-side `/api/categorize` endpoint.
- **Dual-layer PII redaction:** Scrubs UPI IDs, `+91` / 10-digit phone numbers, PAN, IFSC, Aadhaar-like numbers, account/reference digits, and person names on **both client and server**.
- **Stateless requests:** Sends requests with stateless model storage disabled; the Gemini API key stays strictly on the server.
- **API hardening:** Enforces payload validation, per-IP rate limiting, `no-store` cache headers, and generic error messages.

### Indian FIRE Lab
- **Editable assumptions:** Current age, target age, monthly expenses, monthly SIP, current corpus, part-time income, expected return, inflation, and Safe Withdrawal Rate (SWR) presets (`3%`, `3.5%`, `4%`).
- **Core calculations:** Computes **Target FIRE Corpus** in today's rupees, real return rate, and time/age to FIRE.
- **FIRE variants:** Calculates **Lean (70%)**, **Fat (150%)**, **Coast**, and **Barista** FIRE targets.

### Interactive Planning & Visuals
- **One Change:** Category sliders (*Food & Dining*, *Shopping*, *Travel*, *Subscriptions*) to model redirecting monthly spend directly into SIPs.
- **Time Machine:** Interactive year/age scrubber displaying projected corpus, principal, and FIRE goal percentage.
- **Share Card (PNG):** Exports an anonymized PNG summary card.
- **Privacy Shield:** One-click toggle to hide personal financial details on-screen.
- **Dual-theme private-banking UI:** Switch between *Champagne Silk & Velvet* (light mode) and *Espresso & Velvet Noir* (dark mode), paired with editorial serif headings and tabular lining numerals for `₹` figures.
- **Reactive Three.js 3D background:** Renders an undulating compound-growth topographic mesh and rising SIP motes that dynamically respond to your savings rate, Time Machine scrubber, active theme, and mouse parallax (with `devicePixelRatio` capped at 2, tab-visibility pausing, and `prefers-reduced-motion` support).

---

## Tech Stack

- **Platform & AI:** [Google AI Studio](https://aistudio.google.com/apps), Gemini API (server-side `/api/categorize`)
- **3D Graphics:** Three.js
- **File Parsing:** Client-side CSV, text PDF, and clean `.xlsx` parser

---

## Role & Contributions

- **Product design, art direction & prompt engineering:** Designed the dual-theme palette, typography, and reactive Three.js background specs.
- **Security & privacy auditing:** Directed hardening across file parsing, client/server PII scrubbing, explicit consent flows, and API protections.
- **Testing & iteration:** Configured and verified FIRE calculations, interactive sliders, and live previews in Google AI Studio.

---

## Disclaimer

All projections and estimates are calculated in today's rupees for **educational purposes only** and do not constitute financial advice.
