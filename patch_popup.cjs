const fs = require('fs');
let code = fs.readFileSync('src/extension-source.ts', 'utf8');

const popupSaveReplace = `  saveBtn.addEventListener('click', async () => {
    const key = licenseInput.value.trim();
    if (!key) return;

    saveBtn.textContent = 'Validating...';
    try {
      const deviceId = await getDeviceId();
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);
      
      let res;
      try {
        res = await fetch(backendUrl + '/api/validate-license', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, deviceId }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);
      } catch(err) {
        if (err.name === 'AbortError') {
          throw new Error("Server timeout: The validation server took too long to respond.");
        } else {
          throw new Error("Network error: Unable to reach the validation server.");
        }
      }

      if (!res.ok) {
        throw new Error("Network error: Server returned " + res.status);
      }

      const result = await res.json();
      
      let finalStatus = result.status;
      if (finalStatus === 'expired') {
        finalStatus = 'invalid';
      }
      
      if (finalStatus === 'invalid') {
        statusEl.textContent = 'Invalid key: The license key does not exist or has expired.';
        statusEl.className = 'status-text invalid';
        dot.className = 'status-dot invalid';
        saveBtn.textContent = 'Activate License';
        return;
      }

      await chrome.storage.local.set({
        licenseKey: key,
        licenseStatus: finalStatus,
        expiresAt: result.expiresAt || null,
        hmacToken: result.token || null
      });

      updateUI(finalStatus, result.expiresAt);
      
      // Notify background to update badge
      chrome.runtime.sendMessage({ type: "CHECK_LICENSE" });
    } catch (err) {
      console.error(err);
      statusEl.textContent = err.message || 'Error validating license';
      statusEl.className = 'status-text invalid';
      dot.className = 'status-dot invalid';
    } finally {
      if (statusEl.textContent.includes('Error') || statusEl.textContent.includes('Invalid')) {
        saveBtn.textContent = 'Activate License';
      } else {
        saveBtn.textContent = 'Activate License';
      }
    }
  });`;

code = code.replace(/saveBtn\.addEventListener\('click', async \(\) => \{[\s\S]*?\}\);\n\}\);/, popupSaveReplace + '\n});');

fs.writeFileSync('src/extension-source.ts', code);
console.log("popupJs patched");
