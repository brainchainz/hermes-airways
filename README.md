# Hermes Airways

A physical aircraft cockpit dashboard theme for the [Hermes Agent](https://hermes-agent.nousresearch.com/) web dashboard.

Built for the Hermes Hackathon — a complete instrument panel reskin with realistic materials, gauges, and aviation aesthetics.

![Work in Progress Render](/Hermes%20Airways%20Panel.png)

## Features

- **Full 6-Pack Instrument Panel** — Airspeed, Attitude, Altimeter, Turn Coordinator, Heading, VSI
- **Annunciator Panel** — 11 warning/indicator lamps (Master, Engine, Oil Press, Vacuum, Gen, Fuel Pump, Pitot Heat, Strobe, Landing, Low Fuel, Door)
- **Physical Switch Panel** — 6 toggle switches (Nav, Com, Strobe, Land, Pump, Pitot)
- **Control Yoke** — SVG yoke with column and throttle levers
- **Airplane Window** — Animated cloud sky view through a porthole with glass scratches and metal frame
- **Sidebar Telemetry** — Compact systems readout (Status, CPU, Memory, Sessions, Uptime, Version)
- **Real Materials** — Brushed aluminum, bakelite, glass reflections, screw heads, rivets, panel seams

## Installation

### Theme

```bash
mkdir -p ~/.hermes/dashboard-themes
cp theme/hermes-airways.yaml ~/.hermes/dashboard-themes/
```

### Plugin

```bash
mkdir -p ~/.hermes/plugins/hermes-airways/dashboard
cp -r plugin/* ~/.hermes/plugins/hermes-airways/dashboard/
```

Restart the dashboard (`hermes dashboard`) and select **Hermes Airways** from the theme switcher.

## Files

```
theme/hermes-airways.yaml       — Dashboard theme (palette, typography, layout, CSS)
plugin/manifest.json            — Plugin manifest
plugin/dist/index.js            — Plugin bundle (instruments, cockpit page)
plugin/dist/style.css           — Plugin styles (physical panels, gauges, yoke)
Hermes Airways Panel.png        — Work-in-progress render
```

## License

MIT
