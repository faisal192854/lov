const fs = require('fs');
let code = fs.readFileSync('src/extension-source.ts', 'utf8');

const newIsolated = `export const isolatedContentScript = \`
// Isolated world content script
let isActive = false;
let expiresAt = null;
let hasInjected = false;

function notifyMainWorld() {
  window.postMessage({ type: 'ZC_LICENSE_STATE', isActive, expiresAt }, '*');
}

function injectMainScript() {
  if (hasInjected) return;
  hasInjected = true;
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
  
  // ALWAYS inject the main script so it can intercept if activated later? 
  // No, the user might want it fully disabled. Let's inject if it's active.
  if (isActive) {
    injectMainScript();
  } else {
    // If not active initially, we still inject it so that the fetch wrapper is ready?
    // Wait, if we don't inject it initially, the user clicks "Activate", we inject it.
    // That means it wraps window.fetch AFTER the page has already loaded. 
    // This is mostly fine, but some apps save window.fetch.
    // Actually, it's safer to ALWAYS inject it initially in a disabled state, 
    // so it can wrap fetch early, and just act as a pass-through until activated!
    injectMainScript();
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
        if (!hasInjected) injectMainScript();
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

code = code.replace(/export const isolatedContentScript = `[\s\S]*?setInterval\(\(\) => \{[\s\S]*?\}, 1000\);\n\`;/, 
  newIsolated);

code = code.replace(/v4\.3/g, 'v4.4');

fs.writeFileSync('src/extension-source.ts', code);
console.log("Patched successfully");
