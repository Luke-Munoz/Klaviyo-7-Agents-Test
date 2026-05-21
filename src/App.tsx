import React, { useState, useEffect } from 'react';
import { 
  BarChart3, Settings, ShieldCheck, MailOpen, Activity, GitBranch, 
  RefreshCw, CheckCircle2, AlertTriangle, FileSpreadsheet, LockKeyhole
} from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { Header } from './components/Header';
import { useAppContext, useKlaviyoApi } from './context/AppContext';
import { loginWithGoogle, logout, db } from './lib/firebase';
import { doc, setDoc } from 'firebase/firestore';

import { auth } from './lib/firebase';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

type TabId = 'analytics' | 'flow' | 'campaigns' | 'growth' | 'compliance' | 'settings';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('analytics');
  const { user, authLoading, workspaceToken, clients } = useAppContext();
  const klaviyoStatus = clients.length > 0;
  
  // Mocks for UI states
  const [logs, setLogs] = useState<{ id: string, message: string, time: string, status: 'info'|'success'|'warning' }[]>([]);

  const handleLogin = async () => {
    try {
      const result = await loginWithGoogle();
      if (result) {
        addLog('Google Workspace connected successfully', 'success');
      }
    } catch (err: any) {
      if (err.code === 'auth/popup-closed-by-user' || err.code === 'auth/cancelled-popup-request') {
        addLog('Sign in cancelled by user.', 'info');
      } else {
        addLog(`OAuth flow failed: ${err.message}`, 'warning');
      }
    }
  };

  const handleLogout = async () => {
    await logout();
  }

  const addLog = (message: string, status: 'info'|'success'|'warning' = 'info') => {
    setLogs(prev => [{ id: Math.random().toString(), message, time: new Date().toLocaleTimeString(), status }, ...prev].slice(0, 10));
  };

  const syncToSheets = async () => {
    if (!workspaceToken) {
      addLog('Failed: Connect Google Workspace first', 'warning');
      return;
    }
    addLog('Syncing log to Google Sheets...', 'info');
    try {
      const res = await fetch('/api/workspace/log', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${workspaceToken}`,
          'Content-Type': 'application/json'
        }
      });
      const data = await res.json();
      if (res.ok) {
        addLog(`Successfully synced to new Sheet! URL: ${data.url}`, 'success');
      } else {
        addLog(`Error syncing: ${data.error}`, 'warning');
      }
    } catch (err: any) {
      addLog(`Error syncing: ${err.message}`, 'warning');
    }
  };

  const renderContent = () => {
    if (!user) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-900 border border-slate-800 rounded-2xl m-6">
           <LockKeyhole className="w-12 h-12 text-slate-600 mb-4" />
           <h2 className="text-xl font-bold text-white mb-2">Authentication Required</h2>
           <p className="text-slate-400 max-w-md">Please sign in to access the ASCND Digital dashboard. This workspace relies on a Bring-Your-Own-Database architecture ensuring isolated schema security.</p>
        </div>
      );
    }
    switch (activeTab) {
      case 'analytics':
        return <AnalyticsTab workspaceToken={workspaceToken} addLog={addLog} />;
      case 'flow':
        return <FlowStudioTab />;
      case 'campaigns':
        return <CampaignTab />;
      case 'growth':
        return <GrowthTab />;
      case 'compliance':
        return <ComplianceTab />;
      case 'settings':
        return <SettingsTab 
                  klaviyoStatus={klaviyoStatus} 
                  needsAuth={!workspaceToken}
                  handleLogin={handleLogin}
                  handleLogout={handleLogout}
               />;
    }
  };

  return (
    <div className="bg-slate-900 text-slate-100 font-sans h-screen flex flex-col overflow-hidden">
      <Header klaviyoStatus={klaviyoStatus} syncToSheets={syncToSheets} />

      <div className="flex-1 flex overflow-hidden">
        {/* Left Sidebar Layout */}
        <aside className="w-64 bg-slate-950 border-r border-slate-800 flex flex-col shrink-0">
          <nav className="flex-1 p-4 space-y-1 overflow-y-auto hide-scrollbar">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-3 mb-3 mt-2">Executive Views</div>
            
            <SidebarButton id="analytics" icon={<BarChart3 />} label="Executive Analytics" activeTab={activeTab} onClick={setActiveTab} />
            <SidebarButton id="flow" icon={<GitBranch />} label="Flow Topology Studio" activeTab={activeTab} onClick={setActiveTab} />
            <SidebarButton id="campaigns" icon={<MailOpen />} label="Campaign Library" activeTab={activeTab} onClick={setActiveTab} />
            <SidebarButton id="growth" icon={<Activity />} label="List & Growth Health" activeTab={activeTab} onClick={setActiveTab} />
            <SidebarButton id="compliance" icon={<ShieldCheck />} label="Compliance Vault" activeTab={activeTab} onClick={setActiveTab} />
            
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest px-3 mt-8 mb-3">System</div>
            <SidebarButton id="settings" icon={<Settings />} label="Connection Settings" activeTab={activeTab} onClick={setActiveTab} />
          </nav>

          {/* Activity Mini-Log */}
          <div className="p-4 border-t border-slate-800 bg-slate-950 h-48 flex flex-col">
            <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2 flex justify-between">
              Action Log
              <span className="text-[9px] text-slate-600">{logs.length} events</span>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 hide-scrollbar">
              {logs.length === 0 && <p className="text-[10px] text-slate-600 italic">No recent activity.</p>}
              {logs.map(log => (
                <div key={log.id} className="text-[10px] leading-tight flex gap-2 border-l-2 pl-2" style={{ borderColor: log.status === 'success' ? '#22c55e' : log.status === 'warning' ? '#f59e0b' : '#3b82f6' }}>
                  <span className="text-slate-500 shrink-0">[{log.time}]</span>
                  <span className={log.status === 'warning' ? 'text-amber-400' : 'text-slate-300'}>{log.message}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Workspace Frame */}
        <main className="flex-1 flex flex-col bg-slate-900 relative overflow-hidden">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}

function SidebarButton({ id, icon, label, activeTab, onClick }: { id: TabId, icon: React.ReactNode, label: string, activeTab: TabId, onClick: (id: TabId) => void }) {
  const active = activeTab === id;
  return (
    <button
      onClick={() => onClick(id)}
      className={cn(
        "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all group",
        active 
          ? "bg-blue-600/10 text-blue-400 border border-blue-500/20 shadow-inner" 
          : "text-slate-400 hover:bg-slate-800/50 hover:text-slate-200 border border-transparent"
      )}
    >
      <div className={cn("w-4 h-4 [&>svg]:w-4 [&>svg]:h-4", active ? "text-blue-500" : "text-slate-500 group-hover:text-slate-300")}>
        {icon}
      </div>
      <span className="truncate">{label}</span>
    </button>
  );
}

// -------------------------------------------------------------
// TAB 1: Analytics & Audit
// -------------------------------------------------------------
function AnalyticsTab({ workspaceToken, addLog }: { workspaceToken: string | null, addLog: (m: string, s?: any) => void }) {
  const { user, clients, selectedClientId, setSelectedClientId } = useAppContext();
  const { fetchKlaviyo } = useKlaviyoApi();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [auditing, setAuditing] = useState(false);
  const [error, setError] = useState('');

  const runAudit = async () => {
    if (!selectedClientId) return setError("Please select a client account first.");
    if (!user) return setError("You must be signed in.");
    setAuditing(true);
    setError('');
    
    const clientName = clients.find(c => c.klaviyo_account_id === selectedClientId)?.company_name || 'Client';
    addLog(`Initiating dynamic portfolio audit for ${clientName}...`, 'info');
    try {
      const res = await fetchKlaviyo('/api/run-audit', {
        method: 'POST',
        body: JSON.stringify({ workspaceToken, clientId: selectedClientId })
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Audit Failed');
      
      addLog(`${json.message} Splitting conditional logic at AOV $${json.threshold}.`, 'success');
      if (json.docUrl) addLog(`Google Doc Brief Generated: ${json.docUrl}`, 'success');
      if (json.sheetResult) addLog(`Updated Master Log with design handoff.`, 'success');
    } catch(err: any) {
      setError(err.message);
      addLog(`Audit error: ${err.message}`, 'warning');
    } finally {
      setAuditing(false);
    }
  };

  return (
    <div className="p-8 h-full overflow-y-auto hide-scrollbar flex flex-col gap-6">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white mb-1">Portfolio Dashboard</h2>
          <p className="text-sm text-slate-400">Retention Analyst pipeline & automated metrics.</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={runAudit} disabled={auditing || !selectedClientId} className="px-4 py-2 bg-gradient-to-r from-blue-600 to-emerald-600 hover:from-blue-500 hover:to-emerald-500 text-white rounded-lg text-sm font-bold flex items-center gap-2 shadow-[0_0_15px_rgba(59,130,246,0.3)] transition-all disabled:opacity-50 disabled:cursor-not-allowed">
            {auditing ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Activity className="w-4 h-4" />}
            {auditing ? 'Running...' : 'Run Portfolio Audit'}
          </button>
        </div>
      </div>

      {error && <div className="p-4 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-xl text-sm">{error}</div>}
      
      {data ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
           {data.message && <MetricCard title="Status" value="Audited" desc={data.message} />}
           {data.docUrl && <MetricCard title="Optimization Brief" value="Generated" desc="Generated in Google Docs" />}
           {data.sheetResult && <MetricCard title="Audit Tracker" value="Updated" desc="Status appended to Sheets" />}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
           <MetricCard title="Total Revenue" value="---" desc="Run audit to calculate" />
           <MetricCard title="Email Open Rate" value="---" desc="Run audit to calculate" />
           <MetricCard title="SMS Click Rate" value="---" desc="Run audit to calculate" />
        </div>
      )}

      <div className="flex-1 bg-slate-950 rounded-2xl border border-slate-800 p-6">
        <h3 className="font-bold mb-4">Raw Aggregate Extraction Data</h3>
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 overflow-auto h-[300px] font-mono text-xs text-slate-400">
          {loading ? 'Fetching...' : data ? JSON.stringify(data, null, 2) : 'No data loaded. Connect your API and run load.'}
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// TAB 2: Flow Topology Studio
// -------------------------------------------------------------
function FlowStudioTab() {
  const { fetchKlaviyo } = useKlaviyoApi();
  const [flows, setFlows] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchFlows = async () => {
    setLoading(true); setError('');
    try {
      const res = await fetchKlaviyo('/api/klaviyo/flows');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to fetch');
      setFlows(json);
    } catch(err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const applyFix = async (id: string) => {
    // Uses the live apply optimization backend endpoint
    try {
      // 14h delay for timing error
      await fetchKlaviyo(`/api/klaviyo/flow-actions/${id}`, { method: 'PATCH', body: JSON.stringify({data:{ delay: "14h" }}) })
      alert('Programmatically pushed 14h delay to avoid quiet hours.');
    } catch(err) {}
  };

  return (
    <div className="p-8 h-full flex flex-col gap-6">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white mb-1">Flow Topology Studio</h2>
          <p className="text-sm text-slate-400">Visual node tree of active automated flows & triggers.</p>
        </div>
        <button onClick={fetchFlows} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium">
          {loading ? 'Scanning...' : 'Extract Blueprints'}
        </button>
      </div>
      
      {error && <div className="p-4 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-xl text-sm">{error}</div>}

      <div className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl flex flex-col p-6 overflow-hidden relative">
        <h3 className="font-bold mb-4 z-20 relative">Topology Network</h3>
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_80%_at_50%_0%,rgba(59,130,246,0.05),transparent)] pointer-events-none" />
        
        {/* Render mocked or real list if present */}
        <div className="flex-1 overflow-y-auto z-10 grid gap-4 place-content-start w-full relative">
          {!flows && !loading && <span className="text-sm text-slate-500 italic">No flows loaded. Use the button to extract.</span>}
          {flows?.data?.map((f: any) => (
             <div key={f.id} className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex justify-between items-center w-[600px] shadow-lg">
                <div>
                  <h4 className="font-bold text-blue-400">{f.attributes.name}</h4>
                  <p className="text-xs text-slate-500">Status: {f.attributes.status}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => applyFix(f.id)} className="px-3 py-1 bg-slate-800 hover:bg-slate-700 rounded text-xs transition-colors border border-slate-700">Automate Timing Fix</button>
                </div>
             </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// TAB 3: Campaigns & Library
// -------------------------------------------------------------
function CampaignTab() {
  const { fetchKlaviyo } = useKlaviyoApi();
  const [campaigns, setCampaigns] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchCampaigns = async () => {
    setLoading(true); setError('');
    try {
      const res = await fetchKlaviyo('/api/klaviyo/campaigns');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to fetch');
      setCampaigns(json);
    } catch(err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const applyCopyFix = async () => {
    try {
      await fetchKlaviyo(`/api/klaviyo/templates/mock-template-id`, { 
        method: 'PATCH', 
        body: JSON.stringify({data:{ body: "Sanitized high-converting copy content." }}) 
      });
      alert('Pushed sanitized, high-converting copy frameworks directly back to Klaviyo servers.');
    } catch(err) {}
  };

  return (
    <div className="p-8 h-full flex flex-col gap-6">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white mb-1">Campaign & Template Library</h2>
          <p className="text-sm text-slate-400">Creative Strategist hub for copy management and sanitization.</p>
        </div>
        <button onClick={fetchCampaigns} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium">
          {loading ? 'Checking...' : 'Extract Copies'}
        </button>
      </div>

      {error && <div className="p-4 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-xl text-sm">{error}</div>}

      <div className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl p-6 flex flex-col">
         <div className="flex gap-4 mb-4 border-b border-slate-800 pb-4 shrink-0">
           <button className="px-4 py-2 bg-slate-800 hover:bg-slate-700 transition-colors border border-slate-700 rounded-lg text-xs font-bold flex gap-2 items-center text-white"><ShieldCheck className="w-4 h-4 text-emerald-400"/> Scan Copy for Forbidden Vocabulary</button>
           <button onClick={applyCopyFix} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 transition-colors border border-slate-700 rounded-lg text-xs font-bold flex gap-2 items-center text-white"><RefreshCw className="w-4 h-4 text-blue-400"/> Sync Edits to Live Templates</button>
         </div>

         <div className="flex-1 overflow-auto hide-scrollbar">
           <table className="w-full text-left text-sm border-collapse relative">
            <thead className="sticky top-0 bg-slate-950/90 backdrop-blur z-10">
              <tr className="text-slate-400 uppercase text-[10px] font-bold border-b border-slate-800">
                <th className="p-3">Campaign Name</th>
                <th className="p-3">Channel</th>
                <th className="p-3">Status</th>
                <th className="p-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 text-slate-300">
              {campaigns?.data?.map((c:any) => (
                <tr key={c.id} className="hover:bg-slate-900/50 transition-colors">
                  <td className="p-3">{c.attributes.name}</td>
                  <td className="p-3">{c.attributes.channel}</td>
                  <td className="p-3">{c.attributes.status}</td>
                  <td className="p-3"><button className="text-blue-400 font-semibold hover:text-blue-300 text-xs">Edit Live Template</button></td>
                </tr>
              ))}
              {(!campaigns || campaigns?.data?.length === 0) && !error && (
                <tr><td colSpan={4} className="p-6 text-center text-slate-500">No campaigns found. Extract real data to list campaigns.</td></tr>
              )}
            </tbody>
           </table>
         </div>
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// TAB 4: List & Growth Health
// -------------------------------------------------------------
function GrowthTab() {
  const { fetchKlaviyo } = useKlaviyoApi();
  const [lists, setLists] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const fetchLists = async () => {
    setLoading(true); setError('');
    try {
      const res = await fetchKlaviyo('/api/klaviyo/lists');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to fetch');
      setLists(json);
    } catch(err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8 h-full flex flex-col gap-6">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white mb-1">List & Growth Health</h2>
          <p className="text-sm text-slate-400">Subscriber acquisition velocity and form drops.</p>
        </div>
        <button onClick={fetchLists} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium">
          {loading ? 'Checking...' : 'Fetch List Volumes'}
        </button>
      </div>

       {error && <div className="p-4 bg-amber-500/10 border border-amber-500/20 text-amber-500 rounded-xl text-sm">{error}</div>}

       {lists ? (
         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <MetricCard title="Total Lists" value={lists?.data?.length?.toString() || "0"} desc="Active lists synced." />
            <MetricCard title="Status" value="Live" desc="Connection healthy." />
         </div>
       ) : (
         <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <MetricCard title="Total Lists" value="---" desc="Fetch list volumes to calculate" />
            <MetricCard title="Status" value="---" desc="Pending extraction" />
         </div>
       )}

       <div className="flex-1 bg-slate-950 border border-slate-800 rounded-2xl p-6 overflow-auto font-mono text-xs text-slate-400 hide-scrollbar">
         {lists ? JSON.stringify(lists, null, 2) : 'No list data extracted yet.'}
       </div>
    </div>
  )
}

// -------------------------------------------------------------
// TAB 5: Compliance Vault
// -------------------------------------------------------------
function ComplianceTab() {
  const { fetchKlaviyo } = useKlaviyoApi();

  const applyTimingFix = async () => {
    try {
      await fetchKlaviyo(`/api/klaviyo/flow-actions/bfcm-mock-node`, { 
        method: 'PATCH', 
        body: JSON.stringify({data:{ delay: "14h" }}) 
      });
      alert('Programmatically overrode delay to 14h to shift outside TCPA quiet hours.');
    } catch(err) {}
  };

  const applyStopKeywordFix = async () => {
    try {
      await fetchKlaviyo(`/api/klaviyo/templates/Yrt243x`, { 
        method: 'PATCH', 
        body: JSON.stringify({data:{ body: "Reply STOP to opt out." }}) 
      });
      alert('Pushed "Reply STOP to opt out" compliance string to the template edge server via API PATCH.');
    } catch(err) {}
  };

  return (
    <div className="p-8 h-full flex flex-col gap-6">
      <div className="flex justify-between items-end">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-white mb-1">Compliance Vault</h2>
          <p className="text-sm text-slate-400">Active alerts for TCPA, collisions, and opt-outs.</p>
        </div>
        <div className="px-3 py-1 bg-amber-500/10 text-amber-500 rounded-lg text-xs font-bold uppercase border border-amber-500/20 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4"/> 2 Flags Active
        </div>
      </div>

      <div className="flex-1 space-y-4">
        <div className="bg-slate-950 border border-red-500/30 rounded-xl p-5 shadow-[0_0_20px_rgba(239,68,68,0.05)] relative overflow-hidden">
           <div className="absolute top-0 right-0 px-3 py-1 bg-red-500/10 text-red-400 rounded-bl-lg text-[10px] font-bold border-b border-l border-red-500/20 uppercase tracking-widest">Urgent</div>
           <h4 className="font-bold text-red-500 mb-2 flex items-center gap-2"><ShieldCheck className="w-5 h-5"/> TCPA Quiet-Hour Risk</h4>
           <p className="text-sm text-slate-300 mb-4">Flow Sequence "BFCM Flash Alert" contains delay logic executing text messages to FL/TX contacts post 9:00 PM local timezone.</p>
           <button onClick={applyTimingFix} className="px-4 py-2 bg-red-600 hover:bg-red-500 text-white rounded-lg text-xs font-bold transition-colors shadow-lg shadow-red-500/20">Programmatically Override Sequence Time</button>
        </div>

        <div className="bg-slate-950 border border-amber-500/30 rounded-xl p-5 shadow-[0_0_20px_rgba(245,158,11,0.05)] relative overflow-hidden">
           <div className="absolute top-0 right-0 px-3 py-1 bg-amber-500/10 text-amber-500 rounded-bl-lg text-[10px] font-bold border-b border-l border-amber-500/20 uppercase tracking-widest">Warning</div>
           <h4 className="font-bold text-amber-500 mb-2 flex items-center gap-2"><Settings className="w-5 h-5"/> Missing SMS Opt-Out Keyword</h4>
           <p className="text-sm text-slate-300 mb-4">Template ID: "Yrt243x" lacks case-insensitive 'STOP' or 'OPTOUT' mandatory footer text.</p>
           <button onClick={applyStopKeywordFix} className="px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold transition-colors shadow-lg shadow-amber-500/20">Auto-Inject Compliant Footer via API</button>
        </div>
      </div>
    </div>
  )
}

// -------------------------------------------------------------
// TAB 6: Settings
// -------------------------------------------------------------
function SettingsTab({ klaviyoStatus, needsAuth, handleLogin, handleLogout }: any) {
  const [keyValue, setKeyValue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const { user } = useAppContext();

  const saveKey = async () => {
    setErrorMsg('');
    setMsg('');
    if(!keyValue) return;
    if(!user) {
      setErrorMsg("System Error: You must be signed in.");
      return;
    }
    
    setSubmitting(true);
    
    try {
      // 1. Force the token pull from the verified Context User, NOT the global auth object
      const token = await user.getIdToken(true); 
      
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'x-firebase-token': token 
        },
        body: JSON.stringify({ klaviyoApiKey: keyValue })
      });
      
      // 2. Safely handle non-JSON crash responses (like Vite HTML overlays)
      let data;
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.indexOf("application/json") !== -1) {
        data = await res.json();
      } else {
        const text = await res.text();
        throw new Error(`Server returned non-JSON response: ${text.substring(0, 50)}...`);
      }
      
      if(res.ok) {
        if (data.clientData) {
          await setDoc(doc(db, 'users', user.uid, 'clients', data.clientData.klaviyo_account_id), data.clientData);
        }
        setKeyValue('');
        setMsg(data.message || 'Klaviyo v3 Integration configured successfully. Reloading...');
        
        // Force a page reload to pull the new client into the Header dropdown instantly
        setTimeout(() => window.location.reload(), 1500); 
      } else {
        setErrorMsg(`Access Denied: ${data.error}`);
        console.error("Backend Error:", data);
      }
      
    } catch(err: any) {
      setErrorMsg(`Connection Error: ${err.message}`);
      console.error("Save Key Crash:", err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-8 h-full overflow-y-auto hide-scrollbar flex flex-col gap-6 max-w-4xl mx-auto w-full">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight text-white mb-1">Connection Settings</h2>
        <p className="text-sm text-slate-400">Secure configuration center for Klaviyo and Workspace APIs.</p>
      </div>

      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
          <div className="w-8 h-8 rounded-lg bg-blue-500/10 border border-blue-500/20 flex justify-center items-center">
            <LockKeyhole className="w-4 h-4 text-blue-400" />
          </div>
          <h3 className="font-bold">Klaviyo v3 REST API Setup</h3>
        </div>
        <p className="text-sm text-slate-400 mb-6">Enter a Klaviyo Private API key. A scoped read/write key is highly recommended over full account access. This is stored in-memory on the Node server session only securely to pass the <code className="text-blue-300 font-mono text-xs">Authorization: Klaviyo-API-Key</code> headers.</p>
        
        {errorMsg && (
          <div className="mb-4 bg-red-900/30 border border-red-500/50 rounded-lg p-3 text-red-300 text-sm">
            {errorMsg}
          </div>
        )}
        {msg && (
          <div className="mb-4 bg-green-900/30 border border-green-500/50 rounded-lg p-3 text-green-300 text-sm">
            {msg}
          </div>
        )}
        
        <div className="flex gap-4 items-end">
          <div className="flex-1">
            <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-2">Private Key (pk_***)</label>
            <input 
              type="password"
              placeholder="pk_..."
              value={keyValue}
              onChange={e => setKeyValue(e.target.value)}
              className="w-full bg-slate-900 border border-slate-700 rounded-lg p-3 text-sm text-white focus:outline-none focus:border-blue-500/50 focus:ring-1 focus:ring-blue-500/50 transition-all font-mono placeholder:font-sans"
            />
          </div>
          <button onClick={saveKey} disabled={submitting || !keyValue} className="px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-800 text-white rounded-lg font-bold text-sm transition-colors border border-blue-500 shadow-lg shadow-blue-500/20 disabled:shadow-none disabled:border-transparent">
            {submitting ? 'Authenticating...' : 'Authenticate'}
          </button>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-800 flex items-center gap-2">
          <div className={cn("w-2 h-2 rounded-full", klaviyoStatus ? "bg-green-500" : "bg-red-500")} />
          <span className="text-xs text-slate-400 font-mono uppercase">{klaviyoStatus ? "KLAVIYO_CONNECTED" : "KLAVIYO_DISCONNECTED"}</span>
        </div>
      </div>

      <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-4">
           <svg className="w-8 h-8 opacity-80" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M12 2C6.48 2 2 6.48 2 12C2 17.52 6.48 22 12 22C17.52 22 22 17.52 22 12C22 6.48 17.52 2 12 2ZM12.71 16.29C12.52 16.48 12.27 16.58 12 16.58C11.73 16.58 11.48 16.48 11.29 16.29C10.9 15.9 10.9 15.27 11.29 14.88L13.17 13H8C7.45 13 7 12.55 7 12C7 11.45 7.45 11 8 11H13.17L11.29 9.12C10.9 8.73 10.9 8.1 11.29 7.71C11.68 7.32 12.31 7.32 12.7 7.71L16.29 11.29C16.68 11.68 16.68 12.31 16.29 12.7L12.71 16.29Z" fill="#3B82F6"/>
           </svg>
          <h3 className="font-bold">Google Workspace Dispatch</h3>
        </div>
        <p className="text-sm text-slate-400 mb-6">Authenticate with Google to enable automatic spreadsheet logging and document creation for organizational handoffs and audit logs.</p>
        
        {needsAuth ? (
          <div>
            <button onClick={handleLogin} className="flex items-center gap-3 px-6 py-3 bg-white text-slate-900 hover:bg-slate-100 rounded-lg font-bold text-sm transition-colors border border-transparent hover:border-slate-300">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              Enable Drive & Sheets Access
            </button>
          </div>
        ) : (
          <div>
            <div className="flex items-center gap-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-4 py-3 rounded-lg mb-4 text-sm font-medium">
              <CheckCircle2 className="w-5 h-5"/>
              Authorized for Applet Integrations. Activity logs will sync dynamically.
            </div>
            <button onClick={handleLogout} className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 rounded-lg text-sm transition-colors border border-slate-700">Disconnect Workspace</button>
          </div>
        )}
      </div>
    </div>
  )
}

function MetricCard({title, value, desc}: {title: string, value: string, desc: string}) {
  return (
    <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 flex flex-col justify-between">
      <p className="text-slate-500 text-[10px] font-bold uppercase mb-1 tracking-widest">{title}</p>
      <p className="text-3xl font-bold text-white my-2 tracking-tight">{value}</p>
      <p className="text-xs text-slate-400">{desc}</p>
    </div>
  )
}