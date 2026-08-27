const fs = require('fs');
let code = fs.readFileSync('src/components/AdminDashboard.tsx', 'utf8');

// Add Copy icon to lucide-react import
code = code.replace(/import \{ Shield, Plus, Trash2, KeyRound, LogOut, Clock, Loader2 \} from 'lucide-react';/, "import { Shield, Plus, Trash2, KeyRound, LogOut, Clock, Loader2, Copy } from 'lucide-react';");

const searchStr = `                    <div 
                      className="font-mono text-lg text-emerald-400 font-bold mb-1 cursor-pointer hover:text-emerald-300"
                      onClick={() => copyToClipboard(license.key)}
                      title="Click to copy"
                    >
                      {license.key}
                    </div>`;

const replaceStr = `                    <div className="flex items-center gap-2 mb-1">
                      <div className="font-mono text-lg text-emerald-400 font-bold">
                        {license.key}
                      </div>
                      <button
                        onClick={() => copyToClipboard(license.key)}
                        className="p-1.5 text-slate-400 hover:text-emerald-400 hover:bg-emerald-400/10 rounded-lg transition-colors"
                        title="Copy to clipboard"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>`;

if (code.includes('title="Click to copy"')) {
    code = code.replace(searchStr, replaceStr);
    fs.writeFileSync('src/components/AdminDashboard.tsx', code);
    console.log("Patched successfully");
} else {
    console.error("String not found");
}

