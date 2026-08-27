const fs = require('fs');
let code = fs.readFileSync('api/[...path].ts', 'utf8');
code = code.replace('app.use("/api", apiRoutes);', 'app.use("/api", apiRoutes);\napp.use("/", apiRoutes);');
fs.writeFileSync('api/[...path].ts', code);
console.log("Patched api/[...path].ts");
