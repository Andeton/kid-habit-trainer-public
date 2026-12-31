`three.js` — сборка three 0.188.0 (MIT, текст в `three.LICENSE`) из частей, которые нужны карте Города.

Пересобрать: `npm pack three@<версия>`, затем `esbuild entry.js --bundle --minify --format=esm`, где `entry.js` — один `export { … } from "three"` со списком классов, которые `webapp/town.js` берёт из `T`.
