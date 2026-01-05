
import React, { useState, useMemo, useEffect } from 'react';
import { 
  LayoutGrid, 
  Search, 
  X as XIcon, 
  History,
  Archive,
  Trash2,
  Wifi,
  Database,
  ShieldCheck,
  RefreshCw,
  Copy,
  CheckCircle,
  RotateCcw,
  Loader2,
  AlertOctagon,
  FolderSync,
  Edit2,
  Calendar,
  Power,
  Mail,
  SendHorizontal,
  Layout,
  ToggleLeft,
  ToggleRight,
  AlertCircle,
  FileSpreadsheet,
  Zap,
  ChevronDown
} from 'lucide-react';
import { SavedReport, DisputeRecord, EmailConfig } from '../types';
import { DisputeCard } from './DisputeCard';
import { 
  getCloudConfig, 
  saveCloudConfig, 
  testConnection, 
  getEmailConfig, 
  saveEmailConfig 
} from '../services/storageService';
import { 
  getDriveConfig, 
  saveDriveConfig, 
  getBridgeScriptCode 
} from '../services/googleDriveService';

interface HistorySidebarProps {
  isOpen: boolean;
  toggleSidebar: () => void;
  reports: SavedReport[];
  currentReportId: string | null;
  onLoad: (report: SavedReport) => void;
  onDelete: (id: string, permanent?: boolean) => void;
  onRestoreReport: (id: string) => void;
  onRename: (id: string, newName: string) => void;
  onClearAll: () => void;
  canRestore?: boolean;
  onRestore?: () => void;
  onTriggerDriveSync?: () => void;
  onCardClick?: (record: DisputeRecord) => void;
  onLogout?: () => void;
}

export const HistorySidebar: React.FC<HistorySidebarProps> = ({
  isOpen,
  toggleSidebar,
  reports,
  onClearAll,
  onTriggerDriveSync,
  onRestore,
  canRestore,
  onLoad,
  onDelete,
  onRestoreReport,
  onRename,
  onCardClick,
  onLogout,
  currentReportId
}) => {
  const [sidebarMode, setSidebarMode] = useState<'reports' | 'all-records' | 'bin'>('reports');
  const [searchTerm, setSearchTerm] = useState('');
  const [showCloudSettings, setShowCloudSettings] = useState(false);
  const [showDriveSettings, setShowDriveSettings] = useState(false);
  const [showEmailSettings, setShowEmailSettings] = useState(false);
  const [showBlueprint, setShowBlueprint] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');

  // Config States
  const [emailServiceId, setEmailServiceId] = useState('');
  const [emailTemplateId, setEmailTemplateId] = useState('');
  const [emailPublicKey, setEmailPublicKey] = useState('');
  const [isEmailEnabled, setIsEmailEnabled] = useState(false);

  const [dbUrl, setDbUrl] = useState('');
  const [dbKey, setDbKey] = useState('');
  const [isDbEnabled, setIsDbEnabled] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<{success: boolean, message: string} | null>(null);

  const [opayoBridgeUrl, setOpayoBridgeUrl] = useState('');
  const [opayoFolderName, setOpayoFolderName] = useState('opayo_exports');
  const [batchBridgeUrl, setBatchBridgeUrl] = useState('');
  const [batchFolderName, setBatchFolderName] = useState('new_chargebacks');
  const [autoProcess, setAutoProcess] = useState(true);
  const [activeWatcherTab, setActiveWatcherTab] = useState<'opayo' | 'batch'>('opayo');
  const [scriptCopied, setScriptCopied] = useState(false);

  useEffect(() => {
    const cloudConfig = getCloudConfig();
    if (cloudConfig) {
      setDbUrl(cloudConfig.url);
      setDbKey(cloudConfig.key);
      setIsDbEnabled(cloudConfig.enabled);
    }
    const emailConfig = getEmailConfig();
    setEmailServiceId(emailConfig.serviceId);
    setEmailTemplateId(emailConfig.templateId);
    setEmailPublicKey(emailConfig.publicKey);
    setIsEmailEnabled(emailConfig.enabled);

    const driveConfig = getDriveConfig();
    setOpayoBridgeUrl(driveConfig.opayoBridgeUrl || '');
    setOpayoFolderName(driveConfig.opayoFolderName || 'opayo_exports');
    setBatchBridgeUrl(driveConfig.batchBridgeUrl || '');
    setBatchFolderName(driveConfig.batchFolderName || 'new_chargebacks');
    setAutoProcess(driveConfig.autoProcess !== false);
  }, [showCloudSettings, showDriveSettings, showEmailSettings]);

  const handleConnectSupabase = async () => {
    if (!dbUrl || !dbKey) return;
    setIsTesting(true);
    setTestResult(null);
    saveCloudConfig({ url: dbUrl.trim(), key: dbKey.trim(), tableName: 'disputes', enabled: true });
    const result = await testConnection();
    setIsTesting(false);
    setTestResult(result);
    if (result.success) {
      setIsDbEnabled(true);
      setTimeout(() => setShowCloudSettings(false), 1500);
    }
  };

  const handleSaveEmail = () => {
    saveEmailConfig({
      serviceId: emailServiceId.trim(),
      templateId: emailTemplateId.trim(),
      publicKey: emailPublicKey.trim(),
      enabled: isEmailEnabled
    });
    setShowEmailSettings(false);
  };

  const handleSaveDrive = () => {
    const current = getDriveConfig();
    saveDriveConfig({ 
      ...current,
      opayoBridgeUrl: opayoBridgeUrl.trim(),
      opayoFolderName: opayoFolderName,
      batchBridgeUrl: batchBridgeUrl.trim(),
      batchFolderName: batchFolderName,
      autoSync: true,
      autoProcess: autoProcess
    });
    if (onTriggerDriveSync) onTriggerDriveSync();
    setShowDriveSettings(false);
  };

  const activeReports = useMemo(() => reports.filter(r => !r.isDeleted), [reports]);
  const deletedReports = useMemo(() => reports.filter(r => r.isDeleted), [reports]);
  const filteredHistory = useMemo(() => {
    const source = sidebarMode === 'bin' ? deletedReports : activeReports;
    const records = source.flatMap(report => 
      report.anomalies.map(record => ({
        ...record,
        importDate: new Date(report.timestamp).toLocaleString(),
        sourceReport: report.name,
        reportId: report.id, // CRITICAL: Ensure reportId is attached for persistence
        _ts: report.timestamp 
      }))
    ).sort((a, b) => (b._ts || 0) - (a._ts || 0));
    
    if (!searchTerm) return records;
    const lowerSearch = searchTerm.toLowerCase();
    return records.filter(r => 
      r.caseReference.toLowerCase().includes(lowerSearch) || 
      r.merchant.toLowerCase().includes(lowerSearch) ||
      (r.bookingStatus && r.bookingStatus.toLowerCase().includes(lowerSearch))
    );
  }, [activeReports, deletedReports, sidebarMode, searchTerm]);

  return (
    <>
      <div className="fixed top-0 left-0 h-full w-20 bg-white border-r border-gray-200 flex flex-col items-center py-8 z-50 shadow-sm">
        <div className="mb-10">
          <div className="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg">
            <LayoutGrid size={24} />
          </div>
        </div>

        <div className="flex flex-col gap-6 items-center">
          <button onClick={() => { setSidebarMode('reports'); if(!isOpen) toggleSidebar(); }} className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all ${isOpen && sidebarMode !== 'bin' ? 'bg-indigo-100 text-indigo-700' : 'text-slate-400 hover:bg-slate-50'}`} title="Archives">
            <History size={24} />
          </button>
          <button onClick={() => { setShowDriveSettings(!showDriveSettings); setShowCloudSettings(false); setShowEmailSettings(false); }} className={`w-12 h-12 flex items-center justify-center rounded-xl transition-all border-2 relative ${(opayoBridgeUrl || batchBridgeUrl) ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg' : 'text-slate-400 border-transparent hover:bg-slate-50'}`} title="Folder Watcher">
            <FolderSync size={24} />
            {(opayoBridgeUrl || batchBridgeUrl) && <span className="absolute top-1 right-1 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white"></span>}
          </button>
          <button onClick={() => { setShowEmailSettings(!showEmailSettings); setShowCloudSettings(false); setShowDriveSettings(false); }} className={`w-12 h-12 flex items-center justify-center rounded-xl transition-all border-2 relative ${isEmailEnabled ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg' : 'text-slate-400 border-transparent hover:bg-slate-50'}`} title="MFA Dispatcher">
            <Mail size={24} />
            {isEmailEnabled && <span className="absolute top-1 right-1 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white"></span>}
          </button>
          <button onClick={() => { setShowCloudSettings(!showCloudSettings); setShowDriveSettings(false); setShowEmailSettings(false); }} className={`w-12 h-12 flex items-center justify-center rounded-xl transition-all border-2 relative ${isDbEnabled ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg' : 'text-slate-400 border-transparent hover:bg-slate-50'}`} title="Cloud Database">
            <Wifi size={24} />
            {isDbEnabled && <span className="absolute top-1 right-1 w-3 h-3 bg-emerald-500 rounded-full border-2 border-white"></span>}
          </button>
          <button onClick={() => { setSidebarMode('bin'); if(!isOpen) toggleSidebar(); }} className={`w-12 h-12 flex items-center justify-center rounded-xl transition-all ${isOpen && sidebarMode === 'bin' ? 'bg-red-100 text-red-600' : 'text-slate-400 hover:bg-red-50 hover:text-red-500'}`} title="Bin / Trash">
            <Trash2 size={24} />
          </button>
        </div>

        <div className="mt-auto flex flex-col gap-6 mb-8 items-center">
           {canRestore && (
             <button onClick={onRestore} className="w-10 h-10 flex items-center justify-center rounded-lg text-emerald-600 hover:bg-emerald-50">
               <RotateCcw size={20} />
             </button>
           )}
           <button onClick={() => { if(confirm("Permanently clear ALL records?")) onClearAll(); }} className="w-12 h-12 flex items-center justify-center rounded-xl transition-all text-slate-300 hover:text-red-600 hover:bg-red-50" title="System Clear">
             <AlertOctagon size={24} />
           </button>
           {onLogout && (
             <button onClick={onLogout} className="w-12 h-12 flex items-center justify-center rounded-xl transition-all text-slate-300 hover:text-white hover:bg-red-600" title="Logout">
               <Power size={24} />
             </button>
           )}
        </div>
      </div>

      {showEmailSettings && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/70 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border-2 border-slate-200 overflow-hidden animate-bounce-in overflow-y-auto max-h-[90vh]">
            <div className="p-8">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-emerald-50 rounded-xl text-emerald-700"><Mail size={24} /></div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">Email Dispatcher</h2>
                </div>
                <button onClick={() => setShowEmailSettings(false)} className="text-slate-400 hover:text-slate-900 p-2 rounded-full hover:bg-slate-50"><XIcon size={28}/></button>
              </div>
              
              <div className="space-y-6">
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex gap-3">
                   <AlertCircle size={20} className="text-amber-600 shrink-0" />
                   <div>
                      <p className="text-[10px] font-black text-amber-900 uppercase tracking-widest mb-1">Configuration Required</p>
                      <p className="text-[10px] font-bold text-amber-800 leading-relaxed">Enter your EmailJS credentials to enable production MFA. Ensure "Send on behalf" is checked in EmailJS settings.</p>
                   </div>
                </div>

                <button 
                  onClick={() => setShowBlueprint(!showBlueprint)}
                  className="w-full py-3 px-4 bg-indigo-50 border border-indigo-100 text-indigo-700 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-indigo-100 transition-colors"
                >
                  <Layout size={14} /> {showBlueprint ? 'Hide Blueprint' : 'Show Blueprint Map'}
                </button>

                {showBlueprint && (
                  <div className="bg-slate-900 rounded-2xl p-6 space-y-6 animate-fade-in border border-indigo-500/30">
                     <div className="space-y-4">
                        <div className="space-y-2">
                          <p className="text-[10px] font-bold text-slate-400">1. Email Template Body:</p>
                          <div className="bg-slate-800 p-3 rounded-lg text-xs font-mono text-emerald-400 leading-relaxed select-all">
                            Your portal code is: {"{{code}}"}<br/>
                            Requested at: {"{{timestamp}}"}
                          </div>
                        </div>
                        <div className="space-y-2">
                          <p className="text-[10px] font-bold text-slate-400">2. Recipient Settings:</p>
                          <div className="bg-slate-800 p-3 rounded-lg text-xs font-mono text-emerald-400 select-all">
                            To Email: {"{{to_email}}"}
                          </div>
                        </div>
                     </div>
                  </div>
                )}

                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Service ID</label>
                    <input type="text" placeholder="service_xxxxxx" value={emailServiceId} onChange={e => setEmailServiceId(e.target.value)} className="w-full px-4 py-4 bg-slate-50 border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:border-emerald-600 outline-none" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Template ID</label>
                    <input type="text" placeholder="template_xxxxxx" value={emailTemplateId} onChange={e => setEmailTemplateId(e.target.value)} className="w-full px-4 py-4 bg-slate-50 border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:border-emerald-600 outline-none" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Public Key</label>
                    <input type="text" placeholder="Public Key" value={emailPublicKey} onChange={e => setEmailPublicKey(e.target.value)} className="w-full px-4 py-4 bg-slate-50 border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:border-emerald-600 outline-none" />
                  </div>
                </div>

                <div className="flex items-center justify-between p-4 bg-slate-50 border-2 border-slate-200 rounded-xl cursor-pointer" onClick={() => setIsEmailEnabled(!isEmailEnabled)}>
                   <div className="flex items-center gap-3">
                      <SendHorizontal size={18} className={isEmailEnabled ? "text-emerald-500" : "text-slate-400"} />
                      <div>
                        <p className="text-xs font-black uppercase tracking-widest text-slate-900">Real Email MFA</p>
                        <p className="text-[10px] font-bold text-slate-500">Enable actual code dispatch</p>
                      </div>
                   </div>
                   {isEmailEnabled ? <ToggleRight className="text-emerald-600" size={32} /> : <ToggleLeft className="text-slate-300" size={32} />}
                </div>

                <button onClick={handleSaveEmail} className="w-full py-5 bg-emerald-600 text-white rounded-xl font-black text-sm uppercase tracking-widest flex items-center justify-center gap-3 shadow-xl hover:bg-emerald-700 transition-all">
                   <ShieldCheck size={20} /> Save Configuration
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCloudSettings && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/70 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border-2 border-slate-200 overflow-hidden animate-bounce-in">
            <div className="p-8">
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-indigo-50 rounded-xl text-indigo-700"><Database size={24} /></div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">Cloud Database</h2>
                </div>
                <button onClick={() => setShowCloudSettings(false)} className="text-slate-400 hover:text-slate-900 p-2 rounded-full hover:bg-slate-50"><XIcon size={28}/></button>
              </div>
              <div className="space-y-6">
                <input type="text" placeholder="Project URL" value={dbUrl} onChange={e => setDbUrl(e.target.value)} className="w-full px-4 py-4 bg-white border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:border-indigo-600 outline-none" />
                <input type="password" placeholder="API Key" value={dbKey} onChange={e => setDbKey(e.target.value)} className="w-full px-4 py-4 bg-white border-2 border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-900 focus:border-indigo-600 outline-none" />
                <button onClick={handleConnectSupabase} disabled={isTesting} className="w-full py-5 bg-indigo-600 text-white rounded-xl font-black text-sm uppercase tracking-widest flex items-center justify-center gap-3">
                  {isTesting ? <RefreshCw size={24} className="animate-spin" /> : <Wifi size={24} />} Connect
                </button>
                {testResult && (
                  <div className={`p-4 rounded-xl border-2 font-bold text-sm ${testResult.success ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-red-50 border-red-200 text-red-900'}`}>
                    {testResult.message}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      
      {showDriveSettings && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/70 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border-2 border-slate-200 overflow-hidden animate-bounce-in">
            <div className="p-8 pb-0">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-indigo-600 text-white rounded-xl"><FolderSync size={24} /></div>
                  <h2 className="text-2xl font-black text-slate-900 tracking-tight">Folder Watchers</h2>
                </div>
                <button onClick={() => setShowDriveSettings(false)} className="text-slate-400 hover:text-slate-900 p-2 rounded-full hover:bg-slate-50"><XIcon size={28}/></button>
              </div>

              <div className="flex gap-2 p-1 bg-slate-100 rounded-xl mb-8">
                 <button onClick={() => setActiveWatcherTab('opayo')} className={`flex-1 py-3 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${activeWatcherTab === 'opayo' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500'}`}>Opayo Context</button>
                 <button onClick={() => setActiveWatcherTab('batch')} className={`flex-1 py-3 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${activeWatcherTab === 'batch' ? 'bg-white shadow-sm text-indigo-600' : 'text-slate-500'}`}>New Batches</button>
              </div>
            </div>

            <div className="p-8 pt-0 space-y-6">
              {activeWatcherTab === 'opayo' ? (
                <div className="space-y-4 animate-fade-in">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest block ml-1">FOLDER NAME</label>
                    <input type="text" value={opayoFolderName} onChange={e => setOpayoFolderName(e.target.value)} className="w-full px-4 py-4 bg-slate-50 border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:border-indigo-600 outline-none" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest block ml-1">BRIDGE URL</label>
                    <input type="text" placeholder="https://script.google.com/..." value={opayoBridgeUrl} onChange={e => setOpayoBridgeUrl(e.target.value)} className="w-full px-4 py-4 bg-slate-50 border-2 border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-900 focus:border-indigo-600 outline-none" />
                  </div>
                </div>
              ) : (
                <div className="space-y-4 animate-fade-in">
                  <div className="flex items-center justify-between p-4 bg-slate-50 border-2 border-slate-200 rounded-xl cursor-pointer" onClick={() => setAutoProcess(!autoProcess)}>
                     <div className="flex items-center gap-3">
                        <Zap size={18} className={autoProcess ? "text-emerald-500" : "text-slate-400"} />
                        <div>
                          <p className="text-xs font-black uppercase tracking-widest text-slate-900">Auto-Analyze</p>
                          <p className="text-[10px] font-bold text-slate-500">Compare automatically on sync</p>
                        </div>
                     </div>
                     {autoProcess ? <ToggleRight className="text-indigo-600" size={32} /> : <ToggleLeft className="text-slate-300" size={32} />}
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest block ml-1">FOLDER NAME</label>
                    <input type="text" value={batchFolderName} onChange={e => setBatchFolderName(e.target.value)} className="w-full px-4 py-4 bg-slate-50 border-2 border-slate-200 rounded-xl text-sm font-bold text-slate-900 focus:border-emerald-600 outline-none" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-900 uppercase tracking-widest block ml-1">BRIDGE URL</label>
                    <input type="text" placeholder="https://script.google.com/..." value={batchBridgeUrl} onChange={e => setBatchBridgeUrl(e.target.value)} className="w-full px-4 py-4 bg-slate-50 border-2 border-slate-200 rounded-xl text-sm font-mono font-bold text-slate-900 focus:border-indigo-600 outline-none" />
                  </div>
                </div>
              )}

              <div className="flex gap-4 pt-4 border-t border-slate-100">
                <button 
                  onClick={() => { 
                    navigator.clipboard.writeText(getBridgeScriptCode(activeWatcherTab === 'opayo' ? opayoFolderName : batchFolderName)); 
                    setScriptCopied(true); 
                    setTimeout(() => setScriptCopied(false), 2000); 
                  }} 
                  className="flex-1 py-4 text-xs font-black uppercase tracking-widest bg-white border-2 border-slate-200 text-slate-700 rounded-xl hover:bg-slate-50 flex items-center justify-center gap-2"
                >
                  {scriptCopied ? <CheckCircle size={20} className="text-emerald-500" /> : <Copy size={20} />}
                  {scriptCopied ? 'Copied' : 'Get Script'}
                </button>
                <button onClick={handleSaveDrive} className="flex-[1.5] py-4 bg-indigo-600 text-white rounded-xl font-black text-xs uppercase tracking-widest hover:bg-indigo-700 shadow-xl transition-all">Enable Sync</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isOpen && (
        <div className="fixed inset-0 left-20 z-40 bg-slate-50 animate-fade-in overflow-hidden flex flex-col">
          <div className="h-20 bg-white border-b border-gray-200 px-8 flex items-center justify-between shrink-0 sticky top-0 z-50">
            <div className="flex items-center gap-5">
              <div className={`p-2.5 rounded-xl border ${sidebarMode === 'bin' ? 'bg-red-50 text-red-600 border-red-100' : 'bg-indigo-50 text-indigo-600 border-indigo-100'}`}>
                {sidebarMode === 'bin' ? <Trash2 size={24} /> : <Archive size={24} />}
              </div>
              <div>
                <h1 className="text-xl font-black text-slate-900 tracking-tight">{sidebarMode === 'bin' ? 'Bin / Trash' : 'Archive Explorer'}</h1>
                <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em]">
                  {sidebarMode === 'reports' ? `${activeReports.length} Sessions` : sidebarMode === 'bin' ? `${deletedReports.length} Items` : `${filteredHistory.length} Records`}
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-4">
              <div className="flex gap-1 p-1 bg-slate-100 rounded-lg mr-4">
                <button onClick={() => setSidebarMode('reports')} className={`px-4 py-2 rounded-md text-[10px] font-black uppercase tracking-widest transition-all ${sidebarMode === 'reports' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>Sessions</button>
                <button onClick={() => setSidebarMode('all-records')} className={`px-4 py-2 rounded-md text-[10px] font-black uppercase tracking-widest transition-all ${sidebarMode === 'all-records' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}>Records</button>
                <button onClick={() => setSidebarMode('bin')} className={`px-4 py-2 rounded-md text-[10px] font-black uppercase tracking-widest transition-all ${sidebarMode === 'bin' ? 'bg-red-50 text-red-600 shadow-sm' : 'text-slate-400 hover:text-red-600'}`}>Bin</button>
              </div>
              <div className="relative">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-300" size={16}/>
                <input type="text" placeholder="Search archive..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-11 pr-6 py-3 bg-slate-100 border-2 border-transparent rounded-xl text-sm font-bold text-slate-900 w-80 outline-none focus:bg-white focus:border-indigo-500 transition-all shadow-sm" />
              </div>
              <button onClick={toggleSidebar} className="bg-slate-100 p-2.5 rounded-xl text-slate-600 hover:bg-slate-200"><XIcon size={24} /></button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-10 bg-slate-50/50">
             <div className="max-w-[1700px] mx-auto">
                {sidebarMode === 'all-records' ? (
                   <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-8 animate-fade-in">
                     {filteredHistory.map((record, i) => (
                       <DisputeCard key={i} record={record} isCloudActive={isDbEnabled} onClick={() => onCardClick?.(record)} />
                     ))}
                   </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 animate-fade-in">
                    {(sidebarMode === 'reports' ? activeReports : deletedReports).map(report => (
                      <div 
                        key={report.id} 
                        className={`p-6 rounded-2xl border transition-all cursor-pointer flex flex-col ${currentReportId === report.id ? 'bg-indigo-600 border-indigo-600 text-white shadow-xl shadow-indigo-200' : 'bg-white border-slate-100 hover:border-indigo-200'}`} 
                        onClick={() => onLoad(report)}
                      >
                        <div className="flex justify-between items-start mb-4">
                           <div className="flex flex-col flex-1 pr-4">
                             <div className="flex items-center gap-2 mb-1">
                               {sidebarMode === 'bin' ? <Trash2 size={16} className="text-red-400"/> : <Calendar size={16} className={currentReportId === report.id ? 'text-white/60' : 'text-slate-400'}/>}
                               <span className={`text-[10px] font-black uppercase tracking-widest ${currentReportId === report.id ? 'text-white/60' : 'text-slate-400'}`}>{new Date(report.timestamp).toLocaleDateString()}</span>
                             </div>
                             {editingId === report.id ? (
                               <input 
                                 autoFocus 
                                 value={editName} 
                                 onClick={e => e.stopPropagation()} 
                                 onChange={e => setEditName(e.target.value)} 
                                 onBlur={() => setEditingId(null)}
                                 onKeyDown={e => { 
                                   if(e.key === 'Enter'){ onRename(report.id, editName); setEditingId(null); } 
                                   if(e.key === 'Escape') setEditingId(null);
                                 }} 
                                 className={`w-full bg-transparent border-b outline-none text-sm font-bold ${currentReportId === report.id ? 'text-white border-white/50' : 'text-slate-900 border-indigo-500'}`} 
                               />
                             ) : (
                               <h3 className="font-black text-lg truncate leading-tight">{report.name}</h3>
                             )}
                           </div>
                           <div className="flex gap-2 shrink-0">
                              {sidebarMode === 'bin' ? (
                                <>
                                  <button onClick={(e) => { e.stopPropagation(); onRestoreReport(report.id); }} className="p-2 bg-emerald-50 text-emerald-600 rounded-lg hover:bg-emerald-600 hover:text-white transition-all shadow-sm border border-emerald-100"><RotateCcw size={16}/></button>
                                  <button onClick={(e) => { e.stopPropagation(); if(confirm("Permanently delete this session?")) onDelete(report.id, true); }} className="p-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-600 hover:text-white transition-all shadow-sm border border-red-100"><Trash2 size={16}/></button>
                                </>
                              ) : (
                                <>
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); setEditingId(report.id); setEditName(report.name); }} 
                                    className={`p-2 rounded-lg transition-all ${currentReportId === report.id ? 'hover:bg-white/20 text-white' : 'bg-slate-50 text-slate-500 hover:bg-indigo-100 hover:text-indigo-600 shadow-sm border border-slate-100'}`}
                                  >
                                    <Edit2 size={16}/>
                                  </button>
                                  <button 
                                    onClick={(e) => { e.stopPropagation(); onDelete(report.id); }} 
                                    className={`p-2 rounded-lg transition-all ${currentReportId === report.id ? 'hover:bg-white/20 text-white' : 'bg-slate-50 text-slate-500 hover:bg-red-100 hover:text-red-600 shadow-sm border border-slate-100'}`}
                                  >
                                    <Trash2 size={16}/>
                                  </button>
                                </>
                              )}
                           </div>
                        </div>
                        <div className="mt-auto pt-4 border-t border-slate-100 flex items-center justify-between">
                           <div className="flex items-center gap-2">
                             <ShieldCheck size={14} className={currentReportId === report.id ? 'text-white/60' : 'text-slate-300'}/>
                             <span className={`text-xs font-bold ${currentReportId === report.id ? 'text-white/80' : 'text-slate-500'}`}>{report.summaryStats.count} Cases</span>
                           </div>
                           <span className={`text-xs font-black ${currentReportId === report.id ? 'text-white' : 'text-slate-900'}`}>{report.summaryStats.totalValue.toLocaleString('en-GB', { style: 'currency', currency: 'GBP' })}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
             </div>
          </div>
        </div>
      )}
    </>
  );
};
