const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

code = code.replace(/const backendUrl = window\.location\.origin;/g, "const backendUrl = window.location.hostname.includes('localhost') ? window.location.origin : 'https://nolovable.vercel.app';");

fs.writeFileSync('src/App.tsx', code);
console.log("Patched App.tsx");
