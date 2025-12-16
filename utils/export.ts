import type { ProjectPlan } from '../types';

// Declare Google API types to avoid TypeScript errors since they are loaded from a script tag.
declare var gapi: any;
declare var google: any;

// --- Local Text File Export ---

export const exportPlanAsTxt = (plan: ProjectPlan) => {
  let content = `Project: ${plan.projectName}\n\n`;
  content += `Beschrijving:\n${plan.description}\n\n`;
  content += `To-Do Lijst:\n`;
  plan.todos.forEach((todo, index) => {
    content += `${index + 1}. ${todo}\n`;
  });

  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const filename = plan.projectName.toLowerCase().replace(/\s+/g, '_') || 'projectplan';
  a.download = `${filename}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};


// --- Google Drive Export ---

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const API_KEY = process.env.API_KEY;
const DISCOVERY_DOC = 'https://www.googleapis.com/discovery/v1/apis/drive/v3/rest';
const SCOPES = 'https://www.googleapis.com/auth/drive.file';

let gapiReady = false;
let gisReady = false;
let tokenClient: any;

let initPromise: Promise<void> | null = null;

function initializeClients() {
  if (initPromise) {
    return initPromise;
  }
  initPromise = new Promise((resolve) => {
    gapi.load('client', async () => {
      await gapi.client.init({
        apiKey: API_KEY,
        discoveryDocs: [DISCOVERY_DOC],
      });
      gapiReady = true;
      if (gisReady) resolve();
    });

    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPES,
      callback: () => {}, // Callback is handled by the promise in requestAccessToken
    });
    gisReady = true;
    if (gapiReady) resolve();
  });
  return initPromise;
}


const planToString = (plan: ProjectPlan): string => {
    let content = `Project: ${plan.projectName}\n\n`;
    content += `Beschrijving:\n${plan.description}\n\n`;
    content += `To-Do Lijst:\n`;
    plan.todos.forEach((todo, index) => {
        content += `- ${todo}\n`;
    });
    return content;
};

async function uploadFileToDrive(plan: ProjectPlan, statusCallback: (msg: string) => void) {
    statusCallback('Plan wordt opgeslagen in Google Drive...');
    const fileContent = planToString(plan);
    const fileName = `${plan.projectName.replace(/\s+/g, '_') || 'projectplan'}.txt`;

    const boundary = '-------314159265358979323846';
    const delimiter = `\r\n--${boundary}\r\n`;
    const close_delim = `\r\n--${boundary}--`;

    const metadata = {
        name: fileName,
        mimeType: 'text/plain',
    };

    const multipartRequestBody =
        delimiter +
        'Content-Type: application/json; charset=UTF-8\r\n\r\n' +
        JSON.stringify(metadata) +
        delimiter +
        'Content-Type: text/plain; charset=UTF-8\r\n\r\n' +
        fileContent +
        close_delim;
    
    try {
        const request = gapi.client.request({
            path: '/upload/drive/v3/files',
            method: 'POST',
            params: { uploadType: 'multipart' },
            headers: {
                'Content-Type': `multipart/related; boundary="${boundary}"`,
            },
            body: multipartRequestBody,
        });
        await request;
        statusCallback('Plan succesvol opgeslagen in Google Drive!');
    } catch (error: any) {
        console.error('Error saving file to Drive:', error);
        statusCallback(`Fout bij opslaan in Google Drive: ${error.result?.error?.message || 'Onbekende fout'}`);
    }
}


export const exportPlanToGoogleDrive = async (plan: ProjectPlan, statusCallback: (msg: string) => void): Promise<void> => {
    if (!CLIENT_ID || !API_KEY) {
        const errorMsg = "Google Drive export is niet geconfigureerd. GOOGLE_CLIENT_ID of API_KEY ontbreekt.";
        console.error(errorMsg);
        statusCallback(`Fout: ${errorMsg}`);
        return;
    }
    
    // The scripts are loaded from index.html, we need to wait for them.
    // A more robust solution might use dynamic script loading, but this works for this environment.
    let attempts = 0;
    while ((typeof gapi === 'undefined' || typeof google === 'undefined') && attempts < 50) {
        await new Promise(resolve => setTimeout(resolve, 100));
        attempts++;
    }

    if (typeof gapi === 'undefined' || typeof google === 'undefined') {
        const errorMsg = "Google API-scripts konden niet worden geladen.";
        console.error(errorMsg);
        statusCallback(`Fout: ${errorMsg}`);
        return;
    }

    await initializeClients();
    
    return new Promise((resolve, reject) => {
        tokenClient.callback = async (tokenResponse: any) => {
            if (tokenResponse.error) {
                reject(new Error(`Authenticatiefout: ${tokenResponse.error}`));
                statusCallback(`Authenticatiefout bij Google Drive.`);
                return;
            }
            try {
                await uploadFileToDrive(plan, statusCallback);
                resolve();
            } catch (e) {
                reject(e);
            }
        };

        if (gapi.client.getToken() === null) {
            statusCallback('Google Drive toestemming vereist...');
            tokenClient.requestAccessToken({ prompt: 'consent' });
        } else {
             uploadFileToDrive(plan, statusCallback).then(resolve).catch(reject);
        }
    });
};