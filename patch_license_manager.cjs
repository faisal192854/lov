const fs = require('fs');
let code = fs.readFileSync('src/App.tsx', 'utf8');

const newLicenseManager = `const LicenseManager = () => {
  const [key, setKey] = useState('');
  const [status, setStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
      chrome.storage.local.get(['licenseKey'], (data) => {
        if (data.licenseKey) {
          setKey(data.licenseKey);
        }
      });
    }
  }, []);

  const handleSave = async () => {
    if (typeof chrome === 'undefined' || !chrome.storage) {
      alert("Extension environment not detected.");
      return;
    }

    setStatus('saving');
    setErrorMessage('');

    try {
      const data = await chrome.storage.local.get(['deviceId']);
      let deviceId = data.deviceId;
      if (!deviceId) {
        deviceId = 'DEV-' + Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
        await chrome.storage.local.set({ deviceId });
      }

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000);

      let res;
      try {
        const backendUrl = window.location.origin;
        res = await fetch(\`\${backendUrl}/api/validate-license\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, deviceId }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);
      } catch (err: any) {
        if (err.name === 'AbortError') {
          setErrorMessage('Server timeout: The validation server took too long to respond. Please try again.');
        } else {
          setErrorMessage('Network error: Unable to reach the validation server. Check your connection.');
        }
        setStatus('error');
        return;
      }

      if (!res.ok) {
        setErrorMessage('Network error: Validation server returned ' + res.status);
        setStatus('error');
        return;
      }

      const result = await res.json();
      let finalStatus = result.status;
      if (finalStatus === 'expired') finalStatus = 'invalid';

      if (finalStatus === 'invalid') {
        setErrorMessage('Invalid key: The license key provided does not exist or has expired.');
        setStatus('error');
        return;
      } else if (finalStatus === 'device_limit_reached') {
        setErrorMessage('Device limit reached: This license key is active on the maximum number of devices.');
        setStatus('error');
        return;
      }

      await chrome.storage.local.set({ 
        licenseKey: key,
        licenseStatus: finalStatus,
        expiresAt: result.expiresAt || null,
        hmacToken: result.token || null
      });

      chrome.runtime.sendMessage({ type: 'CHECK_LICENSE' });
      setStatus('success');
      setTimeout(() => setStatus('idle'), 3000);

    } catch (e) {
      console.error(e);
      setErrorMessage('An unexpected error occurred during validation.');
      setStatus('error');
    }
  };

  if (typeof chrome === 'undefined' || !chrome.storage) {
    return null;
  }

  return (
    <div className="max-w-md mx-auto mt-10 bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-md">
      <h3 className="text-lg font-semibold text-white mb-4 text-left flex items-center gap-2">
        <Shield className="w-5 h-5 text-emerald-400" />
        Manage Extension License
      </h3>
      <div className="flex flex-col sm:flex-row gap-3">
        <input 
          type="text"
          value={key}
          onChange={(e) => setKey(e.target.value)}
          placeholder="Enter License Key..."
          className="flex-1 bg-black/50 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
        />
        <button 
          onClick={handleSave}
          disabled={status === 'saving' || !key}
          className="bg-emerald-500 hover:bg-emerald-400 text-black px-6 py-3 rounded-xl font-bold transition-all disabled:opacity-50 active:scale-95 whitespace-nowrap"
        >
          {status === 'saving' ? 'Validating...' : status === 'success' ? 'Activated' : 'Activate'}
        </button>
      </div>
      {status === 'success' && (
        <p className="text-emerald-400 text-sm mt-3 text-left">Key validated and activated successfully!</p>
      )}
      {status === 'error' && (
        <p className="text-red-400 text-sm mt-3 text-left">{errorMessage || 'Failed to save key. Try again.'}</p>
      )}
    </div>
  );
};`;

code = code.replace(/const LicenseManager = \(\) => \{[\s\S]*?\};\n\nconst generateExtensionIcon/, newLicenseManager + '\n\nconst generateExtensionIcon');

fs.writeFileSync('src/App.tsx', code);
console.log("App.tsx patched");
