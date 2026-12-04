# Algo Ali Walls

An Android live wallpaper for traders: moving candlestick charts, order book, heatmap, Fibonacci, quote, galaxy and neon-city styles, with your own name, company and logo.

Prices on the wallpaper are generated for design only. They are not live market data.

## Install

1. On your phone, open the **Releases** page of this repo and download `AlgoAliWalls.apk` from the latest release.
2. Open the file. If Android asks, allow installing apps from your browser or file manager.
3. Open Algo Ali Walls, pick a style, add your branding, and tap **Set as live wallpaper**.

## Build

Every push to `main` builds a signed APK with GitHub Actions and publishes it to the `latest` release.
Locally: `./gradlew assembleRelease` (needs the Android SDK, API 34).

## Fonts

Chakra Petch and IBM Plex Mono, both under the SIL Open Font License (see `app/src/main/assets/fonts`).

## Windows, Mac and Chrome

The same wallpapers, redrawn for wide screens, live in [`docs/desktop`](docs/desktop). That one folder is three things:

- **Website:** https://mmuhammad3077-dev.github.io/chartwall/desktop/ . 13 styles (including Quant HUD, Vortex, Light flow, Galaxy and Neon City), 13 palettes plus custom colors, and your own photo behind the chart. The menu has tabs: Design, Photo, Market, Text, Save. Pick a style and download a PNG at Full HD, 2K, 4K, 5K, ultrawide or any MacBook size. Windows: right-click the file, *Set as desktop background*. Mac: right-click, *Set Desktop Picture*.
- **Moving wallpaper:** *Copy live wallpaper link* gives a link (`?live=1&...`) with no menus. Paste it into [Lively Wallpaper](https://www.rocksdanister.com/lively/) on Windows or [Plash](https://sindresorhus.com/plash) on Mac for moving candles on the desktop.
- **Chrome extension:** "Algo Ali: Trader New Tab" (Manifest V3) puts the moving chart, a clock and a search box on every new tab. CI zips the folder as `AlgoAliWalls-chrome.zip` in the latest release. To try it: unzip, open `chrome://extensions`, turn on Developer mode, *Load unpacked*, pick the folder. Store listing text and graphics: [`store/chrome`](store/chrome).

`docs/desktop/walls.js` is the landscape port of the phone renderer (`Renderer.java` / the original web canvas code).
