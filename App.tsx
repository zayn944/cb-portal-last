
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  ShieldCheck, HardDrive, Wifi, RefreshCw, Zap, X, Terminal, 
  Building2, Calendar, Tag, CreditCard, Plane, Mail as MailIcon, 
  Settings as SettingsIcon, Cloud, ShieldAlert, Clock, Fingerprint, Activity,
  ArrowRightLeft,
  CheckCircle2,
  AlertTriangle,
  Info,
  ChevronRight,
  ShieldOff,
  LockOpen,
  MapPin,
  FileText,
  User,
  Users,
  Hash,
  ArrowUpRight,
  Link as LinkIcon,
  DollarSign,
  ToggleLeft,
  ToggleRight,
  Shield,
  UserPlus,
  Trash2,
  MoreVertical,
  Circle,
  Ticket,
  Undo2,
  MonitorCheck,
  ChevronDown,
  Star,
  Loader2,
  Lock,
  Database,
  Banknote,
  MessageSquare,
  ShieldHalf,
  UserCheck
} from 'lucide-react';
import { DropZone } from './components/DropZone';
import { ResultTable } from './components/ResultTable';
import { DashboardStats } from './components/DashboardStats';
import { StatusBubble } from './components/StatusBubble';
import { HistorySidebar } from './components/HistorySidebar';
import { HistoryArchive } from './components/HistoryArchive';
import { parseFile, normalizeData, parseOpayoData, parsePenairData } from './utils/excel';
import { findAnomalies, crossReferenceOpayo, crossReferencePenair } from './utils/comparator';
import { 
  saveReport, getSavedReports, deleteReport, renameReport, clearAllReports, 
  getCloudConfig, subscribeToChanges, restoreReport, getEmailConfig, saveEmailConfig,
  listPortalUsers, createPortalUser, deletePortalUser, updatePortalUserStatus, trackUserLogin,
  updateReport, saveCloudConfig, testConnection, updatePortalUserRole
} from './services/storageService';
import { fetchDriveFile, getDriveConfig, saveDriveConfig } from './services/googleDriveService';
import { DisputeRecord, SavedReport, DriveConfig, EmailConfig, PortalUser, UserRole, CloudConfig } from './types';

declare var process: any;
const PORTAL_ACCESS_KEY = process.env.PORTAL_MASTER_KEY || "admin123"; 

type AuthStep = 'email' | 'mfa' | 'master-key';
type ViewMode = 'analysis' | 'archive';

const DropdownItem = ({ label, value, options, onChange, isMandatory, disabled, icon: LabelIcon }: any) => {
  const id = React.useId();
  return (
    <div className={`relative group ${disabled ? 'opacity-70' : ''}`}>
      <label htmlFor={id} className="text-[9px] font-black uppercase tracking-widest text-slate-500 block mb-1.5 ml-1 cursor-pointer flex items-center gap-1 group-focus-within:text-indigo-600 transition-colors">
        {LabelIcon && <LabelIcon size={10} className="mr-1 text-slate-400" />}
        {label}
        {isMandatory && <Star size={8} className="text-red-500 fill-red-500" />}
        {disabled && <Lock size={8} className="ml-1 text-slate-400" />}
      </label>
      <div className="relative flex items-center">
        <select 
          id={id}
          value={value || ""} 
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className={`w-full bg-slate-50 border-2 rounded-2xl px-5 py-4 text-xs font-bold text-slate-900 outline-none transition-all cursor-pointer shadow-sm pr-12 appearance-none -webkit-appearance-none relative z-10 ${disabled ? 'cursor-not-allowed bg-slate-100/50' : 'focus:border-indigo-600 focus:bg-white focus:ring-4 focus:ring-indigo-50/50'} ${!value && isMandatory ? 'border-red-100' : 'border-slate-200'}`}
          aria-label={label}
        >
          <option value="" disabled className="text-slate-400">Select status...</option>
          {options.map((opt: string) => (
            <option key={opt} value={opt} className="text-slate-900 font-bold bg-white">{opt}</option>
          ))}
        </select>
        <div className="absolute right-5 pointer-events-none text-slate-400 group-hover:text-indigo-600 z-20 transition-colors flex items-center justify-center">
          {disabled ? <Lock size={14} className="text-slate-300" /> : <ChevronDown size={18} />}
        </div>
      </div>
    </div>
  );
};

const DetailSection = ({ title, icon: Icon, colorClass, children }: any) => (
  <div className="flex flex-col gap-6">
    <div className="flex items-center gap-3 mb-2">
      <div className={`p-3 rounded-2xl ${colorClass?.replace('text-', 'bg-').replace('-600', '-50') || 'bg-slate-50'} ${colorClass || 'text-slate-600'} shadow-sm border border-current opacity-80`}>
        <Icon size={20} />
      </div>
      <h4 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">{title}</h4>
    </div>
    {children}
  </div>
);

function App() {
  const [currentUser, setCurrentUser] = useState<PortalUser | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [loginMethod, setLoginMethod] = useState<'MFA' | 'BYPASS' | null>(null);
  const [authStep, setAuthStep] = useState<AuthStep>('email');
  const [passwordInput, setPasswordInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [mfaInput, setMfaInput] = useState("");
  const [generatedCode, setGeneratedCode] = useState("");
  const [showVirtualInbox, setShowVirtualInbox] = useState(false);
  const [emailStatus, setEmailStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle');
  const [authError, setAuthError] = useState(false);
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [canBypass, setCanBypass] = useState(false);

  const [viewMode, setViewMode] = useState<ViewMode>('analysis');
  const [baseFile, setBaseFile] = useState<File | null>(null);
  const [newFile, setNewFile] = useState<File | null>(null);
  const [opayoFile, setOpayoFile] = useState<File | null>(null); 
  const [penairFile, setPenairFile] = useState<File | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [anomalies, setAnomalies] = useState<DisputeRecord[]>([]);
  const [hasCompared, setHasCompared] = useState(false);
  const [showNoChange, setShowNoChange] = useState(false);
  const [showSwapNotice, setShowSwapNotice] = useState(false);
  
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [savedReports, setSavedReports] = useState<SavedReport[]>([]);
  const [currentReportId, setCurrentReportId] = useState<string | null>(null);

  const [selectedRecord, setSelectedRecord] = useState<DisputeRecord | null>(null);

  const [driveConfig, setDriveConfig] = useState<DriveConfig>(getDriveConfig());
  const [emailConfig, setEmailConfig] = useState<EmailConfig>(getEmailConfig());
  const [cloudConfig, setCloudConfigState] = useState<CloudConfig>(getCloudConfig() || { url: '', key: '', tableName: 'disputes', enabled: false });
  const [showSyncSettings, setShowSyncSettings] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'cloud' | 'security' | 'users'>('cloud');
  const [isSyncing, setIsSyncing] = useState<{ [key: string]: boolean }>({});
  const [syncErrors, setSyncErrors] = useState<{ [key: string]: boolean }>({});

  const [portalUsers, setPortalUsers] = useState<PortalUser[]>([]);
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserRole, setNewUserRole] = useState<UserRole>("ANALYST");
  const [isAuthorizing, setIsAuthorizing] = useState(false);

  const pollingRef = useRef<boolean>(false);

  const effectiveRole = loginMethod === 'BYPASS' 
    ? 'ADMIN' 
    : (currentUser?.role || 'ANALYST');
  
  const canEditTicketing = effectiveRole === 'ADMIN' || effectiveRole === 'TICKETING';
  const canEditRefunds = effectiveRole === 'ADMIN' || effectiveRole === 'REFUNDS';

  const refundOptions = ['Fully Used', 'Partially Used', 'Open', 'Suspended', 'Refunded', 'Exchanged', 'Tkt Not Issued', 'Voided', 'TDNF', 'Partial Refund'];

  const loadHistory = useCallback(async () => {
    const reports = await getSavedReports(true);
    setSavedReports(reports);
    const config = getCloudConfig();
    if (config) setCloudConfigState(config);
    setEmailConfig(getEmailConfig());
    if (config?.enabled) {
      const users = await listPortalUsers();
      setPortalUsers(users);
    }
  }, []);

  useEffect(() => {
    const session = localStorage.getItem('portal_session');
    const storedUser = localStorage.getItem('portal_user');
    const storedMethod = localStorage.getItem('portal_login_method') as 'MFA' | 'BYPASS';
    
    if (session === btoa(PORTAL_ACCESS_KEY)) {
      setIsAuthenticated(true);
      setLoginMethod(storedMethod || 'MFA');
      if (storedUser) {
         try {
           setCurrentUser(JSON.parse(storedUser));
         } catch (e) {
           console.error("Session identity corruption", e);
         }
      }
    }
    loadHistory();
  }, [loadHistory]);

  const handleLoginSuccess = async (email: string, method: 'MFA' | 'BYPASS' = 'MFA') => {
    const cloud = getCloudConfig();
    
    if (cloud?.enabled && email) {
      const user = await trackUserLogin(email, method);
      if (user) {
        setCurrentUser(user);
        localStorage.setItem('portal_user', JSON.stringify(user));
      } else {
        setCurrentUser(null);
        localStorage.removeItem('portal_user');
      }
    } else {
      setCurrentUser(null);
      localStorage.removeItem('portal_user');
    }

    setLoginMethod(method);
    localStorage.setItem('portal_login_method', method);
    localStorage.setItem('portal_session', btoa(PORTAL_ACCESS_KEY));
    setIsAuthenticated(true);
    setErrorMessage(null);
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setCanBypass(false);

    if (!emailInput.includes('@')) {
      setErrorMessage("Please enter a valid company email address.");
      return;
    }

    const cloud = getCloudConfig();
    if (cloud?.enabled) {
      const users = await listPortalUsers();
      const existing = users.find(u => u.email.toLowerCase() === emailInput.toLowerCase().trim());
      if (!existing) {
        setErrorMessage(`Access Denied: ${emailInput} is not found in the Registry. Contact an Admin.`);
        return;
      }
      if (existing.status === 'SUSPENDED') {
        setErrorMessage(`Identity Suspended: This account has been locked by an administrator.`);
        return;
      }
    }

    if (!emailConfig.publicKey || !emailConfig.serviceId || !emailConfig.templateId) {
       setErrorMessage("Critical: The MFA dispatch system is not configured.");
       setCanBypass(true); 
       return;
    }

    setIsSendingCode(true);
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    
    try {
      setEmailStatus('sending');
      const resp = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          service_id: emailConfig.serviceId,
          template_id: emailConfig.templateId,
          user_id: emailConfig.publicKey,
          template_params: { 
            to_email: emailInput, 
            code: code, 
            timestamp: new Date().toLocaleString() 
          }
        })
      });
      
      setIsSendingCode(false);

      if (resp.ok) { 
        setEmailStatus('success'); 
        setGeneratedCode(code);
        setAuthStep('mfa');
        setShowVirtualInbox(!emailConfig.enabled);
      } else {
        setEmailStatus('error'); 
        setErrorMessage(`Security dispatch failed. Check API credentials.`);
        setCanBypass(true);
      }
    } catch (e: any) { 
      setIsSendingCode(false);
      setEmailStatus('error'); 
      setErrorMessage(`Identity verification timed out. Check connection.`);
      setCanBypass(true);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserEmail || !newUserEmail.includes('@')) {
      alert("Please enter a valid email address.");
      return;
    }
    setIsAuthorizing(true);
    try {
      const user = await createPortalUser(newUserEmail, newUserRole);
      if (user) {
        setPortalUsers(prev => [user, ...prev]);
        setNewUserEmail("");
      }
    } catch (err) {
      alert("Registry error.");
    } finally {
      setIsAuthorizing(false);
    }
  };

  const handleUpdateRole = async (id: string, role: UserRole) => {
    try {
      await updatePortalUserRole(id, role);
      setPortalUsers(prev => prev.map(u => u.id === id ? { ...u, role } : u));
    } catch (err) {
      alert("Role update failed.");
    }
  };

  const updateTicketingField = async (field: keyof DisputeRecord, value: string, recordToUpdate: DisputeRecord | null = selectedRecord) => {
    if (!recordToUpdate) return;
    
    const isTicketingField = ['bookingStatus', 'scheduleChange', 'noShow', 'cancellationPenalty'].includes(field);
    const isRefundField = ['refundStatus', 'remarks'].includes(field);

    if (isTicketingField && !canEditTicketing) {
        alert(`Access Denied: Your role (${effectiveRole}) cannot edit ticketing data.`);
        return;
    }
    if (isRefundField && !canEditRefunds) {
        alert(`Access Denied: Your role (${effectiveRole}) cannot edit refund data.`);
        return;
    }

    const updatedRecord = { ...recordToUpdate, [field]: value };
    if (selectedRecord && selectedRecord.caseReference === recordToUpdate.caseReference) {
        setSelectedRecord(updatedRecord);
    }
    setIsSaving(true);

    const targetReportId = (recordToUpdate as any).reportId || currentReportId;
    if (!targetReportId) {
       setIsSaving(false);
       return;
    }

    const report = savedReports.find(r => r.id === targetReportId);
    if (!report) {
      setIsSaving(false);
      return;
    }

    const recordIndex = report.anomalies.findIndex(a => a.caseReference === recordToUpdate.caseReference);
    if (recordIndex === -1) {
      setIsSaving(false);
      return;
    }

    const updatedAnomalies = [...report.anomalies];
    updatedAnomalies[recordIndex] = updatedRecord;
    const updatedReportObj = { ...report, anomalies: updatedAnomalies };
    
    try {
      await updateReport(updatedReportObj);
      if (currentReportId === targetReportId) {
         setAnomalies(updatedAnomalies);
      }
      setSavedReports(prev => prev.map(r => r.id === targetReportId ? updatedReportObj : r));
    } catch (err) {
      console.error("Storage Error:", err);
    } finally {
      setIsSaving(false);
    }
  };

  const performAnalysis = async (master: File, batch: File, opayo: File | null, penair: File | null) => {
    setIsProcessing(true); setHasCompared(false); setShowNoChange(false);
    try {
      const [baseRaw, newRaw] = await Promise.all([parseFile(master), parseFile(batch)]);
      const baseRecords = normalizeData(baseRaw);
      const newRecords = normalizeData(newRaw);
      let foundAnomalies = findAnomalies(baseRecords, newRecords);
      
      if (opayo) {
        const opayoRaw = await parseFile(opayo);
        foundAnomalies = crossReferenceOpayo(foundAnomalies, parseOpayoData(opayoRaw));
      }
      
      if (penair) {
        const penairRaw = await parseFile(penair);
        foundAnomalies = crossReferencePenair(foundAnomalies, parsePenairData(penairRaw));
      }

      setAnomalies(foundAnomalies); setHasCompared(true);
      
      if (foundAnomalies.length === 0) {
        setShowNoChange(true);
      } else {
        const newReport = await saveReport(`Scan Batch: ${batch.name}`, master.name, batch.name, foundAnomalies, null);
        if (newReport) setCurrentReportId(newReport.id);
        loadHistory();
      }

      setTimeout(() => {
        setBaseFile(batch);
        setNewFile(null);
        setShowSwapNotice(true);
        setTimeout(() => setShowSwapNotice(false), 3000);
      }, 500);

    } catch (error) { 
      console.error("Analysis Error:", error); 
    } finally { 
      setIsProcessing(false); 
    }
  };

  const pollCloudFiles = useCallback(async () => {
    if (!driveConfig.autoSync || !isAuthenticated || pollingRef.current) return;
    pollingRef.current = true;

    try {
      let updatedFiles: { base?: File, batch?: File, opayo?: File, penair?: File } = {};
      let hasNewChanges = false;
      const newSyncErrors = { ...syncErrors };

      if (driveConfig.baseFileId) {
        setIsSyncing(prev => ({ ...prev, base: true }));
        try {
          const result = await fetchDriveFile(driveConfig.baseFileId, 'Master_Live.xlsx');
          if (result && result.timestamp !== driveConfig.lastBaseTimestamp) {
            updatedFiles.base = result.file;
            setBaseFile(result.file);
            hasNewChanges = true;
            setDriveConfig(prev => {
              const next = { ...prev, lastBaseTimestamp: result.timestamp };
              saveDriveConfig(next);
              return next;
            });
          }
          newSyncErrors.base = false;
        } catch (e) { newSyncErrors.base = true; }
        setIsSyncing(prev => ({ ...prev, base: false }));
      }

      if (driveConfig.batchBridgeUrl) {
        setIsSyncing(prev => ({ ...prev, batch: true }));
        try {
          const result = await fetchDriveFile(driveConfig.batchBridgeUrl, 'Batch_Live.xlsx');
          if (result && result.timestamp !== driveConfig.lastBatchTimestamp) {
            updatedFiles.batch = result.file;
            setNewFile(result.file);
            hasNewChanges = true;
            setDriveConfig(prev => {
              const next = { ...prev, lastBatchTimestamp: result.timestamp };
              saveDriveConfig(next);
              return next;
            });
          }
          newSyncErrors.batch = false;
        } catch (e) { newSyncErrors.batch = true; }
        setIsSyncing(prev => ({ ...prev, batch: false }));
      }

      if (driveConfig.opayoBridgeUrl) {
        setIsSyncing(prev => ({ ...prev, opayo: true }));
        try {
          const result = await fetchDriveFile(driveConfig.opayoBridgeUrl, 'Opayo_Live.xlsx');
          if (result && result.timestamp !== driveConfig.lastOpayoTimestamp) {
            updatedFiles.opayo = result.file;
            setOpayoFile(result.file);
            hasNewChanges = true;
            setDriveConfig(prev => {
              const next = { ...prev, lastOpayoTimestamp: result.timestamp };
              saveDriveConfig(next);
              return next;
            });
          }
          newSyncErrors.opayo = false;
        } catch (e) { newSyncErrors.opayo = true; }
        setIsSyncing(prev => ({ ...prev, opayo: false }));
      }

      if (driveConfig.penairBridgeUrl) {
        setIsSyncing(prev => ({ ...prev, penair: true }));
        try {
          const result = await fetchDriveFile(driveConfig.penairBridgeUrl, 'Penair_Live.xlsx');
          if (result && result.timestamp !== driveConfig.lastPenairTimestamp) {
            updatedFiles.penair = result.file;
            setPenairFile(result.file);
            hasNewChanges = true;
            setDriveConfig(prev => {
              const next = { ...prev, lastPenairTimestamp: result.timestamp };
              saveDriveConfig(next);
              return next;
            });
          }
          newSyncErrors.penair = false;
        } catch (e) { newSyncErrors.penair = true; }
        setIsSyncing(prev => ({ ...prev, penair: false }));
      }

      if (hasNewChanges && driveConfig.autoProcess) {
        const activeMaster = updatedFiles.base || baseFile;
        const activeBatch = updatedFiles.batch || newFile;
        if (activeMaster && activeBatch) {
          performAnalysis(activeMaster, activeBatch, updatedFiles.opayo || opayoFile, updatedFiles.penair || penairFile);
        }
      }
    } finally {
      pollingRef.current = false;
    }
  }, [driveConfig, isAuthenticated, baseFile, newFile, opayoFile, penairFile, syncErrors]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const interval = setInterval(pollCloudFiles, 60000); 
    pollCloudFiles();
    return () => clearInterval(interval);
  }, [pollCloudFiles, isAuthenticated]);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4 relative overflow-hidden text-slate-900">
        {showVirtualInbox && generatedCode && !emailConfig.enabled && (
          <div className="fixed top-8 right-8 z-[100] w-80 glass-panel rounded-2xl p-6 shadow-2xl border border-indigo-500/30 animate-bounce-in text-slate-900">
            <div className="flex items-center justify-between mb-4">
               <div className="flex items-center gap-2 text-indigo-600">
                 <Terminal size={18} />
                 <span className="text-[10px] font-black uppercase tracking-widest">Security Terminal</span>
               </div>
               <button onClick={() => setShowVirtualInbox(false)} className="text-slate-400 hover:text-slate-900"><X size={16}/></button>
            </div>
            <div className="bg-slate-900 rounded-xl p-4 font-mono text-[10px] space-y-2 mb-4 text-emerald-400">
               <p className="text-white">&gt; Status: MFA_DISPATCH</p>
               <p className="text-indigo-400">&gt; Target: {emailInput}</p>
            </div>
            <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-4 text-center">
               <p className="text-2xl font-black text-indigo-600 tracking-[0.2em]">{generatedCode}</p>
            </div>
          </div>
        )}

        <div className="bg-white p-10 rounded-[2.5rem] shadow-2xl border border-slate-100 w-full max-w-md animate-bounce-in">
          <div className="flex justify-center mb-8">
            <div className="bg-indigo-600 p-4 rounded-3xl shadow-xl">
              <ShieldCheck className="text-white" size={32} />
            </div>
          </div>
          <h1 className="text-3xl font-black text-slate-900 mb-2 text-center uppercase tracking-tight">Chargeback Portal</h1>
          
          <div className="space-y-6">
            {errorMessage && (
              <div className="bg-red-50 border border-red-100 text-red-600 p-5 rounded-2xl text-[10px] font-black uppercase tracking-widest flex flex-col gap-3 animate-fade-in">
                <div className="flex items-center gap-3">
                  <AlertTriangle size={16} className="shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              </div>
            )}

            {authStep === 'email' && (
              <form onSubmit={handleEmailSubmit} className="space-y-6">
                 <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Work Identity</label>
                    <input type="email" placeholder="name@company.com" className="w-full p-5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-center text-sm outline-none focus:border-indigo-500 transition-all text-slate-900" value={emailInput} onChange={(e) => setEmailInput(e.target.value)} required />
                 </div>
                 <button type="submit" disabled={isSendingCode} className="w-full py-5 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-indigo-700 shadow-xl transition-all flex items-center justify-center gap-3">
                   {isSendingCode ? <RefreshCw className="animate-spin" size={18} /> : <>Verify Identity <ChevronRight size={14}/></>}
                 </button>
                 <div className="pt-4 border-t border-slate-100">
                    <button type="button" onClick={() => setAuthStep('master-key')} className="w-full py-2 text-slate-300 hover:text-slate-500 text-[9px] font-black uppercase tracking-[0.2em] transition-all">Initial Setup Bypass</button>
                 </div>
              </form>
            )}

            {authStep === 'master-key' && (
              <div className="space-y-6 animate-fade-in">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Production Master Key</label>
                  <input type="password" placeholder="••••••••" className={`w-full p-5 bg-slate-50 border ${authError ? 'border-red-500' : 'border-slate-200'} rounded-2xl font-mono text-center text-lg outline-none focus:border-indigo-500 transition-all text-slate-900`} value={passwordInput} onChange={(e) => { setPasswordInput(e.target.value); setAuthError(false); }} />
                </div>
                <div className="flex gap-4">
                  <button onClick={() => setAuthStep('email')} className="flex-1 py-5 border-2 border-slate-100 text-slate-400 rounded-2xl font-black uppercase tracking-widest text-[10px] hover:bg-slate-50 transition-all">Cancel</button>
                  <button onClick={() => { if (passwordInput === PORTAL_ACCESS_KEY) { handleLoginSuccess('', 'BYPASS'); } else { setAuthError(true); } }} className="flex-[2] py-5 bg-slate-900 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-black shadow-xl transition-all">Authenticate</button>
                </div>
              </div>
            )}

            {authStep === 'mfa' && (
              <form onSubmit={(e) => { e.preventDefault(); if (mfaInput === generatedCode) { handleLoginSuccess(emailInput, 'MFA'); } else { setAuthError(true); } }} className="space-y-6">
                <input type="text" placeholder="000000" className={`w-full p-5 bg-slate-50 border ${authError ? 'border-red-500' : 'border-slate-200'} rounded-2xl font-black text-center text-2xl tracking-[0.5em] outline-none focus:border-indigo-500 transition-all text-slate-900`} value={mfaInput} onChange={(e) => setMfaInput(e.target.value.replace(/[^0-9]/g, '').slice(0,6))} required />
                <button type="submit" className="w-full py-5 bg-indigo-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs hover:bg-indigo-700 shadow-xl transition-all">Finalize Login</button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex overflow-hidden text-slate-900">
      <HistorySidebar 
        isOpen={isSidebarOpen} toggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)} reports={savedReports} currentReportId={currentReportId}
        onLoad={(report) => { setAnomalies(report.anomalies); setCurrentReportId(report.id); setHasCompared(true); setViewMode('analysis'); setIsSidebarOpen(false); }}
        onDelete={async (id) => { await deleteReport(id); loadHistory(); }}
        onRestoreReport={async (id) => { await restoreReport(id); loadHistory(); }}
        onRename={async (id, name) => { await renameReport(id, name); loadHistory(); }}
        onClearAll={async () => { if(confirm("Clear history?")) { await clearAllReports(); loadHistory(); } }}
        onLogout={() => { localStorage.removeItem('portal_session'); localStorage.removeItem('portal_user'); localStorage.removeItem('portal_login_method'); setIsAuthenticated(false); setAuthStep('email'); setEmailInput(""); setPasswordInput(""); setCurrentUser(null); }}
        onOpenArchive={() => setViewMode('archive')}
        onCardClick={(rec) => setSelectedRecord(rec)}
      />

      <div className="flex-1 ml-20 flex flex-col h-screen overflow-y-auto">
        {viewMode === 'archive' ? (
          <HistoryArchive reports={savedReports} isCloudActive={!!getCloudConfig()} onCardClick={(rec) => setSelectedRecord(rec)} />
        ) : (
          <div className="p-10 max-w-7xl mx-auto w-full space-y-10 pb-20">
            <header className="flex justify-between items-center mb-12">
              <div className="flex items-center gap-6">
                <div className="w-14 h-14 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-indigo-100">
                  <ShieldCheck size={32} />
                </div>
                <div>
                  <div className="flex items-center gap-3">
                    <h1 className="text-3xl font-black text-slate-900 tracking-tight uppercase leading-none">Chargeback <span className="text-indigo-600 italic">Portal</span></h1>
                  </div>
                  <div className="flex items-center gap-4 mt-2">
                    <div className="flex items-center gap-2 px-3 py-1 bg-white border border-slate-200 rounded-xl shadow-sm">
                      <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                      <span className="text-[10px] font-black text-slate-900 uppercase tracking-widest">{currentUser?.email || 'System Administrator'}</span>
                      <div className="w-1 h-1 bg-slate-300 rounded-full"></div>
                      <span className={`text-[9px] font-black px-2 py-0.5 rounded flex items-center gap-1.5 ${
                         effectiveRole === 'ADMIN' ? 'bg-purple-100 text-purple-700' :
                         effectiveRole === 'TICKETING' ? 'bg-indigo-100 text-indigo-700' :
                         effectiveRole === 'REFUNDS' ? 'bg-emerald-100 text-emerald-700' :
                         'bg-slate-100 text-slate-600'
                      }`}>
                         {effectiveRole}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2.5 px-6 py-3 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-2xl shadow-sm">
                   <Wifi size={16} className="animate-pulse" />
                   <span className="text-[11px] font-black uppercase tracking-[0.15em]">Live Sync Engine</span>
                </div>
                <button onClick={() => setShowSyncSettings(true)} className="p-4 bg-white border border-slate-200 rounded-2xl text-slate-400 hover:text-indigo-600 hover:border-indigo-200 shadow-sm transition-all"><SettingsIcon size={20} /></button>
              </div>
            </header>

            <DashboardStats data={anomalies} />

            <div className="pt-10 border-t border-slate-200/60">
               <div className="flex items-center gap-3 mb-8 text-slate-400">
                  <HardDrive size={18} />
                  <h2 className="text-[11px] font-black uppercase tracking-[0.25em]">Chargeback Scan Hub</h2>
               </div>
               
               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
                <DropZone label="Master Database" file={baseFile} onFileSelect={setBaseFile} isDriveSynced={!!driveConfig.baseFileId} isSyncing={isSyncing.base} onOpenSettings={() => setShowSyncSettings(true)} isSyncError={syncErrors.base} />
                <DropZone label="New Chargebacks" file={newFile} onFileSelect={setNewFile} isDriveSynced={!!driveConfig.batchBridgeUrl} isSyncing={isSyncing.batch} onOpenSettings={() => setShowSyncSettings(true)} isSyncError={syncErrors.batch} />
                <DropZone label="Opayo Bridge" file={opayoFile} onFileSelect={setOpayoFile} isSecondary isDriveSynced={!!driveConfig.opayoBridgeUrl} isSyncing={isSyncing.opayo} onOpenSettings={() => setShowSyncSettings(true)} isSyncError={syncErrors.opayo} />
                <DropZone label="Penair Hub" file={penairFile} onFileSelect={setPenairFile} isSecondary isDriveSynced={!!driveConfig.penairBridgeUrl} isSyncing={isSyncing.penair} onOpenSettings={() => setShowSyncSettings(true)} isSyncError={syncErrors.penair} />
              </div>
            </div>

            <div className="flex justify-center pt-8">
              <button 
                disabled={!baseFile || !newFile || isProcessing} 
                onClick={() => performAnalysis(baseFile!, newFile!, opayoFile, penairFile)} 
                className="group relative px-20 py-6 bg-slate-900 text-white rounded-[2rem] font-black text-[10px] uppercase tracking-[0.3em] shadow-2xl hover:bg-indigo-600 disabled:opacity-30 transition-all active:scale-95 flex items-center gap-4"
              >
                {isProcessing ? <RefreshCw className="animate-spin" size={18} /> : <><Zap size={18} className="text-indigo-400" /> Run Scan Cycle</>}
              </button>
            </div>

            {hasCompared && (
              <div className="animate-fade-in space-y-8 mt-12">
                {anomalies.length > 0 ? (
                    <ResultTable 
                        data={anomalies} 
                        canEditTicketing={canEditTicketing}
                        canEditRefunds={canEditRefunds}
                        onCaseRefClick={(rec) => setSelectedRecord(rec)} 
                        onUpdateField={(rec, field, val) => updateTicketingField(field, val, rec)}
                    />
                ) : (
                    <div className="bg-white rounded-[2rem] p-12 text-center border border-slate-100 shadow-xl">
                        <p className="text-slate-400 font-black uppercase tracking-widest text-xs italic">No discrepancies identified in current cycle</p>
                    </div>
                )}
              </div>
            )}
            <StatusBubble show={showNoChange} onDismiss={() => setShowNoChange(false)} />
          </div>
        )}
      </div>

      {showSyncSettings && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-slate-900/10 backdrop-blur-md animate-fade-in" onClick={() => setShowSyncSettings(false)}>
           <div className="w-full max-w-4xl bg-white rounded-[2.5rem] p-0 shadow-2xl border border-white animate-bounce-in overflow-hidden" onClick={e => e.stopPropagation()}>
              <div className="flex bg-slate-50 border-b border-slate-100">
                <button onClick={() => setSettingsTab('cloud')} className={`flex-1 py-5 text-[11px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 ${settingsTab === 'cloud' ? 'bg-white text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}><Cloud size={16} /> Cloud Link</button>
                <button onClick={() => setSettingsTab('security')} className={`flex-1 py-5 text-[11px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 ${settingsTab === 'security' ? 'bg-white text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}><ShieldAlert size={16} /> Security</button>
                <button onClick={() => setSettingsTab('users')} className={`flex-1 py-5 text-[11px] font-black uppercase tracking-[0.2em] transition-all flex items-center justify-center gap-2 ${settingsTab === 'users' ? 'bg-white text-indigo-600 border-b-2 border-indigo-600' : 'text-slate-400 hover:text-slate-600'}`}><Users size={16} /> Identity Registry</button>
              </div>

              <div className="p-10 space-y-8 overflow-y-auto max-h-[75vh] custom-scrollbar">
                 {settingsTab === 'cloud' && (
                   <div className="space-y-8 animate-fade-in">
                      <div className="bg-indigo-50/50 p-6 rounded-3xl border border-indigo-100 space-y-4">
                        <div className="flex items-center gap-3 mb-2 text-indigo-700">
                           <Database size={20} />
                           <h3 className="text-sm font-black uppercase tracking-widest">Database Config</h3>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div className="col-span-2">
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-2">Project URL</label>
                            <input type="text" value={cloudConfig.url} onChange={e => setCloudConfigState(prev => ({ ...prev, url: e.target.value }))} placeholder="https://xxxx.supabase.co" className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl font-bold text-sm outline-none focus:border-indigo-600 transition-all text-slate-900"/>
                          </div>
                          <div className="col-span-2">
                            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest block mb-2">Service Key</label>
                            <input type="password" value={cloudConfig.key} onChange={e => setCloudConfigState(prev => ({ ...prev, key: e.target.value }))} placeholder="API key" className="w-full px-5 py-3.5 bg-white border border-slate-200 rounded-2xl font-mono text-sm outline-none focus:border-indigo-600 transition-all text-slate-900"/>
                          </div>
                        </div>
                        <div className="flex items-center justify-between pt-2">
                           <button 
                             onClick={async () => {
                               saveCloudConfig({ ...cloudConfig, enabled: true });
                               const res = await testConnection();
                               alert(res.message);
                               if (res.success) loadHistory();
                             }}
                             className="px-6 py-3 bg-indigo-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-lg flex items-center gap-2"
                           >
                             <Wifi size={14} /> Commit Link
                           </button>
                        </div>
                      </div>

                      <div className="space-y-6">
                        <div className="flex items-center gap-3 mb-2 text-slate-700">
                           <HardDrive size={20} />
                           <h3 className="text-sm font-black uppercase tracking-widest">Folder Bridges</h3>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6">
                          <div>
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Master Bridge URL</label>
                            <input type="text" value={driveConfig.baseFileId} onChange={e => setDriveConfig(prev => ({ ...prev, baseFileId: e.target.value }))} placeholder="GAS URL" className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm outline-none focus:border-indigo-600 transition-all text-slate-900"/>
                          </div>
                          <div>
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Batch Bridge URL</label>
                            <input type="text" value={driveConfig.batchBridgeUrl} onChange={e => setDriveConfig(prev => ({ ...prev, batchBridgeUrl: e.target.value }))} placeholder="GAS URL" className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm outline-none focus:border-indigo-600 transition-all text-slate-900"/>
                          </div>
                          <div>
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Opayo Bridge URL</label>
                            <input type="text" value={driveConfig.opayoBridgeUrl} onChange={e => setDriveConfig(prev => ({ ...prev, opayoBridgeUrl: e.target.value }))} placeholder="GAS URL" className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm outline-none focus:border-indigo-600 transition-all text-slate-900"/>
                          </div>
                          <div>
                            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Penair Bridge URL</label>
                            <input type="text" value={driveConfig.penairBridgeUrl} onChange={e => setDriveConfig(prev => ({ ...prev, penairBridgeUrl: e.target.value }))} placeholder="GAS URL" className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm outline-none focus:border-indigo-600 transition-all text-slate-900"/>
                          </div>
                        </div>
                      </div>
                   </div>
                 )}
                 
                 {settingsTab === 'security' && (
                   <div className="space-y-6 animate-fade-in">
                      <div className="bg-slate-50 rounded-2xl p-6 border border-slate-100 flex items-center justify-between mb-4">
                         <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-indigo-600 rounded-xl flex items-center justify-center text-white"><MailIcon size={24}/></div>
                            <div><h3 className="text-sm font-black text-slate-900 uppercase">Secure MFA Pipeline</h3><p className="text-[10px] text-slate-500 font-medium">Verify login identities via EmailJS.</p></div>
                         </div>
                         <button 
                            onClick={() => setEmailConfig(prev => ({ ...prev, enabled: !prev.enabled }))}
                            className={`flex items-center gap-2 px-4 py-2 rounded-xl border-2 transition-all ${emailConfig.enabled ? 'bg-indigo-600 border-indigo-600 text-white shadow-md shadow-indigo-100' : 'bg-white border-slate-100 text-slate-400'}`}
                         >
                            {emailConfig.enabled ? <ToggleRight size={28}/> : <ToggleLeft size={28}/>}
                            <span className="text-[10px] font-black uppercase tracking-widest">{emailConfig.enabled ? 'Active' : 'Disabled'}</span>
                         </button>
                      </div>
                      <div className="space-y-4">
                         <div><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Service ID</label><input type="text" value={emailConfig.serviceId} onChange={e => setEmailConfig(prev => ({ ...prev, serviceId: e.target.value }))} placeholder="service_xxxxxx" className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm outline-none focus:border-indigo-600 transition-all text-slate-900"/></div>
                         <div><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Template ID</label><input type="text" value={emailConfig.templateId} onChange={e => setEmailConfig(prev => ({ ...prev, templateId: e.target.value }))} placeholder="template_xxxxxx" className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm outline-none focus:border-indigo-600 transition-all text-slate-900"/></div>
                         <div><label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Public Key</label><input type="password" value={emailConfig.publicKey} onChange={e => setEmailConfig(prev => ({ ...prev, publicKey: e.target.value }))} placeholder="user_xxxxxx" className="w-full px-5 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl font-bold text-sm outline-none focus:border-indigo-600 transition-all text-slate-900"/></div>
                      </div>
                   </div>
                 )}

                 {settingsTab === 'users' && (
                   <div className="space-y-8 animate-fade-in">
                      <div className="bg-slate-900 rounded-3xl p-8 text-white relative overflow-hidden shadow-2xl">
                         <div className="relative z-10">
                            <h3 className="text-xl font-black uppercase tracking-tight mb-6 flex items-center gap-3"><UserPlus size={24} className="text-indigo-400"/> Authorize Team Member</h3>
                            <form onSubmit={handleAddUser} className="flex gap-4 items-end">
                               <div className="flex-1 space-y-2">
                                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">WORK EMAIL</label>
                                  <input type="email" placeholder="jane@company.com" value={newUserEmail} onChange={e => setNewUserEmail(e.target.value)} className="w-full bg-white/10 border border-white/20 rounded-2xl px-6 py-4 text-sm font-bold outline-none focus:bg-white/20 transition-all text-white" />
                               </div>
                               <div className="w-48 space-y-2">
                                  <label className="text-[9px] font-black text-slate-400 uppercase tracking-[0.2em] ml-1">ASSIGNED ROLE</label>
                                  <select value={newUserRole} onChange={e => setNewUserRole(e.target.value as UserRole)} className="w-full bg-white/10 border border-white/20 rounded-2xl px-4 py-4 text-xs font-black uppercase tracking-widest outline-none text-white appearance-none cursor-pointer">
                                     <option value="ADMIN" className="text-slate-900">Admin</option>
                                     <option value="TICKETING" className="text-slate-900">Ticketing</option>
                                     <option value="REFUNDS" className="text-slate-900">Refunds</option>
                                     <option value="ANALYST" className="text-slate-900">Analyst</option>
                                  </select>
                               </div>
                               <button type="submit" disabled={isAuthorizing} className="bg-indigo-500 hover:bg-indigo-600 text-white px-8 py-4 rounded-2xl font-black text-[10px] uppercase tracking-widest h-[54px]">
                                 {isAuthorizing ? <Loader2 size={18} className="animate-spin" /> : 'Register'}
                               </button>
                            </form>
                         </div>
                      </div>

                      <div className="space-y-4">
                         <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] px-4">Authorized Identity Registry</h3>
                         <div className="bg-white border border-slate-100 rounded-3xl overflow-hidden shadow-sm">
                            <table className="w-full border-collapse">
                               <thead>
                                  <tr className="bg-slate-50">
                                     <th className="px-6 py-5 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">User Identity</th>
                                     <th className="px-6 py-5 text-left text-[9px] font-black text-slate-400 uppercase tracking-widest">Role</th>
                                     <th className="px-6 py-5 text-right text-[9px] font-black text-slate-400 uppercase tracking-widest">Revoke</th>
                                  </tr>
                               </thead>
                               <tbody className="divide-y divide-slate-100">
                                  {portalUsers.map(user => (
                                    <tr key={user.id} className="hover:bg-slate-50/50 transition-colors group">
                                       <td className="px-6 py-5">
                                          <p className="text-sm font-black text-slate-900">{user.email}</p>
                                          <p className={`text-[9px] font-bold ${user.status === 'SUSPENDED' ? 'text-red-500' : 'text-emerald-500'}`}>{user.status}</p>
                                       </td>
                                       <td className="px-6 py-5">
                                          <div className="flex items-center gap-2">
                                             <select 
                                               value={user.role} 
                                               onChange={(e) => handleUpdateRole(user.id, e.target.value as UserRole)}
                                               className="bg-indigo-50 text-indigo-700 rounded-xl px-3 py-1 text-[10px] font-black uppercase tracking-widest outline-none border-none cursor-pointer hover:bg-indigo-100 transition-colors"
                                             >
                                                <option value="ADMIN">Admin</option>
                                                <option value="TICKETING">Ticketing</option>
                                                <option value="REFUNDS">Refunds</option>
                                                <option value="ANALYST">Analyst</option>
                                             </select>
                                          </div>
                                       </td>
                                       <td className="px-6 py-5 text-right">
                                          <div className="flex items-center justify-end gap-2">
                                            <button 
                                              onClick={() => updatePortalUserStatus(user.id, user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE').then(loadHistory)}
                                              title={user.status === 'ACTIVE' ? 'Suspend User' : 'Activate User'}
                                              className={`p-2 rounded-xl transition-colors ${user.status === 'ACTIVE' ? 'text-amber-500 hover:bg-amber-50' : 'text-emerald-500 hover:bg-emerald-50'}`}
                                            >
                                              {user.status === 'ACTIVE' ? <Lock size={18}/> : <UserCheck size={18}/>}
                                            </button>
                                            <button onClick={() => { if(confirm("Permanently revoke portal access for this email?")) deletePortalUser(user.id).then(loadHistory); }} className="p-2.5 text-red-500 hover:bg-red-50 rounded-xl transition-colors"><Trash2 size={18} /></button>
                                          </div>
                                       </td>
                                    </tr>
                                  ))}
                               </tbody>
                            </table>
                         </div>
                      </div>
                   </div>
                 )}

                 <div className="flex gap-4 pt-4">
                    <button onClick={() => setShowSyncSettings(false)} className="flex-1 py-4 border-2 border-slate-100 text-slate-400 rounded-2xl font-black text-xs uppercase hover:bg-slate-50">Cancel</button>
                    <button onClick={() => { saveCloudConfig(cloudConfig); saveDriveConfig(driveConfig); saveEmailConfig(emailConfig); setShowSyncSettings(false); pollCloudFiles(); loadHistory(); }} className="flex-[2] py-4 bg-indigo-600 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-indigo-700 shadow-xl">Apply Changes</button>
                 </div>
              </div>
           </div>
        </div>
      )}

      {selectedRecord && (
        <div className="fixed inset-0 z-[500] flex items-center justify-center p-6 bg-slate-900/60 backdrop-blur-md animate-fade-in" onClick={() => setSelectedRecord(null)}>
          <div className="w-full max-w-3xl bg-white rounded-[2.5rem] shadow-2xl border border-white overflow-hidden animate-bounce-in flex flex-col max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
            <div className={`p-8 border-b border-slate-100 flex justify-between items-start ${selectedRecord.opayoMatch === 'MATCH' ? 'bg-emerald-50/30' : 'bg-slate-50/30'}`}>
              <div className="flex items-center gap-6">
                <div className={`w-16 h-16 rounded-2xl flex items-center justify-center shadow-xl ${selectedRecord.opayoMatch === 'MATCH' ? 'bg-emerald-600 text-white' : 'bg-indigo-600 text-white'}`}>
                  {selectedRecord.opayoMatch === 'MATCH' ? <CheckCircle2 size={32} /> : <FileText size={32} />}
                </div>
                <div>
                  <h2 className="text-3xl font-black text-slate-900 tracking-tight leading-none">{selectedRecord.merchant}</h2>
                  <p className="text-[11px] font-bold text-slate-400 mt-1 uppercase tracking-widest">Ref: {selectedRecord.caseReference}</p>
                </div>
              </div>
              <button onClick={() => setSelectedRecord(null)} className="p-4 text-slate-400 hover:text-slate-900"><X size={24} /></button>
            </div>

            <div className="p-10 space-y-12 overflow-y-auto custom-scrollbar flex-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <DetailSection title="Resolution Map" icon={Ticket} colorClass="text-indigo-600">
                  <div className="col-span-2 space-y-4">
                    <DropdownItem label="BOOKING STATUS" value={selectedRecord.bookingStatus} options={['Fully Used', 'Partially Used', 'Open', 'Suspended', 'Refunded', 'Exchanged', 'Ticket Not Issued', 'Voided']} onChange={(val: string) => updateTicketingField('bookingStatus', val)} disabled={!canEditTicketing} />
                    <DropdownItem label="SCHEDULE CHANGE" value={selectedRecord.scheduleChange} options={['Yes', 'No', 'N/A']} onChange={(val: string) => updateTicketingField('scheduleChange', val)} disabled={!canEditTicketing} />
                  </div>
                </DetailSection>

                <DetailSection title="Refund Intel" icon={Banknote} colorClass="text-emerald-600">
                  <div className="col-span-2 space-y-4">
                    <DropdownItem label="REFUND STATUS" value={selectedRecord.refundStatus} options={refundOptions} onChange={(val: string) => updateTicketingField('refundStatus', val)} disabled={!canEditRefunds} icon={Banknote} />
                    <DropdownItem label="REMARKS" value={selectedRecord.remarks} options={refundOptions} onChange={(val: string) => updateTicketingField('remarks', val)} disabled={!canEditRefunds} icon={MessageSquare} />
                  </div>
                </DetailSection>
              </div>
            </div>

            <div className="px-10 py-6 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
               <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Current Session Role: {effectiveRole}</span>
               <button onClick={() => window.print()} className="px-6 py-2.5 bg-white border border-slate-200 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-sm">Export Record</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
