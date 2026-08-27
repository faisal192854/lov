const fs = require('fs');
let code = fs.readFileSync('src/extension-source.ts', 'utf8');
code = code.replace(/version: "4\.2",/, 'version: "4.4",');
fs.writeFileSync('src/extension-source.ts', code);
console.log("Patched manifest version");
