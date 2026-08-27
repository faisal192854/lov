const fs = require('fs');
let code = fs.readFileSync('src/components/AdminDashboard.tsx', 'utf8');

code = code.replace(/setLicenses\(licenses\.filter\(l => l\.id !== id\)\);/, `
      const updatedLicenses = licenses.filter(l => l.id !== id);
      setLicenses(updatedLicenses);
      localStorage.setItem('zc_licenses', JSON.stringify(updatedLicenses));
`);

fs.writeFileSync('src/components/AdminDashboard.tsx', code);
console.log("Delete patched successfully");
