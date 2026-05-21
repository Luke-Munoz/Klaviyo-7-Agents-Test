import React from 'react';
import { FileSpreadsheet, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { loginWithGoogle, logout } from '../lib/firebase';

interface HeaderProps {
  klaviyoStatus: boolean;
  syncToSheets: () => void;
}

export function Header({ klaviyoStatus, syncToSheets }: HeaderProps) {
  const { user, clients, selectedClientId, setSelectedClientId, workspaceToken } = useAppContext();

    const [isLoggingIn, setIsLoggingIn] = React.useState(false);

    const handleLogin = async () => {
      try {
        setIsLoggingIn(true);
        await loginWithGoogle();
      } catch (err: any) {
        if (err.code === 'auth/cancelled-popup-request' || err.code === 'auth/popup-closed-by-user') {
          console.log('Login popup was closed by the user.');
          return;
        }
        console.error("Login failed:", err);
      } finally {
        setIsLoggingIn(false);
      }
    };

  return (
    <header className="h-16 bg-slate-950 border-b border-slate-800 flex items-center justify-between px-6 shrink-0 z-50">
      <div className="flex items-center gap-4">
        <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center font-bold text-white shadow-lg shadow-blue-900/20">ASC</div>
        <div className="flex items-baseline gap-3">
          <h1 className="font-bold text-lg tracking-tight text-white">ASCND DIGITAL</h1>
          <p className="text-[10px] text-slate-500 font-mono uppercase tracking-widest hidden sm:block">Lifecycle Retention & Audit</p>
        </div>
      </div>
      
      <div className="flex items-center gap-4">
        {user ? (
          <>
            {/* Active Client Dropdown */}
            {clients.length > 0 ? (
              <select 
                value={selectedClientId} 
                onChange={e => setSelectedClientId(e.target.value)}
                className="bg-slate-900 border border-slate-700 text-slate-200 text-sm rounded-lg focus:ring-blue-500 focus:border-blue-500 block p-2 outline-none"
              >
                {clients.map(c => (
                  <option key={c.klaviyo_account_id} value={c.klaviyo_account_id}>
                    {c.company_name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs text-slate-500 pr-2">No active clients</span>
            )}

            {/* Status indicators */}
            {klaviyoStatus && workspaceToken ? (
               <div className="flex items-center gap-2 px-3 py-1 bg-green-500/10 border border-green-500/20 rounded-full text-green-500 text-[10px] font-bold uppercase tracking-wider">
                 <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                 Systems Live
               </div>
             ) : klaviyoStatus ? (
               <div className="flex items-center gap-2 px-3 py-1 bg-blue-500/10 border border-blue-500/20 rounded-full text-blue-400 text-[10px] font-bold uppercase tracking-wider">
                 <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                 Klaviyo Connected
               </div>
             ) : workspaceToken ? (
               <div className="flex items-center gap-2 px-3 py-1 bg-blue-500/10 border border-blue-500/20 rounded-full text-blue-400 text-[10px] font-bold uppercase tracking-wider">
                 <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                 Workspace Connected
               </div>
             ) : (
               <div className="flex items-center gap-2 px-3 py-1 bg-amber-500/10 border border-amber-500/20 rounded-full text-amber-500 text-[10px] font-bold uppercase tracking-wider">
                 <AlertTriangle className="w-3 h-3" />
                 Not Connected
               </div>
            )}
            
            <button 
              onClick={syncToSheets}
              className="flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold transition-colors border border-slate-700"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              Sync to Sheets
            </button>
            <button 
              onClick={logout}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-xs font-semibold transition-colors border border-slate-700"
            >
              Sign Out
            </button>
          </>
        ) : (
          <button 
            onClick={handleLogin}
            disabled={isLoggingIn}
            className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-bold transition-colors shadow-[0_0_15px_rgba(59,130,246,0.5)] disabled:opacity-50"
          >
            {isLoggingIn ? 'Signing in...' : 'Sign In with Google'}
          </button>
        )}
      </div>
    </header>
  );
}
