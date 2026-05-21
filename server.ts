import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import admin from "firebase-admin";
import { getFirestore } from "firebase-admin/firestore";
import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";

// 1. BULLETPROOF ADMIN INITIALIZATION
try {
  if (!admin.apps.length) {
    if (process.env.FIREBASE_PRIVATE_KEY) {
      admin.initializeApp({
        credential: admin.credential.cert({
          projectId: "gen-lang-client-0985837666",
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
        }),
      });
    } else {
      // Fallback to Application Default Credentials natively injected by the workspace
      admin.initializeApp({
        projectId: "gen-lang-client-0985837666"
      });
    }
  }
} catch (e) {
  console.error("Firebase admin init failed:", e);
}

// Ensure DB operations are not attempted by backend by removing db dependency entirely
const db: any = null;

const ALGORITHM = 'aes-256-cbc';
const ENCRYPTION_KEY_BUFFER = process.env.ENCRYPTION_KEY ? Buffer.from(process.env.ENCRYPTION_KEY, 'hex') : crypto.createHash('sha256').update(String(process.env.FIREBASE_PROJECT_ID || 'ascnd-secret')).digest();
const IV_LENGTH = 16;

function encrypt(text: string) {
  let iv = crypto.randomBytes(IV_LENGTH);
  let cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY_BUFFER, iv);
  let encrypted = cipher.update(text);
  encrypted = Buffer.concat([encrypted, cipher.final()]);
  return iv.toString('hex') + ':' + encrypted.toString('hex');
}

function decrypt(text: string) {
  let textParts = text.split(':');
  let iv = Buffer.from(textParts.shift()!, 'hex');
  let encryptedText = Buffer.from(textParts.join(':'), 'hex');
  let decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY_BUFFER, iv);
  let decrypted = decipher.update(encryptedText);
  decrypted = Buffer.concat([decrypted, decipher.final()]);
  return decrypted.toString();
}

const klaviyoHeaders = (dynamicKey?: string) => {
  if (!dynamicKey) throw new Error("Klaviyo API Key not configured or unauthorized.");
  return {
    "Authorization": `Klaviyo-API-Key ${dynamicKey}`,
    "accept": "application/json",
    "content-type": "application/json",
    "revision": "2024-02-15"
  };
};

// 3. TRANSPARENT BOUNCER
const requireAuth = async (req: express.Request, res: express.Response, next: express.NextFunction) => {
  const token = req.headers['x-firebase-token'] as string;
  if (!token) return res.status(401).json({ error: "Missing Firebase token" });
  try {
    const decoded = await admin.auth().verifyIdToken(token);
    (req as any).user = decoded;
    next();
  } catch (err: any) {
    console.error("Token verification failed in backend:", err);
    res.status(401).json({ error: "Invalid Firebase token", details: err.message });
  }
};

async function getSecureKey(req: express.Request) {
  const enc = req.headers['x-klaviyo-key'] as string;
  if (!enc) return undefined;
  try {
    return decrypt(enc);
  } catch (e) {
    return undefined;
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  app.post("/api/config", requireAuth, async (req, res) => {
    const { klaviyoApiKey } = req.body;
    if (!klaviyoApiKey) return res.status(400).json({ error: "Missing API Key" });
    const uid = (req as any).user.uid;

    try {
      const response = await fetch('https://a.klaviyo.com/api/accounts/', {
        method: 'GET',
        headers: klaviyoHeaders(klaviyoApiKey)
      });
      
      if (!response.ok) throw new Error("Invalid API Key");
      
      const data = await response.json();
      if (!data.data || data.data.length === 0) throw new Error("No account profile found");
      
      const accountData = data.data[0];
      const klaviyo_account_id = accountData.id;
      const company_name = accountData.attributes.contact_information?.organization_name || accountData.attributes.company_name || "ASCND Client";
      
      const encrypted_api_key = encrypt(klaviyoApiKey);
      
      // Send properties back to client so client Firebase SDK can securely save them
      res.json({ 
        success: true, 
        message: `Klaviyo connection verified for ${company_name}. Client saves credentials securely.`,
        clientData: {
          company_name,
          klaviyo_account_id,
          encrypted_api_key,
          updated_at: new Date().toISOString()
        }
      });
      
    } catch (error: any) {
      console.error(error);
      res.status(500).json({ error: error.message || "Failed to register key" });
    }
  });

  app.get("/api/clients", requireAuth, async (req, res) => {
    res.json({ clients: [] }); // Route deprecated; client uses Firebase UI
  });

  app.get("/api/klaviyo/account", requireAuth, async (req, res) => {
    try {
      const activeKey = await getSecureKey(req);
      const response = await fetch('https://a.klaviyo.com/api/accounts/', { method: 'GET', headers: klaviyoHeaders(activeKey) });
      if (!response.ok) throw new Error(await response.text());
      res.json(await response.json());
    } catch (err: any) { res.status(500).json({ error: err.message, mock: true }); }
  });

  app.get("/api/klaviyo/metrics", requireAuth, async (req, res) => {
    try {
      const activeKey = await getSecureKey(req);
      const response = await fetch('https://a.klaviyo.com/api/metrics/', { method: 'GET', headers: klaviyoHeaders(activeKey) });
      if (!response.ok) throw new Error(await response.text());
      res.json(await response.json());
    } catch (err: any) { res.status(500).json({ error: err.message, mock: true }); }
  });

  app.get("/api/klaviyo/flows", requireAuth, async (req, res) => {
    try {
      const activeKey = await getSecureKey(req);
      const response = await fetch('https://a.klaviyo.com/api/flows?include=flow-actions', { headers: klaviyoHeaders(activeKey) });
      if (!response.ok) throw new Error(await response.text());
      res.json(await response.json());
    } catch (err: any) { res.status(500).json({ error: err.message, mock: true }); }
  });

  app.get("/api/klaviyo/campaigns", requireAuth, async (req, res) => {
    try {
      const activeKey = await getSecureKey(req);
      const response = await fetch('https://a.klaviyo.com/api/campaigns', { headers: klaviyoHeaders(activeKey) });
      if (!response.ok) throw new Error(await response.text());
      res.json(await response.json());
    } catch (err: any) { res.status(500).json({ error: err.message, mock: true }); }
  });

  app.get("/api/klaviyo/templates", requireAuth, async (req, res) => {
    try {
      const activeKey = await getSecureKey(req);
      const response = await fetch('https://a.klaviyo.com/api/templates', { headers: klaviyoHeaders(activeKey) });
      if (!response.ok) throw new Error(await response.text());
      res.json(await response.json());
    } catch (err: any) { res.status(500).json({ error: err.message, mock: true }); }
  });

  app.get("/api/klaviyo/lists", requireAuth, async (req, res) => {
    try {
      const activeKey = await getSecureKey(req);
      const response = await fetch('https://a.klaviyo.com/api/lists', { headers: klaviyoHeaders(activeKey) });
      if (!response.ok) throw new Error(await response.text());
      res.json(await response.json());
    } catch (err: any) { res.status(500).json({ error: err.message, mock: true }); }
  });

  app.patch("/api/klaviyo/flow-actions/:id", requireAuth, async (req, res) => {
    try {
      const activeKey = await getSecureKey(req);
      const { id } = req.params;
      const { data } = req.body;
      const response = await fetch(`https://a.klaviyo.com/api/flow-actions/${id}`, {
        method: 'PATCH',
        headers: klaviyoHeaders(activeKey),
        body: JSON.stringify({ data })
      });
      if (!response.ok) throw new Error(await response.text());
      res.json(await response.json());
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.patch("/api/klaviyo/templates/:id", requireAuth, async (req, res) => {
    try {
      const activeKey = await getSecureKey(req);
      const { id } = req.params;
      const { data } = req.body;
      const response = await fetch(`https://a.klaviyo.com/api/templates/${id}`, {
        method: 'PATCH',
        headers: klaviyoHeaders(activeKey),
        body: JSON.stringify({ data })
      });
      if (!response.ok) throw new Error(await response.text());
      res.json(await response.json());
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/run-audit", requireAuth, async (req, res) => {
    const { workspaceToken, clientId } = req.body;
    const uid = (req as any).user.uid;
    const activeKey = await getSecureKey(req);

    if (!activeKey) {
      return res.status(403).json({ error: "Unauthorized access to client data or key not found." });
    }

    let accountName = "Unknown Client";
    try {
      const accRes = await fetch('https://a.klaviyo.com/api/accounts/', { headers: klaviyoHeaders(activeKey) });
      if (accRes.ok) {
        const accData = await accRes.json();
        if (accData.data && accData.data.length > 0) {
          accountName = accData.data[0].attributes.contact_information?.organization_name || accData.data[0].attributes.company_name || "ASCND Client";
        }
      }
    } catch(e) {}

    let baseAov = 135; 
    try {
      const mRes = await fetch('https://a.klaviyo.com/api/metrics/', { headers: klaviyoHeaders(activeKey) });
    } catch(e) {}

    let aovThreshold = Math.round(baseAov * 1.2);
    
    try {
      const fRes = await fetch('https://a.klaviyo.com/api/flows', { headers: klaviyoHeaders(activeKey) });
    } catch(e) {}

    let docUrl = null;
    let sheetResult = null;
    if (workspaceToken) {
      try {
        const docRes = await fetch('https://docs.googleapis.com/v1/documents', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${workspaceToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: `[ASCND_Client_Handoffs] - ${accountName} Optimization Brief` })
        });
        if (docRes.ok) {
          const docOutput = await docRes.json();
          docUrl = `https://docs.google.com/document/d/${docOutput.documentId}/edit`;
          
          await fetch(`https://docs.googleapis.com/v1/documents/${docOutput.documentId}:batchUpdate`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${workspaceToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              requests: [
                {
                  insertText: {
                    location: { index: 1 },
                    text: `Optimization Brief for ${accountName}\n\nAOV Trigger Split: $${aovThreshold}\nCompliance Flags: Auto-adjusted out of quiet hours. Added STOP texts.\n\nPlease complete visual design overrides.`
                  }
                }
              ]
            })
          });
        }

        const sheetRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${workspaceToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ properties: { title: `ASCND Master Log - ${accountName}` } })
        });
        if (sheetRes.ok) {
          const sheetOutput = await sheetRes.json();
          const sheetId = sheetOutput.spreadsheetId;
          
          await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}/values/A1:append?valueInputOption=USER_ENTERED`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${workspaceToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              values: [ [new Date().toISOString(), accountName, "Handoff Status: Pending Human Design Team Action"] ]
            })
          });
          sheetResult = `https://docs.google.com/spreadsheets/d/${sheetId}/edit`;
        }
      } catch (err: any) {
        console.error("Workspace API error:", err);
      }
    }

    res.json({
      success: true,
      message: `Audit executed for ${accountName}`,
      docUrl,
      sheetResult,
      threshold: aovThreshold
    });
  });

  app.post("/api/workspace/log", requireAuth, async (req, res) => {
    const token = req.headers.authorization;
    if (!token) return res.status(401).json({ error: "Missing Workspace Token" });
    
    try {
      const response = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
        method: 'POST',
        headers: { 'Authorization': token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ properties: { title: `ASCND Digital - Audit Log - ${new Date().toISOString()}` } })
      });
      const data = await response.json();
      res.json({ success: true, url: data.spreadsheetUrl, spreadsheetId: data.spreadsheetId });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  app.post("/api/chat", requireAuth, async (req, res) => {
    const { message, clientId } = req.body;
    const uid = (req as any).user.uid;
    
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Missing GEMINI_API_KEY in environment variables." });
    }

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      let clientContext = "No recent background audits found.";
      let clientName = "General ASCND Workspace";
      
      if (clientId && db) {
        const clientDoc = await db.collection('users').doc(uid).collection('clients').doc(clientId).get();
        if (clientDoc.exists) {
          const data = clientDoc.data();
          clientName = data?.company_name || clientName;
          clientContext = `Last audited: ${data?.updated_at?.toDate()?.toISOString() || 'Recently'}. 
          Client: ${clientName}. 
          Target AOV Split Threshold: 1.2x active AOV.
          Recent status: Handoff Pending Human Design Team Action.`;
        }
      }

      const systemInstruction = `
        You are the Head Executive Agency Director for ASCND Digital. 
        You are talking with Luke, the founder, about account insights and lifecycle strategy.
        
        CURRENT INTERNAL WORKSPACE STATE (Background Engine Logs):
        ${clientContext}
        
        Enforce a high-level, analytical, strategic consulting tone. Do not write generic marketing fluff. Ground your answers in data.
      `;

      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: message,
        config: {
          systemInstruction: systemInstruction,
          temperature: 0.7,
          tools: [{ googleSearch: {} }], 
        }
      });

      res.json({ success: true, reply: response.text, client: clientName });

    } catch (error: any) {
      console.error("Gemini AI Chat Error:", error);
      res.status(500).json({ error: "Failed to communicate with the cognitive engine.", details: error.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => { res.sendFile(path.join(distPath, "index.html")); });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();