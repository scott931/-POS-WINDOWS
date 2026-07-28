const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '..', 'electron', 'database', 'schema.sql');
const destDir = path.join(__dirname, '..', 'dist-electron', 'database');
const dest = path.join(destDir, 'schema.sql');

if (!fs.existsSync(destDir)) fs.mkdirSync(destDir, { recursive: true });
fs.copyFileSync(src, dest);
console.log('Copied schema.sql to dist-electron/database/');

const splashSrc = path.join(__dirname, '..', 'electron', 'splash.html');
const splashDest = path.join(__dirname, '..', 'dist-electron', 'splash.html');
fs.copyFileSync(splashSrc, splashDest);
console.log('Copied splash.html to dist-electron/');
