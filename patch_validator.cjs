const fs = require('fs');
let code = fs.readFileSync('src/utils/licenseValidator.ts', 'utf8');
const newCrypto = `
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
`;
code = code.replace(/const cryptoKey = await crypto\.subtle\.importKey\(/, newCrypto);
code = code.replace(/await crypto\.subtle\.sign/g, 'await c.subtle.sign');

fs.writeFileSync('src/utils/licenseValidator.ts', code);
console.log("Patched validator");
