const fs = require('fs');
let code = fs.readFileSync('src/components/AdminDashboard.tsx', 'utf8');

const newFetch = `
  const fetchLicenses = async () => {
    try {
      // 1. Get from local storage
      let localLicenses = [];
      try {
        const stored = localStorage.getItem('zc_licenses');
        if (stored) localLicenses = JSON.parse(stored);
      } catch(e) {}
      
      // 2. Sync to backend
      let backendLicenses = [];
      if (localLicenses.length > 0) {
        const syncRes = await fetch('/api/admin/sync-licenses', {
          method: 'POST',
          headers: { 
            'Content-Type': 'application/json',
            Authorization: \`Bearer \${token}\`
          },
          body: JSON.stringify({ licenses: localLicenses })
        });
        if (syncRes.ok) {
          const syncData = await syncRes.json();
          backendLicenses = syncData.dbLicenses || [];
        }
      }
      
      // 3. Fetch from backend if sync didn't already return it
      if (backendLicenses.length === 0) {
        const res = await fetch('/api/admin/licenses', {
          headers: { Authorization: \`Bearer \${token}\` }
        });
        if (res.ok) {
          backendLicenses = await res.json();
        } else if (res.status === 401) {
          localStorage.removeItem('adminToken');
          navigate('/admin');
          return;
        }
      }
      
      // Merge local and backend (backend is source of truth after sync)
      // Save merged back to local storage
      const finalLicenses = backendLicenses.length > 0 ? backendLicenses : localLicenses;
      setLicenses(finalLicenses);
      localStorage.setItem('zc_licenses', JSON.stringify(finalLicenses));
      
    } catch (err) {
      console.error(err);
      // Fallback to local storage if network fails
      const stored = localStorage.getItem('zc_licenses');
      if (stored) setLicenses(JSON.parse(stored));
    } finally {
      setLoading(false);
    }
  };
`;

code = code.replace(/const fetchLicenses = async \(\) => \{[\s\S]*?setLoading\(false\);\s*\}\s*\};\s*/, newFetch);

const generateSearch = /setLicenses\(\[\.\.\.licenses, newLicense\]\);/;
code = code.replace(generateSearch, `
        const updatedLicenses = [...licenses, newLicense];
        setLicenses(updatedLicenses);
        localStorage.setItem('zc_licenses', JSON.stringify(updatedLicenses));
`);

const deleteSearch = /setLicenses\(licenses\.filter\(\(l\) => l\.id !== id\)\);/;
code = code.replace(deleteSearch, `
        const updatedLicenses = licenses.filter((l) => l.id !== id);
        setLicenses(updatedLicenses);
        localStorage.setItem('zc_licenses', JSON.stringify(updatedLicenses));
`);

fs.writeFileSync('src/components/AdminDashboard.tsx', code);
console.log("Dashboard patched successfully");
