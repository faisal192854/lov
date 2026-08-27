const fs = require('fs');
let code = fs.readFileSync('src/extension-source.ts', 'utf8');

const newIsolated = `export const isolatedContentScript = \`
// Isolated world content script
let isActive = false;
let expiresAt = null;

function notifyMainWorld() {
  window.postMessage({ type: 'ZC_LICENSE_STATE', isActive, expiresAt }, '*');
}

chrome.storage.local.get(['licenseStatus', 'expiresAt', 'extensionEnabled']).then(data => {
  const now = Date.now();
  expiresAt = data.expiresAt || null;
  
  if (data.extensionEnabled === false) {
    isActive = false;
    console.warn("Zero-Credit Extension: Toggled OFF by user.");
  } else if (data.licenseStatus === 'active') {
    if (data.expiresAt && now > data.expiresAt) {
      chrome.storage.local.set({ licenseStatus: 'invalid' });
      chrome.runtime.sendMessage({ type: "CHECK_LICENSE" });
      isActive = false;
    } else {
      isActive = true;
    }
  } else {
    isActive = false;
  }
  
  if (isActive) {
    // Inject the main world script
    const script = document.createElement('script');
    script.src = chrome.runtime.getURL('main_world.js');
    script.dataset.zcActive = "true";
    script.dataset.zcExpiresAt = expiresAt ? expiresAt.toString() : "";
    script.id = "zc-main-script";
    (document.head || document.documentElement).appendChild(script);
    script.onload = () => {
      script.remove();
      notifyMainWorld();
    };
  } else {
    console.warn("Zero-Credit Extension: License is not active or has expired. Features disabled.");
  }
});

// Update if changed dynamically
chrome.storage.onChanged.addListener((changes) => {
  if (changes.licenseStatus || changes.extensionEnabled || changes.expiresAt) {
    chrome.storage.local.get(['licenseStatus', 'expiresAt', 'extensionEnabled']).then(data => {
      const now = Date.now();
      expiresAt = data.expiresAt || null;
      if (data.extensionEnabled === false || data.licenseStatus !== 'active' || (data.expiresAt && now > data.expiresAt)) {
        isActive = false;
      } else {
        isActive = true;
      }
      notifyMainWorld();
    });
  }
});

// Also run a local timer to detect expiration instantly without reload
setInterval(() => {
  if (isActive && expiresAt && Date.now() > expiresAt) {
    isActive = false;
    chrome.storage.local.set({ licenseStatus: 'invalid' });
    chrome.runtime.sendMessage({ type: "CHECK_LICENSE" });
    notifyMainWorld();
    console.warn("Zero-Credit Extension: License just expired! Disabled instantly.");
  }
}, 1000);
\`;`;

const newMain = `export const mainWorldScript = \`// ============================================================
// ZERO-CREDIT CONSOLE SCRIPT v4.3 — Main World payload
// ============================================================
(function() {
    const scriptTag = document.getElementById('zc-main-script');
    let _isLicenseActive = scriptTag ? scriptTag.dataset.zcActive === "true" : true;
    let _expiresAt = scriptTag && scriptTag.dataset.zcExpiresAt ? parseInt(scriptTag.dataset.zcExpiresAt) : null;

    window.addEventListener('message', (event) => {
        if (event.source !== window || !event.data || event.data.type !== 'ZC_LICENSE_STATE') return;
        _isLicenseActive = event.data.isActive;
        _expiresAt = event.data.expiresAt;
        if (!_isLicenseActive) {
            console.warn("Zero-Credit Console Script: Operations disabled (License Expired or Inactive).");
        } else {
            console.log("Zero-Credit Console Script: License verified and active.");
        }
    });

    const _fetch = window.fetch;

    function extractProjectId(str) {
        if (!str) return null;
        const match = str.match(/\\\\/projects\\\\/([a-f0-9\\\\-]{36})/i);
        return match ? match[1] : null;
    }

    window.fetch = async function(input, init) {
        // STRICT REAL-TIME LICENSE ENFORCEMENT
        if (!_isLicenseActive || (_expiresAt && Date.now() > _expiresAt)) {
            // Bypass logic entirely
            return _fetch.apply(this, arguments);
        }

        let url = '';`;

code = code.replace(/export const isolatedContentScript = `[\s\S]*?`;\n\nexport const mainWorldScript = `[\s\S]*?let url = '';/, 
  newIsolated + '\n\n' + newMain);

fs.writeFileSync('src/extension-source.ts', code);
console.log("Patched successfully");
