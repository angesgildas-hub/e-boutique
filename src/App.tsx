import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import { auth, db, onAuthStateChanged, User, signInWithPopup, signInWithRedirect, getRedirectResult, googleProvider, signOut, onSnapshot, doc, setDoc, logAction, getDoc, serverTimestamp, collection, addDoc } from './lib/firebase';
import { Capacitor } from '@capacitor/core';
import { Dashboard } from './components/Dashboard';
import { Products } from './components/Products';
import { Orders } from './components/Orders';
import { Customers } from './components/Customers';
import { Expenses } from './components/Expenses';
import { LayoutDashboard, Package, ShoppingCart, Users, LogOut, LogIn, Store, Settings as SettingsIcon, Shield, Receipt, Clock, XCircle, Smartphone } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { motion, AnimatePresence } from 'motion/react';
import { Settings } from './components/Settings';
import { SuperAdmin } from './components/SuperAdmin';
import { AdminDashboard } from './components/AdminDashboard';
import { Comptabilite } from './components/Comptabilite';
import { MobileTransactions } from './components/MobileTransactions';
import { Logo } from './components/Logo';
import { ShopSettings } from './types';
import { getShopSettings } from './lib/utils';
import { LicenseActivation } from './components/LicenseActivation';
import { isSuperAdmin, SUPER_ADMIN_EMAIL } from './lib/firebase';

function Navbar({ user, shopSettings, globalSettings }: { user: User | null, shopSettings: ShopSettings | null, globalSettings: ShopSettings | null }) {
  const location = useLocation();
  
  let navItems = [
    { name: 'Tableau de bord', path: '/dashboard', icon: LayoutDashboard },
    { name: 'Produits', path: '/products', icon: Package },
    { name: 'Commandes', path: '/orders', icon: ShoppingCart },
    { name: 'Clients', path: '/customers', icon: Users },
    { name: 'Dépenses', path: '/expenses', icon: Receipt },
    { name: 'Trans. Mobiles', path: '/mobile-transactions', icon: Smartphone },
    { name: 'Paramètres', path: '/settings', icon: SettingsIcon },
  ];

  if (isSuperAdmin(user)) {
    navItems = [
      { name: 'Tableau de bord', path: '/dashboard', icon: LayoutDashboard },
      { name: 'Comptabilité', path: '/comptabilite', icon: Receipt },
      { name: 'Super Admin', path: '/super-admin', icon: Shield },
      { name: 'Paramètres', path: '/settings', icon: SettingsIcon },
    ];
  }

  if (!user) return null;

  return (
    <nav className="fixed bottom-0 sm:top-0 sm:bottom-auto left-0 w-full sm:w-64 sm:h-full bg-indigo-700 sm:border-t-0 px-4 py-3 sm:py-8 z-50">
      <div className="hidden sm:flex items-center gap-3 mb-10 px-2">
        <Logo size={40} className="text-white drop-shadow-lg" src={shopSettings?.logoUrl || globalSettings?.logoUrl} />
        <span className="font-bold text-xl tracking-tight text-white uppercase">{shopSettings?.name || 'E-Boutique'}</span>
      </div>

      <div className="flex sm:flex-col justify-around sm:justify-start gap-1 sm:gap-2 h-full sm:h-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col sm:flex-row items-center gap-1 sm:gap-3 px-3 py-2 sm:py-3 rounded-2xl transition-all duration-200 ${
                isActive 
                  ? 'text-white bg-white/10' 
                  : 'text-indigo-100 hover:text-white hover:bg-white/5'
              }`}
            >
              <Icon size={20} strokeWidth={isActive ? 2.5 : 2} />
              <span className={`text-[10px] sm:text-sm font-medium ${isActive ? 'text-white' : ''}`}>
                {item.name}
              </span>
            </Link>
          );
        })}

        <button
          onClick={() => signOut(auth)}
          className="flex flex-col sm:flex-row items-center gap-1 sm:gap-3 px-3 py-2 sm:py-3 rounded-2xl text-indigo-100 hover:text-white hover:bg-white/5 transition-all duration-200 sm:mt-auto"
        >
          <LogOut size={20} />
          <span className="text-[10px] sm:text-sm font-medium">Déconnexion</span>
        </button>
      </div>
    </nav>
  );
}

function Login({ shopSettings, globalSettings }: { shopSettings: ShopSettings | null, globalSettings: ShopSettings | null }) {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async () => {
    const isNative = Capacitor.isNativePlatform();
    console.log('Login attempt, native:', isNative);
    
    setLoading(true);
    try {
      // Pour les environnements mobiles (APK), le popup peut être bloqué par le WebView.
      // Sur le web, l'utilisateur peut aussi avoir un bloqueur.
      try {
        const result = await signInWithPopup(auth, googleProvider);
        if (result.user) {
          await logAction(result.user, 'Connexion', 'Authentification', result.user.uid, 'Utilisateur connecté');
          toast.success('Connexion réussie !');
          navigate('/dashboard');
        }
      } catch (error: any) {
        if (error.code === 'auth/popup-blocked') {
          console.warn('Popup blocked, falling back to redirect...');
          toast.loading('Fenêtre bloquée, redirection en cours...', { id: 'auth-loading' });
          await signInWithRedirect(auth, googleProvider);
          return; // The redirect will happen, no need to continue here
        }
        throw error; // Rethrow to main catch block
      }
    } catch (error: any) {
      toast.dismiss('auth-loading');
      if (error.code === 'auth/popup-closed-by-user' || error.code === 'auth/cancelled-popup-request') {
        return;
      }
      console.error('Login error:', error);
      const origin = window.location.origin;
      if (error.code === 'auth/unauthorized-domain') {
        toast.error(`Erreur : Domaine "${origin}" non autorisé. Dans la console Firebase, ajoutez simplement "localhost" (sans http) dans : Authentification > Paramètres > Domaines autorisés.`, { duration: 10000 });
      } else if (error.message?.includes('missing initial state')) {
        toast.error('Erreur de session (état manquant). Réessayez. Si le problème persiste dans l\'APK, vérifiez que "localhost" est autorisé dans Firebase.');
      } else if (error.code === 'auth/operation-not-allowed') {
        toast.error('Erreur : Connexion Google non activée dans Firebase.');
      } else if (error.code === 'auth/invalid-api-key') {
        toast.error('Erreur : Clé API Firebase invalide.');
      } else if (error.code === 'auth/network-request-failed') {
        toast.error('Erreur réseau : Impossible de contacter Firebase. Vérifiez votre connexion.');
      } else {
        toast.error('Erreur de connexion : ' + (error.message || 'Problème inconnu'));
      }
    } finally {
      if (!isNative) {
        setLoading(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-slate-950 overflow-hidden">
      {/* Animated Background Elements */}
      <div className="absolute inset-0 z-0">
        <motion.div 
          animate={{ 
            scale: [1, 1.2, 1],
            rotate: [0, 90, 0],
            x: [0, 50, 0],
            y: [0, 30, 0]
          }}
          transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
          className="absolute -top-24 -left-24 w-96 h-96 bg-indigo-600/20 rounded-full blur-[100px]"
        />
        <motion.div 
          animate={{ 
            scale: [1, 1.3, 1],
            rotate: [0, -60, 0],
            x: [0, -40, 0],
            y: [0, -50, 0]
          }}
          transition={{ duration: 25, repeat: Infinity, ease: "linear" }}
          className="absolute -bottom-32 -right-32 w-[500px] h-[500px] bg-blue-600/20 rounded-full blur-[120px]"
        />
        <div className="absolute inset-0 bg-[radial-gradient(#ffffff05_1px,transparent_1px)] [background-size:32px_32px]" />
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 30, scale: 0.95 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="relative z-10 w-full max-w-md px-6"
      >
        <div className="bg-white/5 backdrop-blur-2xl rounded-[3rem] p-10 border border-white/10 shadow-2xl overflow-hidden group">
          {/* Decorative shine effect */}
          <div className="absolute -top-[150%] -left-[150%] w-[400%] h-[400%] bg-gradient-to-br from-white/10 via-transparent to-transparent rotate-45 pointer-events-none group-hover:animate-pulse transition-all duration-1000" />
          
          <div className="flex flex-col items-center text-center">
            <motion.div 
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 260, damping: 20, delay: 0.3 }}
              className="relative mb-8"
            >
              <div className="absolute inset-0 bg-indigo-500 rounded-[2rem] blur-2xl opacity-20 animate-pulse" />
              <div className="relative bg-white/10 p-5 rounded-[2.5rem] border border-white/20 shadow-xl backdrop-blur-md">
                <Logo size={70} className="text-white filter drop-shadow-2xl" src={shopSettings?.logoUrl || globalSettings?.logoUrl} />
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5 }}
            >
              <h1 className="text-4xl font-black text-white tracking-tight mb-3">
                {shopSettings?.name || 'E-BOUTIQUE MANAGER'}
              </h1>
              <p className="text-indigo-100/60 font-medium text-lg leading-relaxed mb-10 px-4">
                La solution ultime pour la gestion intelligente de votre boutique.
              </p>
            </motion.div>
            
            <motion.button
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.7 }}
              onClick={handleLogin}
              disabled={loading}
              whileHover={{ scale: 1.02, backgroundColor: "rgba(255, 255, 255, 1)", color: "#000" }}
              whileTap={{ scale: 0.98 }}
              className="w-full h-16 bg-white text-slate-950 rounded-2xl font-black flex items-center justify-center gap-4 transition-all shadow-xl shadow-white/10 disabled:opacity-50 disabled:grayscale"
            >
              {loading ? (
                <div className="w-6 h-6 border-4 border-slate-900/30 border-t-slate-900 rounded-full animate-spin" />
              ) : (
                <>
                  <div className="w-8 h-8 bg-slate-50 rounded-lg flex items-center justify-center shadow-sm">
                    <svg viewBox="0 0 24 24" className="w-5 h-5" xmlns="http://www.w3.org/2000/svg">
                      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
                      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.66l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
                    </svg>
                  </div>
                  <span className="text-lg">Entrer avec Google</span>
                </>
              )}
            </motion.button>

            <motion.p 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 1 }}
              className="mt-8 text-white/30 text-xs font-bold uppercase tracking-[0.3em]"
            >
              Propulsé par G-TECH-LAB
            </motion.p>
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function PasswordSetup({ shopSettings, user }: { shopSettings: ShopSettings, user: User }) {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 4) {
      toast.error('Le mot de passe doit faire au moins 4 caractères');
      return;
    }
    if (password !== confirm) {
      toast.error('Les mots de passe ne correspondent pas');
      return;
    }

    setLoading(true);
    try {
      const dataToSave = {
        name: shopSettings.name || 'Ma Boutique',
        phone: shopSettings.phone || '+228 90 00 00 00',
        email: shopSettings.email || '',
        address: shopSettings.address || 'Lomé-TOGO',
        logoUrl: shopSettings.logoUrl || '',
        settingsPassword: password
      };
      
      await setDoc(doc(db, 'settings', user.uid), dataToSave);
      await logAction(user, 'Configuration', 'Sécurité', user.uid, 'Définition du mot de passe de sécurité');
      toast.success('Mot de passe de sécurité défini !');
    } catch (error: any) {
      console.error('Erreur PasswordSetup:', error);
      toast.error('Erreur lors de la définition du mot de passe: ' + (error.message || 'Problème de permission Firestore'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
      <motion.div
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white w-full max-w-md rounded-[2.5rem] p-8 shadow-2xl overflow-hidden relative"
      >
        <div className="absolute top-0 left-0 w-full h-2 bg-indigo-600" />
        <div className="w-16 h-16 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center mb-6">
          <Shield size={32} />
        </div>
        <h2 className="text-2xl font-black text-slate-800 mb-2">Sécurisez votre boutique</h2>
        <p className="text-slate-500 mb-8 font-medium">Définissez un mot de passe pour protéger l'accès aux paramètres sensibles.</p>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">Mot de passe de sécurité</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-mono"
              placeholder="••••"
              required
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">Confirmer le mot de passe</label>
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-mono"
              placeholder="••••"
              required
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="w-full h-14 bg-indigo-600 text-white font-black rounded-2xl shadow-xl shadow-indigo-200 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:scale-100 mt-4"
          >
            {loading ? 'Activation...' : 'Activer la sécurité'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}

function PasswordGate({ 
  shopSettings, 
  user, 
  onUnlock 
}: { 
  shopSettings: ShopSettings, 
  user: User, 
  onUnlock: () => void 
}) {
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    
    setTimeout(() => {
      if (password === shopSettings.settingsPassword) {
        toast.success('Boutique déverrouillée avec succès !');
        onUnlock();
      } else {
        toast.error('Mot de passe incorrect');
      }
      setLoading(false);
    }, 600);
  };

  return (
    <div className="fixed inset-0 z-[150] bg-slate-950 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[radial-gradient(#ffffff05_1px,transparent_1px)] [background-size:32px_32px]" />
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[400px] h-[400px] bg-indigo-600/10 rounded-full blur-[80px]" />

      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 0.4 }}
        className="bg-white w-full max-w-md rounded-[3rem] p-8 sm:p-10 shadow-2xl relative overflow-hidden text-center border border-slate-100"
      >
        <div className="absolute top-0 left-0 w-full h-2 bg-indigo-600 animate-pulse" />
        
        <div className="w-20 h-20 bg-indigo-50 text-indigo-600 rounded-[2rem] flex items-center justify-center mx-auto mb-6 shadow-indigo-100 shadow-md">
          <Shield size={36} className="animate-pulse" />
        </div>

        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mb-2">
          Boutique Verrouillée
        </h2>
        
        <p className="text-slate-500 mb-8 font-medium text-sm sm:text-base px-2">
          Entrez le mot de passe de configuration de la boutique <span className="font-bold text-slate-800">"{shopSettings.name}"</span> pour déverrouiller l'accès.
        </p>

        <form onSubmit={handleUnlock} className="space-y-4 text-left">
          <div className="space-y-1.5">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2">
              Mot de passe de sécurité
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-mono text-center tracking-widest text-lg"
              placeholder="••••"
              required
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-14 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-2xl shadow-xl shadow-indigo-150 transition-all hover:scale-[1.01] active:scale-95 disabled:opacity-50 disabled:scale-100 mt-2 flex items-center justify-center cursor-pointer"
          >
            {loading ? (
              <div className="w-6 h-6 border-3 border-white border-t-transparent rounded-full animate-spin" />
            ) : (
              'Déverrouiller l\'accès'
            )}
          </button>
        </form>

        <button 
          onClick={() => signOut(auth)}
          className="mt-6 text-xs font-bold text-slate-400 hover:text-rose-500 uppercase tracking-widest transition-colors cursor-pointer"
        >
          Se déconnecter
        </button>
      </motion.div>
    </div>
  );
}

function AccessRestricted({ title, message, icon: Icon, color = 'bg-amber-500' }: { title: string, message: string, icon: any, color?: string }) {
  return (
    <div className="fixed inset-0 z-[200] bg-slate-950 flex items-center justify-center p-6">
      <div className="absolute inset-0 bg-[radial-gradient(#ffffff05_1px,transparent_1px)] [background-size:32px_32px]" />
      <motion.div 
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white max-w-lg w-full rounded-[3rem] p-10 text-center shadow-2xl relative overflow-hidden"
      >
        <div className={`w-24 h-24 ${color} text-white rounded-[2rem] flex items-center justify-center mx-auto mb-8 shadow-xl`}>
          <Icon size={48} />
        </div>
        <h2 className="text-3xl font-black text-slate-900 mb-4 tracking-tight">{title}</h2>
        <p className="text-slate-500 font-medium text-lg leading-relaxed mb-8">{message}</p>
        <button 
          onClick={() => signOut(auth)}
          className="w-full h-16 bg-slate-900 text-white rounded-2xl font-black flex items-center justify-center gap-3 hover:bg-slate-800 transition-all active:scale-95"
        >
          <LogOut size={20} />
          Se déconnecter
        </button>
      </motion.div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isDark, setIsDark] = useState(() => localStorage.getItem('theme') === 'dark');
  const [shopSettings, setShopSettings] = useState<ShopSettings | null>(null);
  const [globalSettings, setGlobalSettings] = useState<ShopSettings | null>(null);
  const [isUnlocked, setIsUnlocked] = useState(false);

  useEffect(() => {
    if (user) {
      setIsUnlocked(sessionStorage.getItem(`unlocked_${user.uid}`) === 'true');
    } else {
      setIsUnlocked(false);
    }
  }, [user]);

  // Listen to global settings reactively (e.g. settings/shop)
  useEffect(() => {
    const unsubGlobal = onSnapshot(doc(db, 'settings', 'shop'), (snap) => {
      if (snap.exists()) {
        setGlobalSettings(snap.data() as ShopSettings);
      }
    }, (error) => {
      console.warn('Erreur lors de la récupération des paramètres globaux:', error);
    });
    return () => unsubGlobal();
  }, []);

  // Synchronize Super Admin settings with /settings/shop to propagate updates
  useEffect(() => {
    if (user && isSuperAdmin(user) && shopSettings) {
      const syncSuperAdminSettings = async () => {
        try {
          const globalRef = doc(db, 'settings', 'shop');
          const globalSnap = await getDoc(globalRef);
          
          let needsUpdate = false;
          if (globalSnap.exists()) {
            const globalData = globalSnap.data();
            if (globalData.logoUrl !== shopSettings.logoUrl || globalData.name !== shopSettings.name) {
              needsUpdate = true;
            }
          } else {
            needsUpdate = true;
          }

          if (needsUpdate) {
            await setDoc(globalRef, {
              name: shopSettings.name || 'E-BOUTIQUE MANAGER',
              phone: shopSettings.phone || '+228 90 00 00 00',
              email: shopSettings.email || '',
              address: shopSettings.address || 'Lomé-TOGO',
              logoUrl: shopSettings.logoUrl || '',
              settingsPassword: shopSettings.settingsPassword || '',
              biometricsEnabled: !!shopSettings.biometricsEnabled,
              isActivated: !!shopSettings.isActivated,
              ownerEmail: 'anges.gildas@gmail.com',
              updatedAt: serverTimestamp()
            }, { merge: true });
            console.log('Paramètres du Super Admin synchronisés avec les paramètres globaux.');
          }
        } catch (e) {
          console.error('Erreur de synchronisation Super Admin:', e);
        }
      };
      
      syncSuperAdminSettings();
    }
  }, [user, shopSettings]);

  useEffect(() => {
    async function initShop() {
      try {
        const settings = await getShopSettings(user?.uid);
        setShopSettings(settings);
      } catch (err) {
        console.error('Erreur initShop:', err);
      }
    }
    
    initShop();

    // Listen to global settings if no user, or user settings if logged in
    const docId = user?.uid || 'shop';
    const unsubShop = onSnapshot(doc(db, 'settings', docId), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as ShopSettings;
        const nameMatches = (n: string) => {
          const lower = n.toLowerCase();
          return lower.includes('josue') && lower.includes('akao');
        };

        if (nameMatches(data.name)) {
          const updatedData = { ...data, name: 'E-BOUTIQUE MANAGER' };
          // Only update if we have permissions (user logged in)
          if (user?.uid === docId) {
            setDoc(doc(db, 'settings', docId), updatedData);
          }
          setShopSettings(updatedData);
        } else {
          setShopSettings(data);
        }
      } else if (!user) {
        // If global doesn't exist, we fallback in getShopSettings already
      }
    }, (error) => {
      console.warn('Erreur lors de la récupération des paramètres:', error);
    });

    return () => unsubShop();
  }, [user]);

  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDark]);

  useEffect(() => {
    let timeout: NodeJS.Timeout;

    const resetTimer = () => {
      if (timeout) clearTimeout(timeout);
      if (user) {
        timeout = setTimeout(() => {
          signOut(auth);
          toast('Session expirée après 15 minutes d\'inactivité', { icon: '⏰' });
        }, 15 * 60 * 1000); // 15 minutes
      }
    };

    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    events.forEach(event => document.addEventListener(event, resetTimer));

    resetTimer();

    return () => {
      if (timeout) clearTimeout(timeout);
      events.forEach(event => document.removeEventListener(event, resetTimer));
    };
  }, [user]);

  useEffect(() => {
    const checkRedirect = async () => {
      try {
        const result = await getRedirectResult(auth);
        if (result?.user) {
          await logAction(result.user, 'Connexion', 'Authentification', result.user.uid, 'Utilisateur connecté via Redirect');
          toast.success('Connexion réussie !');
        }
      } catch (error: any) {
        // Silencing this specific error as it often happens on startup in hybrid environments
        if (error.message?.includes('missing initial state')) {
          console.log('Redirect result: missing state (normal if no redirect was initiated)');
          return;
        }
        
        console.error('Redirect error:', error);
        if (error.code === 'auth/unauthorized-domain') {
          const origin = window.location.origin;
          toast.error(`Erreur : domaine "${origin}" non autorisé dans Firebase.`);
        }
      }
    };
    checkRedirect();
    
    const unsubscribe = onAuthStateChanged(auth, async (userData) => {
      if (userData) {
        // Ensure settings exist for the user (handles both popup and redirect)
        try {
          const snap = await getDoc(doc(db, 'settings', userData.uid));
          if (!snap.exists()) {
            const rawName = userData.displayName || 'E-BOUTIQUE MANAGER';
            const lowerName = rawName.toLowerCase();
            const isJosue = lowerName.includes('josue') && lowerName.includes('akao');
            const finalName = isJosue ? 'E-BOUTIQUE MANAGER' : rawName;
            
            await setDoc(doc(db, 'settings', userData.uid), {
              name: finalName,
              ownerEmail: userData.email,
              status: 'pending',
              createdAt: serverTimestamp(),
              isActivated: false,
              isDeactivated: false
            });
            await logAction(userData, 'Création compte', 'Authentification', userData.uid, 'Nouveau compte créé via Google');

            // Envoi de l'email de notification automatique à l'admin principal
            try {
              await addDoc(collection(db, 'mails'), {
                to: SUPER_ADMIN_EMAIL,
                message: {
                  subject: `Nouvelle demande d'inscription : ${finalName}`,
                  html: `
                    <div style="font-family: sans-serif; padding: 20px; color: #1e293b;">
                      <h2 style="color: #4f46e5;">Nouvelle boutique en attente d'approbation !</h2>
                      <p>Une nouvelle boutique s'est inscrite sur la plateforme :</p>
                      <ul style="list-style: none; padding: 0;">
                        <li><strong>Nom de la boutique :</strong> ${finalName}</li>
                        <li><strong>Email du propriétaire :</strong> ${userData.email || 'Non renseigné'}</li>
                        <li><strong>Date :</strong> ${new Date().toLocaleString('fr-FR')}</li>
                      </ul>
                      <p>Rendez-vous sur votre espace Super Admin pour examiner et approuver cette demande.</p>
                      <p style="margin-top: 20px; font-size: 12px; color: #64748b;">E-BOUTIQUE MANAGER Système de Notification</p>
                    </div>
                  `
                },
                createdAt: serverTimestamp()
              });
              console.log('Notification email pour l\'administrateur enregistrée dans Firestore.');
            } catch (err) {
              console.warn('Erreur lors de la sauvegarde du mail de notification dans Firestore :', err);
            }

            // Envoi automatique direct via l'API Resend de notification à l'admin principal si configuré
            try {
              const configRef = doc(db, 'settings', 'email_config');
              const configSnap = await getDoc(configRef);
              if (configSnap.exists()) {
                const config = configSnap.data();
                const apiKey = config.resendApiKey;
                const fromEmail = config.fromEmail || 'onboarding@resend.dev';
                const fromName = config.fromName || 'E-BOUTIQUE MANAGER';

                if (apiKey) {
                  await fetch('https://api.resend.com/emails', {
                    method: 'POST',
                    headers: {
                      'Authorization': `Bearer ${apiKey}`,
                      'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                      from: `${fromName} <${fromEmail}>`,
                      to: [SUPER_ADMIN_EMAIL],
                      subject: `⚠️ Nouvelle demande d'inscription : ${finalName}`,
                      html: `
                        <div style="font-family: sans-serif; padding: 30px; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #f1f5f9; border-radius: 20px; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.05); background-color: #ffffff;">
                          <div style="text-align: center; margin-bottom: 24px;">
                            <div style="display: inline-block; padding: 12px; background-color: #fef3c7; border-radius: 16px;">
                              <span style="font-size: 24px;">📥</span>
                            </div>
                          </div>
                          <h2 style="color: #4f46e5; text-align: center; font-size: 22px; font-weight: 800; margin-top: 0; font-family: sans-serif;">Nouvelle inscription</h2>
                          <p style="font-size: 14px; line-height: 1.6; color: #334155; margin-bottom: 16px; font-family: sans-serif;">
                            Une nouvelle boutique vient de s'inscrire sur la plateforme et attend votre approbation.
                          </p>
                          <div style="background-color: #f8fafc; border-radius: 12px; padding: 16px; margin-bottom: 24px; font-family: sans-serif;">
                            <table style="width: 100%; font-size: 13px; color: #475569; border-collapse: collapse;">
                              <tr>
                                <td style="padding: 6px 0; font-weight: bold; color: #0f172a; width: 40%; font-family: sans-serif;">Nom de la boutique :</td>
                                <td style="padding: 6px 0; font-family: sans-serif;">${finalName}</td>
                              </tr>
                              <tr>
                                <td style="padding: 6px 0; font-weight: bold; color: #0f172a; font-family: sans-serif;">Propriétaire :</td>
                                <td style="padding: 6px 0; font-family: sans-serif;">${userData.email || 'Non renseigné'}</td>
                              </tr>
                              <tr>
                                <td style="padding: 6px 0; font-weight: bold; color: #0f172a; font-family: sans-serif;">Date d'inscription :</td>
                                <td style="padding: 6px 0; font-family: sans-serif;">${new Date().toLocaleString('fr-FR')}</td>
                              </tr>
                            </table>
                          </div>
                          <div style="text-align: center; margin-bottom: 24px;">
                            <a href="${window.location.origin}" style="display: inline-block; padding: 12px 24px; background-color: #4f46e5; color: #ffffff; text-decoration: none; font-weight: 700; border-radius: 12px; font-size: 13px; font-family: sans-serif;">Accéder à l'interface Super Admin</a>
                          </div>
                          <hr style="border: none; border-top: 1px solid #f1f5f9; margin: 20px 0;" />
                          <p style="font-size: 11px; color: #94a3b8; text-align: center; margin-bottom: 0; font-family: sans-serif;">
                            Ceci est un message de notification automatique envoyé par le système.
                          </p>
                        </div>
                      `
                    })
                  });
                  console.log('E-mail notification de nouvelle inscription envoyé à l\'admin.');
                }
              }
            } catch (errSync) {
              console.error('Erreur lors de l\'envoi direct de notification à l\'admin :', errSync);
            }
          }
        } catch (err) {
          console.error('Error during user setup:', err);
        }
      } else {
        // Clear all unlocked flags from sessionStorage on signout
        for (let i = 0; i < sessionStorage.length; i++) {
          const key = sessionStorage.key(i);
          if (key && key.startsWith('unlocked_')) {
            sessionStorage.removeItem(key);
          }
        }
      }
      setUser(userData);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-3 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-gray-50 flex flex-col sm:flex-row">
        {user && (
          <div className="sm:hidden flex items-center justify-between bg-indigo-700 px-6 py-4 fixed top-0 left-0 w-full z-40 shadow-lg">
            <div className="flex items-center gap-3">
              <Logo size={32} className="text-white" src={shopSettings?.logoUrl || globalSettings?.logoUrl} />
              <span className="font-bold text-lg text-white uppercase truncate max-w-[150px]">{shopSettings?.name || 'E-BOUTIQUE MANAGER'}</span>
            </div>
          </div>
        )}
        {user && !isSuperAdmin(user) && shopSettings && !shopSettings.isActivated && (
          <LicenseActivation user={user} shopSettings={shopSettings} />
        )}
        {user && !isSuperAdmin(user) && shopSettings && shopSettings.isActivated && !shopSettings.settingsPassword && (
          <PasswordSetup shopSettings={shopSettings} user={user} />
        )}
        {user && shopSettings && shopSettings.settingsPassword && !isUnlocked && (
          <PasswordGate 
            shopSettings={shopSettings} 
            user={user} 
            onUnlock={() => {
              sessionStorage.setItem(`unlocked_${user.uid}`, 'true');
              setIsUnlocked(true);
            }} 
          />
        )}
        <Navbar user={user} shopSettings={shopSettings} globalSettings={globalSettings} />
        <main className={`flex-1 w-full p-4 sm:p-8 sm:ml-64 mt-16 sm:mt-0 mb-20 sm:mb-0 max-w-7xl mx-auto`}>
          {user && !isSuperAdmin(user) && shopSettings?.status === 'pending' && (
            <AccessRestricted 
              title="Inscription en attente" 
              message="Votre inscription est en cours d'analyse par notre équipe. Vous recevrez un accès complet dès que votre compte sera approuvé."
              icon={Clock}
              color="bg-amber-500"
            />
          )}
          {user && !isSuperAdmin(user) && shopSettings?.status === 'rejected' && (
            <AccessRestricted 
              title="Accès refusé" 
              message="Votre demande d'inscription n'a pas été retenue. Veuillez contacter l'administrateur pour plus d'informations au +228 97410055."
              icon={XCircle}
              color="bg-red-500"
            />
          )}
          {user && !isSuperAdmin(user) && shopSettings?.isDeactivated && (
            <AccessRestricted 
              title="Compte désactivé" 
              message="Votre boutique a été temporairement désactivée. Veuillez contacter le support technique pour la réactivation."
              icon={Shield}
              color="bg-slate-900"
            />
          )}
          <AnimatePresence mode="wait">
            <Routes>
              {!user ? (
                <Route path="*" element={<Login shopSettings={shopSettings} globalSettings={globalSettings} />} />
              ) : (
                <>
                  <Route path="/" element={<Navigate to="/dashboard" replace />} />
                  <Route path="/dashboard" element={isSuperAdmin(user) ? <AdminDashboard user={user} /> : <Dashboard user={user} />} />
                  <Route path="/products" element={<Products user={user} />} />
                  <Route path="/orders" element={<Orders user={user} />} />
                  <Route path="/customers" element={<Customers user={user} />} />
                  <Route path="/expenses" element={<Expenses user={user} />} />
                  <Route path="/comptabilite" element={<Comptabilite user={user} />} />
                  <Route path="/mobile-transactions" element={<MobileTransactions user={user} />} />
                  <Route path="/settings" element={<Settings user={user} isDark={isDark} setIsDark={setIsDark} />} />
                  {isSuperAdmin(user) && <Route path="/super-admin" element={<SuperAdmin user={user} />} />}
                  <Route path="*" element={<Navigate to="/dashboard" replace />} />
                </>
              )}
            </Routes>
          </AnimatePresence>
        </main>
        <Toaster position="top-center" reverseOrder={false} />
      </div>
    </BrowserRouter>
  );
}
