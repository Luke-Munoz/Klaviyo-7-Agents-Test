import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, onSnapshot, query } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

import { getWorkspaceToken } from '../lib/firebase';

interface Client {
  id: string; // Document ID
  klaviyo_account_id: string;
  company_name: string;
  // encrypted_api_key is stored on the server side, probably here as well
  [key: string]: any;
}

interface AppContextType {
  user: User | null;
  clients: Client[];
  authLoading: boolean;
  selectedClientId: string;
  setSelectedClientId: (id: string) => void;
  workspaceToken: string | null;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [workspaceToken, setWorkspaceToken] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthLoading(false);
      setWorkspaceToken(getWorkspaceToken());
      
      if (!currentUser) {
        setClients([]);
        setSelectedClientId('');
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!user) return;

    const clientsRef = collection(db, 'users', user.uid, 'clients');
    const q = query(clientsRef);

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const dbClients = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Client[];
      setClients(dbClients);
      if (dbClients.length > 0 && (!selectedClientId || !dbClients.find(c => c.klaviyo_account_id === selectedClientId))) {
        setSelectedClientId(dbClients[0].klaviyo_account_id);
      }
    }, (error) => {
      console.error("Error fetching clients snapshot:", error);
    });

    return () => unsubscribe();
  }, [user]);

  return (
    <AppContext.Provider value={{ user, clients, authLoading, selectedClientId, setSelectedClientId, workspaceToken }}>
      {children}
    </AppContext.Provider>
  );
};

export const useAppContext = () => {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error('useAppContext must be used within an AppProvider');
  }
  return context;
};

export const useKlaviyoApi = () => {
  const context = useAppContext();

  const fetchKlaviyo = async (endpoint: string, options: RequestInit = {}) => {
    const client = context.clients.find(c => c.klaviyo_account_id === context.selectedClientId);
    if (!client) throw new Error("No Klaviyo account connected or selected.");

    const token = await auth.currentUser?.getIdToken();
    if (!token) throw new Error("User unauthorized.");

    const headers: any = {
      ...options.headers,
      'Content-Type': 'application/json',
      'x-firebase-token': token,
    };
    if (client.encrypted_api_key) headers['x-klaviyo-key'] = client.encrypted_api_key;
    if (context.workspaceToken) headers['authorization'] = context.workspaceToken;

    const url = new URL(endpoint, window.location.origin);
    url.searchParams.set('clientId', context.selectedClientId);

    return fetch(url.toString(), {
      ...options,
      headers
    });
  };

  return { fetchKlaviyo };
};
