# GeoLens app icon (C5 coral, chosen 2026-12-18)

Copy the PNGs into `app/assets/` and point `app.json` at them:

```json
"icon": "./assets/icon.png",
"splash": { "image": "./assets/splash-icon.png", "resizeMode": "contain", "backgroundColor": "#ff7c84" },
"android": { "adaptiveIcon": {
  "foregroundImage": "./assets/adaptive-icon.png",
  "backgroundImage": "./assets/adaptive-icon-background.png",
  "backgroundColor": "#ff7c84" } },
"web": { "favicon": "./assets/favicon.png" }
```

- icon.png: 1024x1024, opaque (iOS requirement), full-bleed; iOS rounds corners itself.
- adaptive-icon.png: transparent loupe scaled into Android's 66% safe circle.
- adaptive-icon-background.png: coral gradient.
- splash-icon.png: same transparent loupe for the splash screen (expo-splash-screen plugin `image` if the app uses the plugin form).
- SVG sources here and in ../ (c5-bright-coral.svg) for later edits.
Palette: coral #ff9a8b -> #ff5e7e, navy #22304a, teal stone #2bb3a3 / #7fe3d3.
