
import { RawRow, DriveConfig } from '../types';

/**
 * Service to handle Google Drive and Folder Polling integrations.
 */

export const getDriveFileUrl = (input: string): string => {
  if (!input) return '';
  const trimmed = input.trim();
  
  // Basic URL formatting
  let url = trimmed;
  if (!trimmed.includes('/pub?output=xlsx') && !trimmed.includes('export?format=xlsx') && !trimmed.includes('/exec')) {
    const idMatch = trimmed.match(/\/d\/([a-zA-Z0-9-_]+)/);
    if (idMatch) {
      url = `https://docs.google.com/spreadsheets/d/${idMatch[1]}/export?format=xlsx`;
    } else if (/^[a-zA-Z0-9-_]+$/.test(trimmed)) {
      url = `https://docs.google.com/spreadsheets/d/${trimmed}/export?format=xlsx`;
    }
  }

  // ADD CACHE BUSTER - CRITICAL for Live Watching
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}_cb=${Date.now()}`;
};

export const fetchDriveFile = async (input: string, fileName: string = 'cloud_sync.xlsx'): Promise<{file: File, timestamp: number} | null> => {
  if (!input || input.length < 5) return null;
  
  const url = getDriveFileUrl(input);
  const isBridge = url.includes('/exec');

  try {
    // Standard fetch with no-cache and redirected follow for Google Apps Script
    const response = await fetch(url, {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      redirect: 'follow', // GAS requires following the redirect to the temporary URL
      cache: 'no-store'
    });
    
    if (!response.ok) {
      const errorMsg = isBridge 
        ? `Bridge script returned status ${response.status}. Deployment might be private.`
        : `Drive link returned status ${response.status}. Ensure file is 'Published to Web'.`;
      throw new Error(errorMsg);
    }

    if (isBridge) {
      const contentType = response.headers.get('content-type');
      
      // CRITICAL: If we get HTML instead of JSON, the user likely copied the Script Editor URL
      if (contentType && contentType.includes('text/html')) {
        const errorMsg = "Identity Verification Required: Received an HTML login page instead of data. You MUST use the 'Web App' URL from the 'Deploy' menu (set to 'Anyone'), not the editor URL from your address bar.";
        console.error(`[Watcher] ${errorMsg}`);
        throw new Error(errorMsg);
      }

      const result = await response.json();
      if (result.error) throw new Error(result.error);
      
      const byteCharacters = atob(result.data);
      const byteNumbers = new Array(byteCharacters.length);
      for (let i = 0; i < byteCharacters.length; i++) {
        byteNumbers[i] = byteCharacters.charCodeAt(i);
      }
      const byteArray = new Uint8Array(byteNumbers);
      const blob = new Blob([byteArray], { type: result.type || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      return {
        file: new File([blob], result.name || fileName, { type: blob.type }),
        timestamp: result.updated || Date.now()
      };
    }

    const blob = await response.blob();
    return {
      file: new File([blob], fileName, { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      }),
      timestamp: Date.now()
    };
  } catch (error: any) {
    if (error.name === 'TypeError' || error.message.includes('Failed to fetch')) {
      const msg = isBridge 
        ? "Bridge Connection Failed: The fetch was blocked by CORS or the script is not deployed correctly. Action: In Apps Script, click Deploy -> New Deployment -> Web App. Set 'Execute As: Me' and 'Who has access: Anyone'."
        : "CORS Blocked: Standard browser security prevents direct fetching of private files. Use the 'Bridge Script' or 'Publish to Web' as XLSX.";
      console.error(`[Watcher] ${msg}`);
      throw new Error(msg);
    }
    console.error(`[Watcher] Error for ${fileName}:`, error.message);
    throw error;
  }
};

const DRIVE_CONFIG_KEY = 'chargeback_portal_drive_config_v1';

export const saveDriveConfig = (config: DriveConfig) => {
  localStorage.setItem(DRIVE_CONFIG_KEY, JSON.stringify(config));
};

export const getDriveConfig = (): DriveConfig => {
  const raw = localStorage.getItem(DRIVE_CONFIG_KEY);
  return raw ? JSON.parse(raw) : { 
    baseFileId: '',
    autoSync: true,
    autoProcess: true,
    opayoBridgeUrl: '',
    opayoFolderName: 'opayo_exports',
    batchBridgeUrl: '',
    batchFolderName: 'new_chargebacks',
    penairBridgeUrl: '',
    penairFolderName: 'penair_reports'
  };
};

export const getBridgeScriptCode = (folderName: string) => `
/**
 * CHARGEBACK PORTAL - AUTOMATIC FOLDER WATCHER BRIDGE
 * 
 * SETUP INSTRUCTIONS:
 * 1. Open Google Drive. Create a folder named: ${folderName}
 * 2. Go to script.google.com and create a new project.
 * 3. Paste this code and save.
 * 4. Click 'Deploy' -> 'New Deployment'.
 * 5. Select 'Web App'.
 * 6. Execute as: 'Me'.
 * 7. Who has access: 'Anyone'.
 * 8. Copy the 'Web App URL' and paste it into the Portal field.
 */

function doGet(e) {
  try {
    const folderName = "${folderName}";
    const folders = DriveApp.getFoldersByName(folderName);
    
    if (!folders.hasNext()) {
      return createResponse({ error: "Folder '" + folderName + "' not found." });
    }
    
    const folder = folders.next();
    const files = folder.getFiles();
    let latestFile = null;
    
    while (files.hasNext()) {
      const file = files.next();
      const name = file.getName().toLowerCase();
      if (name.endsWith('.xlsx') || name.endsWith('.xls') || name.endsWith('.csv')) {
        if (!latestFile || file.getLastUpdated() > latestFile.getLastUpdated()) {
          latestFile = file;
        }
      }
    }
    
    if (!latestFile) {
      return createResponse({ error: "No compatible files found in '" + folderName + "'." });
    }
    
    const blob = latestFile.getBlob();
    const base64 = Utilities.base64Encode(blob.getBytes());
    
    return createResponse({
      name: latestFile.getName(),
      data: base64,
      type: latestFile.getMimeType(),
      updated: latestFile.getLastUpdated().getTime()
    });
  } catch (e) {
    return createResponse({ error: e.toString() });
  }
}

function createResponse(data) {
  const output = ContentService.createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
  return output;
}
`;
