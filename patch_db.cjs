const fs = require('fs');
let code = fs.readFileSync('src/backend/db.ts', 'utf8');

const newInit = `
// Ensure DB exists safely
try {
  if (!fs.existsSync(dbPath)) {
    fs.writeFileSync(dbPath, JSON.stringify(defaultDb, null, 2));
  }
} catch (e) {
  console.error("Warning: Could not initialize database file at top level.", e);
}
`;

code = code.replace(/\/\/ Ensure DB exists\nif \(\!fs\.existsSync\(dbPath\)\) \{\n  fs\.writeFileSync\(dbPath, JSON\.stringify\(defaultDb, null, 2\)\);\n\}/, newInit);

fs.writeFileSync('src/backend/db.ts', code);
console.log("Patched db.ts");
