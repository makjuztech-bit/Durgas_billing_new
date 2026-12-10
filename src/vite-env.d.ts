/// <reference types="vite/client" />

declare module 'jsbarcode';

interface Window {
  electronAPI?: {
    printReceipt?: (options: any) => void;
    openExternal?: (url: string) => void;
    getApiUrl?: () => string;
    isElectron?: boolean;
    platform?: string;
    version?: string;
  };
}
