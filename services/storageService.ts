
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { SavedReport, DisputeRecord, CloudConfig, EmailConfig, PortalUser, UserRole } from '../types';

const STORAGE_KEY = 'dispute_delta_history_v1';
const CLOUD_CONFIG_KEY = 'dispute_delta_cloud_config';
const EMAIL_CONFIG_KEY = 'dispute_delta_email_config';
const USER_TABLE = 'portal_users';

const generateId = () => {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
};

// --- EMAIL CONFIG ---

export const getEmailConfig = (): EmailConfig => {
  try {
    const raw = localStorage.getItem(EMAIL_CONFIG_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  return { serviceId: '', templateId: '', publicKey: '', enabled: false };
};

export const saveEmailConfig = (config: EmailConfig) => {
  localStorage.setItem(EMAIL_CONFIG_KEY, JSON.stringify(config));
};

// --- CLIENT MANAGEMENT (SINGLETON) ---

let supabaseInstance: SupabaseClient | null = null;
let currentConfigKey = '';

/**
 * Returns a cached Supabase client.
 * Prioritizes Environment Variables (Vercel) over Local Storage.
 */
const getSupabaseClient = (forceRefresh: boolean = false): SupabaseClient | null => {
  // Check if environment variables are available (Vercel/Vite production)
  const envUrl = (window as any).process?.env?.SUPABASE_URL || '';
  const envKey = (window as any).process?.env?.SUPABASE_KEY || '';

  const localConfig = getCloudConfig();
  
  const finalUrl = (envUrl || localConfig?.url || '').trim();
  const finalKey = (envKey || localConfig?.key || '').trim();

  if (!finalUrl || !finalKey) {
    supabaseInstance = null;
    return null;
  }

  const configKey = `${finalUrl}|${finalKey}`;
  
  if (!forceRefresh && supabaseInstance && currentConfigKey === configKey) {
    return supabaseInstance;
  }

  try {
    supabaseInstance = createClient(finalUrl, finalKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
    currentConfigKey = configKey;
    return supabaseInstance;
  } catch (e) {
    console.error("Supabase Initialization Error:", e);
    return null;
  }
};

export const getCloudConfig = (): CloudConfig | null => {
  // Check Env Vars first for Vercel users
  const envUrl = (window as any).process?.env?.SUPABASE_URL;
  if (envUrl) {
    return { url: envUrl, key: 'ENVIRONMENT_PROTECTED', tableName: 'disputes', enabled: true, isSystemConfig: true };
  }

  try {
    const raw = localStorage.getItem(CLOUD_CONFIG_KEY);
    if (raw) {
      const config = JSON.parse(raw);
      if (config && config.enabled && config.url && config.key) return config;
    }
  } catch (e) {}
  return null;
};

export const saveCloudConfig = (config: CloudConfig) => {
  localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(config));
  supabaseInstance = null;
  currentConfigKey = '';
  window.dispatchEvent(new Event('storage'));
};

// --- USER MANAGEMENT ---

export const listPortalUsers = async (): Promise<PortalUser[]> => {
  const client = getSupabaseClient();
  if (!client) return [];
  
  try {
    const { data, error } = await client.from(USER_TABLE).select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(row => row.doc as PortalUser);
  } catch (e) {
    console.error("Failed to list users:", e);
    return [];
  }
};

export const createPortalUser = async (email: string, role: UserRole): Promise<PortalUser | null> => {
  const client = getSupabaseClient();
  if (!client) return null;

  const newUser: PortalUser = {
    id: generateId(),
    email: email.toLowerCase().trim(),
    role,
    status: 'ACTIVE',
    createdAt: Date.now()
  };

  try {
    const { error } = await client.from(USER_TABLE).upsert({
      id: newUser.id,
      email: newUser.email,
      doc: newUser,
      created_at: newUser.createdAt
    });
    if (error) throw error;
    return newUser;
  } catch (e) {
    console.error("Failed to register user:", e);
    return null;
  }
};

export const deletePortalUser = async (id: string): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    await client.from(USER_TABLE).delete().eq('id', id);
  } catch (e) {
    console.error("Delete user failed:", e);
  }
};

export const updatePortalUserStatus = async (id: string, status: 'ACTIVE' | 'SUSPENDED'): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    const { data } = await client.from(USER_TABLE).select('doc').eq('id', id).single();
    if (data) {
      const doc = data.doc as PortalUser;
      doc.status = status;
      await client.from(USER_TABLE).update({ doc }).eq('id', id);
    }
  } catch (e) {
    console.error("Status update failed:", e);
  }
};

export const updatePortalUserRole = async (id: string, role: UserRole): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) return;
  try {
    const { data } = await client.from(USER_TABLE).select('doc').eq('id', id).single();
    if (data) {
      const doc = data.doc as PortalUser;
      doc.role = role;
      await client.from(USER_TABLE).update({ doc }).eq('id', id);
    }
  } catch (e) {
    console.error("Role update failed:", e);
    throw e;
  }
};

export const trackUserLogin = async (email: string, method: 'MFA' | 'BYPASS' = 'MFA'): Promise<PortalUser | null> => {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { data, error } = await client.from(USER_TABLE).select('*').eq('email', email.toLowerCase().trim()).single();
    if (error || !data) return null;

    const user = data.doc as PortalUser;
    user.lastLogin = Date.now();
    user.lastLoginMethod = method;
    
    await client.from(USER_TABLE).update({ doc: user }).eq('id', user.id);
    return user;
  } catch (e) {
    return null;
  }
};

// --- REPORT MANAGEMENT ---

export const subscribeToChanges = (callback: () => void) => {
  const client = getSupabaseClient();
  const config = getCloudConfig();
  if (!client || !config) return null;

  try {
    const channel = client
      .channel('portal-sync-channel')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: config.tableName },
        () => {
          callback();
        }
      )
      .subscribe();

    return () => {
      client.removeChannel(channel);
    };
  } catch (e) {
    return null;
  }
};

export const testConnection = async (): Promise<{ success: boolean; message: string }> => {
  const client = getSupabaseClient(true);
  if (!client) return { success: false, message: "No active database credentials found." };

  try {
    const { error: err1 } = await client.from('disputes').select('id').limit(1);
    if (err1) return { success: false, message: `Dispute Table error: ${err1.message}` };
    
    const { error: err2 } = await client.from(USER_TABLE).select('id').limit(1);
    if (err2) return { success: false, message: `Identity table error: ${err2.message}` };

    return { success: true, message: "System Link Established" };
  } catch (e: any) {
    return { success: false, message: e.message || "Network Error" };
  }
};

export const updateReport = async (report: SavedReport): Promise<void> => {
  const client = getSupabaseClient();
  const config = getCloudConfig();

  if (client && config) {
    try {
      await client.from(config.tableName).upsert({ 
        id: report.id, 
        doc: report, 
        created_at: report.timestamp 
      });
    } catch (e) {
      console.error("Cloud Update Failed:", e);
    }
  }

  const raw = localStorage.getItem(STORAGE_KEY);
  if (raw) {
    const reports = JSON.parse(raw) as SavedReport[];
    const idx = reports.findIndex(r => r.id === report.id);
    if (idx !== -1) {
      reports[idx] = report;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
    }
  }
};

export const saveReport = async (
  name: string,
  baseFileName: string,
  newFileName: string,
  anomalies: DisputeRecord[],
  aiAnalysis: string | null
): Promise<SavedReport | null> => {
  
  const totalValue = anomalies.reduce((acc, curr) => {
    const val = Number(String(curr.transactionAmount).replace(/[^0-9.-]+/g, ""));
    return acc + (isNaN(val) ? 0 : val);
  }, 0);

  const newReport: SavedReport = {
    id: generateId(),
    timestamp: Date.now(),
    name: name || `Import ${new Date().toLocaleDateString()}`,
    baseFileName,
    newFileName,
    anomalies: anomalies, 
    aiAnalysis: aiAnalysis, 
    summaryStats: { count: anomalies.length, totalValue },
    isDeleted: false
  };

  const client = getSupabaseClient();
  const config = getCloudConfig();

  if (client && config) {
    try {
      await client.from(config.tableName).upsert({ 
        id: newReport.id, 
        doc: newReport, 
        created_at: newReport.timestamp 
      });
    } catch (e) {
      console.error("Cloud Upsert Failed:", e);
    }
  }

  const raw = localStorage.getItem(STORAGE_KEY);
  const existing = raw ? JSON.parse(raw) : [];
  localStorage.setItem(STORAGE_KEY, JSON.stringify([newReport, ...existing].slice(0, 100)));
  return newReport;
};

export const getSavedReports = async (includeDeleted: boolean = true): Promise<SavedReport[]> => {
  const client = getSupabaseClient();
  const config = getCloudConfig();
  
  let reports: SavedReport[] = [];

  if (client && config) {
    try {
      const { data, error } = await client
        .from(config.tableName)
        .select('doc')
        .order('created_at', { ascending: false });
      
      if (!error && data) {
        reports = data.map((r: any) => r.doc as SavedReport);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(reports.slice(0, 100)));
      }
    } catch (e) {}
  }

  if (reports.length === 0) {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      try {
        reports = JSON.parse(raw) as SavedReport[];
      } catch (e) {
        reports = [];
      }
    }
  }

  return includeDeleted ? reports : reports.filter(r => !r.isDeleted);
};

export const deleteReport = async (id: string, permanent: boolean = false): Promise<void> => {
  const client = getSupabaseClient();
  const config = getCloudConfig();
  
  if (permanent) {
    if (client && config) await client.from(config.tableName).delete().eq('id', id);
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const reports = JSON.parse(raw);
      const filtered = reports.filter((r: any) => r.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(filtered));
    }
  } else {
    const reports = await getSavedReports(true);
    const report = reports.find(r => r.id === id);
    if (report) {
      report.isDeleted = true;
      if (client && config) {
        await client.from(config.tableName).update({ doc: report }).eq('id', id);
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
    }
  }
};

export const restoreReport = async (id: string): Promise<void> => {
  const reports = await getSavedReports(true);
  const report = reports.find(r => r.id === id);
  if (report) {
    report.isDeleted = false;
    const client = getSupabaseClient();
    const config = getCloudConfig();
    if (client && config) {
      await client.from(config.tableName).update({ doc: report }).eq('id', id);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  }
};

export const renameReport = async (id: string, newName: string): Promise<void> => {
  const reports = await getSavedReports(true);
  const report = reports.find(r => r.id === id);
  if (report) {
    report.name = newName;
    const client = getSupabaseClient();
    const config = getCloudConfig();
    if (client && config) {
      await client.from(config.tableName).update({ doc: report }).eq('id', id);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reports));
  }
};

export const clearAllReports = async (): Promise<void> => {
  const client = getSupabaseClient();
  const config = getCloudConfig();
  localStorage.removeItem(STORAGE_KEY);
  if (client && config) {
    try { await client.from(config.tableName).delete().neq('id', '---'); } catch (e) {}
  }
};
