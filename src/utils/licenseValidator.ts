export async function generateDeviceBoundToken(licenseKey: string, deviceId: string): Promise<string> {
  const encoder = new TextEncoder();
  const keyMaterial = encoder.encode(licenseKey);
  
  
  let c = typeof crypto !== 'undefined' ? crypto : null;
  if (!c && typeof globalThis !== 'undefined' && globalThis.crypto) {
    c = globalThis.crypto;
  }
  if (!c || !c.subtle) {
    if (typeof require !== 'undefined') {
      try {
        c = require('crypto').webcrypto;
      } catch(e) {}
    }
  }
  
  if (!c || !c.subtle) {
    throw new Error("Crypto API not available in this environment.");
  }

  const cryptoKey = await c.subtle.importKey(

    "raw",
    keyMaterial,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );

  const data = encoder.encode(deviceId);
  const signature = await c.subtle.sign("HMAC", cryptoKey, data);

  const hashArray = Array.from(new Uint8Array(signature));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  
  return hashHex;
}

export async function verifyDeviceBinding(licenseKey: string, deviceId: string, providedToken: string): Promise<boolean> {
  try {
    const expectedToken = await generateDeviceBoundToken(licenseKey, deviceId);
    return expectedToken === providedToken;
  } catch (error) {
    console.error("Error verifying device binding:", error);
    return false;
  }
}
