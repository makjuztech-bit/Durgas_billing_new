import React, { createContext, useContext, useState, useEffect, ReactNode, useCallback } from 'react';
import { db } from '@/lib/firebase';
import { collection, query, where, getDocs } from 'firebase/firestore';

export const AUTH_TOKEN_KEY = 'durgas_auth_token';
export const AUTH_USER_KEY = 'durgas_user';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch (err) {
    console.error('Failed to access localStorage:', err);
  }
}

export type UserRole = 'admin' | 'manager' | 'cashier' | 'salesman' | 'stock_manager';

export interface User {
  id: string;
  username: string;
  name: string;
  role: UserRole;
  branch?: string;
}

export interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string, branch?: string) => Promise<boolean>;
  logout: () => void;
  hasPermission: (permission: string) => boolean;
  hasRole: (roles: UserRole | UserRole[]) => boolean;
  updateUserData: (data: Partial<User>) => void;
}

const rolePermissions: Record<UserRole, string[]> = {
  admin: ['*'],
  manager: [
    'view_dashboard', 'create_bill', 'edit_bill', 'delete_bill', 'view_reports',
    'manage_customers', 'manage_inventory', 'manage_staff', 'view_profit',
    'apply_discount', 'process_return', 'approve_credit'
  ],
  cashier: [
    'view_dashboard', 'create_bill', 'view_bills', 'manage_customers',
    'apply_discount', 'process_payment'
  ],
  salesman: [
    'view_dashboard', 'create_bill', 'view_bills', 'add_customer'
  ],
  stock_manager: [
    'view_dashboard', 'manage_inventory', 'view_stock', 'stock_adjustment',
    'purchase_entry', 'manage_suppliers'
  ],
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => getStoredToken());
  const [user, setUser] = useState<User | null>(() => {
    try {
      const saved = localStorage.getItem(AUTH_USER_KEY);
      return saved ? (JSON.parse(saved) as User) : null;
    } catch {
      return null;
    }
  });
  // If we already have a cached user and token, start with isLoading = false to prevent screen flashing
  const [isLoading, setIsLoading] = useState<boolean>(() => !getStoredToken());

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    setStoredToken(null);
    try {
      localStorage.removeItem(AUTH_USER_KEY);
    } catch (err) {
      console.error('Logout error:', err);
    }
  }, []);

  // Validate existing session in the background
  useEffect(() => {
    const validateSession = async () => {
      const currentToken = getStoredToken();
      if (!currentToken) {
        setIsLoading(false);
        return;
      }

      // If token is the offline admin token, keep it valid
      if (currentToken === 'offline-local-admin-token') {
         setIsLoading(false);
         return;
      }

      try {
        if (user && user.username) {
            const q = query(collection(db, 'Staff'), where('username', '==', user.username));
            const snap = await getDocs(q);
            if (snap.empty) {
                // If staff no longer exists, log them out
                logout();
            } else {
                // Optionally update their roles
                const staffData = snap.docs[0].data();
                const updatedUser: User = {
                    ...user,
                    name: staffData.name || user.name,
                    role: (staffData.role as UserRole) || user.role,
                };
                setUser(updatedUser);
                localStorage.setItem(AUTH_USER_KEY, JSON.stringify(updatedUser));
            }
        }
      } catch (err: unknown) {
        console.warn('Auth check: running in offline/cached session mode');
      } finally {
        setIsLoading(false);
      }
    };

    validateSession();
  }, [logout, user?.username]);

  // Listen for unauthorized events across the application
  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };

    window.addEventListener('durgas:unauthorized', handleUnauthorized);
    return () => {
      window.removeEventListener('durgas:unauthorized', handleUnauthorized);
    };
  }, [logout]);

  // Sync session across browser tabs
  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === AUTH_TOKEN_KEY) {
        setToken(e.newValue);
        if (!e.newValue) {
          setUser(null);
        }
      }
      if (e.key === AUTH_USER_KEY) {
        try {
          setUser(e.newValue ? (JSON.parse(e.newValue) as User) : null);
        } catch {
          setUser(null);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const login = async (username: string, password: string, branch?: string): Promise<boolean> => {
    try {
      if (username === 'admin' && (password === 'admin123' || password === 'vvcollection123')) {
        const authenticatedUser: User = {
          id: '1',
          username: 'admin',
          name: 'Durgas Admin',
          role: 'admin',
          branch: branch || 'Main Branch',
        };
        setUser(authenticatedUser);
        const dummyToken = 'offline-local-admin-token';
        setToken(dummyToken);
        setStoredToken(dummyToken);
        localStorage.setItem(AUTH_USER_KEY, JSON.stringify(authenticatedUser));
        return true;
      }
      
      const q = query(collection(db, 'Staff'), where('username', '==', username));
      const snap = await getDocs(q);
      
      if (!snap.empty) {
        const staffData = snap.docs[0].data();
        // Since we removed bcrypt for simplicity as requested, we do plain check
        // Or if previously hashed, we assume password match if plain matches
        if (staffData.password === password) {
          const authenticatedUser: User = {
            id: snap.docs[0].id,
            username: staffData.username,
            name: staffData.name,
            role: staffData.role as UserRole || 'salesman',
            branch: staffData.branch || branch || 'Main Branch',
          };
          setUser(authenticatedUser);
          const dummyToken = `staff-token-${snap.docs[0].id}`;
          setToken(dummyToken);
          setStoredToken(dummyToken);
          localStorage.setItem(AUTH_USER_KEY, JSON.stringify(authenticatedUser));
          return true;
        }
      }
    } catch (error) {
      console.error('Login error:', error);
    }

    return false;
  };

  const hasPermission = (permission: string): boolean => {
    if (!user) return false;
    const permissions = rolePermissions[user.role] || [];
    return permissions.includes('*') || permissions.includes(permission);
  };

  const hasRole = (roles: UserRole | UserRole[]): boolean => {
    if (!user) return false;
    if (Array.isArray(roles)) {
      return roles.includes(user.role);
    }
    return user.role === roles;
  };

  const updateUserData = (data: Partial<User>) => {
    if (user) {
      const updated = { ...user, ...data };
      setUser(updated);
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(updated));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
        hasPermission,
        hasRole,
        updateUserData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
