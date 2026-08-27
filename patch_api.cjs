const fs = require('fs');
let code = fs.readFileSync('src/backend/api.ts', 'utf8');

const replaceStr = `  try {
    const hmacToken = await generateDeviceBoundToken(key, deviceId);
    return res.json({ status: "active", expiresAt: license.expiresAt, token: hmacToken });
  } catch (error: any) {
    console.error("Token generation error:", error);
    return res.status(500).json({ status: "error", message: "Server error during validation" });
  }`;

code = code.replace(/const hmacToken = await generateDeviceBoundToken\(key, deviceId\);\n\n  return res\.json\(\{ status: "active", expiresAt: license\.expiresAt, token: hmacToken \}\);/, replaceStr);

fs.writeFileSync('src/backend/api.ts', code);
console.log("Patched api.ts");
