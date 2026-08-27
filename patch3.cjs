const fs = require('fs');
let code = fs.readFileSync('src/extension-source.ts', 'utf8');

code = code.replace(/script\.dataset\.zcActive = "true";/, 'script.dataset.zcActive = isActive ? "true" : "false";');

fs.writeFileSync('src/extension-source.ts', code);
console.log("Patched successfully");
