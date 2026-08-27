const fs = require('fs');
let code = fs.readFileSync('src/backend/api.ts', 'utf8');

const imports = `import express from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import crypto from "crypto";
import { generateDeviceBoundToken } from "../utils/licenseValidator";
import { supabase } from "./supabaseClient";

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || "super_secret_dev_key_12345";
`;

code = code.replace(/import express from "express";[\s\S]*?const JWT_SECRET = process.env.JWT_SECRET \|\| "super_secret_dev_key_12345";/, imports);

const validationLogic = `router.post("/validate-license", validateLimiter, async (req: any, res: any) => {
  const { key, deviceId } = req.body;
  if (!key) return res.status(400).json({ status: "invalid", message: "Key required" });
  if (!deviceId) return res.status(400).json({ status: "invalid", message: "Device ID required" });

  const { data: license, error } = await supabase.from('licenses').select('*').eq('key', key).single();

  if (error || !license) {
    return res.json({ status: "invalid" });
  }

  if (Date.now() > license.expiresAt) {
    return res.json({ status: "expired", expiresAt: license.expiresAt });
  }

  const registeredDevices = license.registeredDevices || [];
  
  if (!registeredDevices.includes(deviceId)) {
    if (registeredDevices.length >= (license.maxDevices || 1)) {
      return res.json({ status: "device_limit_reached", message: "Maximum device limit reached" });
    }
    registeredDevices.push(deviceId);
    
    await supabase.from('licenses').update({ registeredDevices }).eq('id', license.id);
  }

  try {
    const hmacToken = await generateDeviceBoundToken(key, deviceId);
    return res.json({ status: "active", expiresAt: license.expiresAt, token: hmacToken });
  } catch (error: any) {
    console.error("Token generation error:", error);
    return res.status(500).json({ status: "error", message: "Server error during validation" });
  }
});
`;

code = code.replace(/router\.post\("\/validate-license"[\s\S]*?\}\);\n\}\);\n/m, validationLogic + '\n');
code = code.replace(/router\.post\("\/validate-license"[\s\S]*?\}\);\n\}\);\n/m, validationLogic + '\n');
// Wait, I should just replace the whole file because there are a few routes.
