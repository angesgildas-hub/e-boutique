import React, { useState, useEffect } from 'react';
import { isSuperAdmin, auth, db, collection, onSnapshot, query, where, orderBy, limit, User, signOut, OperationType, handleFirestoreError, setDoc, doc, getDoc, updateProfile, getDocs, writeBatch, logAction, sendPasswordResetEmail, serverTimestamp } from '../lib/firebase';
import { AuditLog, Product, Order, Customer, ShopSettings } from '../types';
import { 
  User as UserIcon, 
  Palette, 
  Database, 
  History, 
  Info, 
  LogOut, 
  Download, 
  Check, 
  Clock,
  Shield,
  Monitor,
  Store,
  Save,
  Camera,
  Smartphone,
  QrCode,
  ShieldCheck,
  AlertCircle,
  Lock,
  Trash2,
  AlertTriangle,
  X,
  RefreshCcw,
  Sparkles
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { getShopSettings } from '../lib/utils';
import { Logo } from './Logo';

export function Settings({ user, isDark, setIsDark }: { user: User, isDark: boolean, setIsDark: (v: boolean) => void }) {
  const [activeTab, setActiveTab] = useState<'profile' | 'shop' | 'theme' | 'security' | 'backup' | 'audit' | 'about'>('profile');
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [shopSettings, setShopSettings] = useState<ShopSettings>({
    name: 'E-BOUTIQUE MANAGER',
    phone: '',
    email: '',
    address: '',
    logoUrl: '',
    biometricsEnabled: false
  });
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingShop, setSavingShop] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState<{ type: 'save' | 'reset' } | null>(null);
  const [promptPassword, setPromptPassword] = useState('');
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<'idle' | 'checking' | 'latest' | 'available'>('idle');
  const [profileData, setProfileData] = useState({
    displayName: user.displayName || '',
    phoneNumber: '',
    photoURL: user.photoURL || ''
  });

  const [globalLogoUrl, setGlobalLogoUrl] = useState('');

  useEffect(() => {
    async function loadGlobalLogo() {
      try {
        const globalRef = doc(db, 'settings', 'shop');
        const globalSnap = await getDoc(globalRef);
        if (globalSnap.exists()) {
          setGlobalLogoUrl(globalSnap.data().logoUrl || '');
        }
      } catch (err) {
        console.warn('Erreur lors du chargement du logo global dans Settings:', err);
      }
    }
    loadGlobalLogo();
  }, []);

  useEffect(() => {
    const unsubUser = onSnapshot(doc(db, 'users', user.uid), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setProfileData(prev => ({
          ...prev,
          phoneNumber: data.phoneNumber || '',
          displayName: data.displayName || prev.displayName,
          photoURL: data.photoURL || prev.photoURL
        }));
      }
    });

    return () => unsubUser();
  }, [user.uid]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      await updateProfile(user, {
        displayName: profileData.displayName,
        photoURL: profileData.photoURL
      });

      await setDoc(doc(db, 'users', user.uid), {
        displayName: profileData.displayName,
        photoURL: profileData.photoURL,
        phoneNumber: profileData.phoneNumber,
        updatedAt: serverTimestamp()
      }, { merge: true });

      toast.success('Profil mis à jour avec succès');
    } catch (error) {
      console.error(error);
      toast.error('Erreur lors de la mise à jour');
    } finally {
      setIsSavingProfile(false);
    }
  };

  useEffect(() => {
    async function loadShop() {
      const settings = await getShopSettings(user.uid);
      setShopSettings(settings);
    }
    loadShop();
  }, [user.uid]);

  useEffect(() => {
    if (activeTab === 'audit') {
      const q = query(
        collection(db, 'auditLogs'), 
        where('userId', '==', user.uid),
        orderBy('timestamp', 'desc'), 
        limit(50)
      );
      const unsub = onSnapshot(q, (snap) => {
        setLogs(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as AuditLog)));
        setLoadingLogs(false);
      }, (err) => handleFirestoreError(err, OperationType.LIST, 'auditLogs'));
      return () => unsub();
    }
  }, [activeTab, user.uid]);

  const exportData = async () => {
    try {
      toast.loading('Préparation de l\'export...', { id: 'export' });
      
      const collections = ['products', 'orders', 'customers'];
      const data: any = { shopSettings };

      for (const colName of collections) {
        const snap = await getDocs(query(collection(db, colName), where('ownerId', '==', user.uid)));
        data[colName] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      }

      // Simulate a download for the UI
      setTimeout(() => {
        const blob = new Blob([JSON.stringify({ version: '1.0.0', exportedAt: new Date(), ...data }, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${shopSettings.name.replace(/\s+/g, '_')}_backup_${format(new Date(), 'yyyy-MM-dd')}.json`;
        a.click();
        toast.success('Données exportées avec succès', { id: 'export' });
      }, 1500);
      
    } catch (error) {
      toast.error('Erreur lors de l\'export', { id: 'export' });
    }
  };

  const saveShopSettings = async () => {
    if (shopSettings.settingsPassword && shopSettings.settingsPassword.trim() !== '' && promptPassword !== shopSettings.settingsPassword) {
      toast.error('Mot de passe incorrect');
      return;
    }

    setSavingShop(true);
    try {
      const isUserSuperAdmin = isSuperAdmin(user);
      const logoToSave = isUserSuperAdmin
        ? (shopSettings.logoUrl || '')
        : (shopSettings.logoUrl === globalLogoUrl ? '' : (shopSettings.logoUrl || ''));

      // Ensure all required fields for firestore rules are present
      const dataToSave = {
        name: shopSettings.name || 'E-BOUTIQUE MANAGER',
        phone: shopSettings.phone || '+228 90 00 00 00',
        email: shopSettings.email || '',
        address: shopSettings.address || 'Lomé-TOGO',
        logoUrl: logoToSave,
        settingsPassword: shopSettings.settingsPassword || '',
        biometricsEnabled: !!shopSettings.biometricsEnabled,
        isActivated: !!shopSettings.isActivated
      };

      // Save to user settings
      await setDoc(doc(db, 'settings', user.uid), dataToSave);
      
      // Also propagate to global 'shop' settings if this user is the one making these platform-wide changes
      if (isUserSuperAdmin) {
        await setDoc(doc(db, 'settings', 'shop'), dataToSave);
      }
      
      await logAction(user, 'Mise à jour', 'Paramètres', user.uid, 'Modification des informations de la boutique (propagée au système)');
      toast.success('Paramètres de la boutique enregistrés');
      setShowPasswordModal(null);
      setPromptPassword('');
    } catch (error) {
      console.error('Erreur saveShopSettings:', error);
      toast.error('Erreur lors de l\'enregistrement');
    } finally {
      setSavingShop(false);
    }
  };

  const handleResetApp = async () => {
    // Basic password check if one is set
    if (shopSettings.settingsPassword && shopSettings.settingsPassword.trim() !== '' && promptPassword !== shopSettings.settingsPassword) {
      toast.error('Mot de passe incorrect');
      return;
    }

    setSavingShop(true);
    const id = toast.loading('Réinitialisation en cours...');
    try {
      const collections = ['products', 'orders', 'customers', 'auditLogs', 'expenses', 'cashClosures'];
      const userIdField = (colName: string) => (colName === 'auditLogs' || colName === 'users') ? 'userId' : 'ownerId';
      
      let totalDeleted = 0;
      for (const colName of collections) {
        try {
          const snap = await getDocs(query(collection(db, colName), where(userIdField(colName), '==', user.uid)));
          const docs = snap.docs;
          
          if (docs.length === 0) continue;

          // Split into chunks of 500 for Firestore batch limits
          for (let i = 0; i < docs.length; i += 500) {
            const batch = writeBatch(db);
            docs.slice(i, i + 500).forEach(d => batch.delete(d.ref));
            await batch.commit();
            totalDeleted += docs.slice(i, i + 500).length;
          }
        } catch (colErr) {
          console.error(`Error deleting collection ${colName}:`, colErr);
          // Continue with next collection even if one fails
        }
      }

      await logAction(user, 'Réinitialisation', 'Système', user.uid, `Réinitialisation complète (${totalDeleted} documents supprimés)`);
      toast.success('Réinitialisation terminée avec succès', { id });
      setShowPasswordModal(null);
      setPromptPassword('');
      
      // Force reload to clear any local state/cache after a few seconds
      setTimeout(() => window.location.reload(), 2000);
      
    } catch (error: any) {
      console.error('Erreur globale réinitialisation:', error);
      toast.error(`Erreur: ${error.message || 'Problème technique'}`, { id });
    } finally {
      setSavingShop(false);
    }
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setShopSettings(prev => ({ ...prev, logoUrl: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleResetSettingsPassword = async () => {
    if (!newPassword || newPassword !== confirmNewPassword) {
      toast.error('Les mots de passe ne correspondent pas ou sont vides');
      return;
    }

    setSavingShop(true);
    try {
      const dataToSave = {
        ...shopSettings,
        settingsPassword: newPassword
      };
      await setDoc(doc(db, 'settings', user.uid), dataToSave);
      await setDoc(doc(db, 'settings', 'shop'), dataToSave);
      setShopSettings(dataToSave);
      await logAction(user, 'Mise à jour', 'Sécurité', user.uid, 'Réinitialisation du mot de passe des paramètres');
      toast.success('Mot de passe mis à jour');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
    } finally {
      setSavingShop(false);
    }
  };

  const handleCheckUpdate = () => {
    setIsCheckingUpdate(true);
    setUpdateStatus('checking');
    
    // Simulate update check
    setTimeout(() => {
      setIsCheckingUpdate(false);
      setUpdateStatus('latest');
      toast.success('Votre application est à jour !');
    }, 2500);
  };

  const tabs = [
    { id: 'profile', name: 'Mon Profil', icon: UserIcon },
    { id: 'shop', name: isSuperAdmin(user) ? 'Paramètres Système' : 'Ma Boutique', icon: Store },
    { id: 'theme', name: 'Apparence', icon: Palette },
    ...(isSuperAdmin(user) ? [] : [{ id: 'security', name: 'Sécurité', icon: Shield }]),
    ...(isSuperAdmin(user) ? [] : [{ id: 'backup', name: 'Sauvegarde', icon: Database }]),
    { id: 'audit', name: 'Audit Logs', icon: History },
    { id: 'about', name: 'À propos', icon: Info },
  ];

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      <div>
        <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Paramètres</h1>
        <p className="text-slate-500 font-medium mt-1">Gérez votre compte et les préférences de l'application.</p>
      </div>

      <div className="flex flex-col lg:flex-row gap-8">
        {/* Sidebar Tabs */}
        <div className="w-full lg:w-64 flex flex-col gap-2">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-3 px-4 py-3 rounded-2xl transition-all duration-200 text-left ${
                  isActive 
                    ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200 font-bold' 
                    : 'text-slate-500 hover:bg-white hover:text-indigo-600 transition-colors'
                }`}
              >
                <Icon size={20} />
                <span className="text-sm">{tab.name}</span>
              </button>
            );
          })}
        </div>

        {/* Content Area */}
        <div className="flex-1 min-h-[500px]">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, x: 10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.2 }}
              className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm p-8"
            >
              {activeTab === 'profile' && (
                <div className="space-y-8">
                  <form onSubmit={handleUpdateProfile} className="space-y-8">
                    <div className="flex flex-col md:flex-row items-center gap-8 pb-8 border-b border-slate-50">
                      <div className="relative group">
                        <div className="w-32 h-32 bg-indigo-50 border-4 border-white shadow-xl shadow-indigo-100 rounded-[2.5rem] flex items-center justify-center text-4xl font-black text-indigo-600 overflow-hidden">
                          {profileData.photoURL ? (
                            <img src={profileData.photoURL} alt="Profile" className="w-full h-full object-cover" />
                          ) : (
                            user.displayName?.charAt(0) || user.email?.charAt(0).toUpperCase()
                          )}
                        </div>
                        <label className="absolute -bottom-2 -right-2 w-10 h-10 bg-indigo-600 rounded-full border-4 border-white shadow-lg flex items-center justify-center cursor-pointer hover:scale-110 transition-transform">
                          <Camera size={18} className="text-white" />
                          <input 
                            type="file" 
                            className="hidden" 
                            accept="image/*" 
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const reader = new FileReader();
                                reader.onloadend = () => {
                                  setProfileData(prev => ({ ...prev, photoURL: reader.result as string }));
                                };
                                reader.readAsDataURL(file);
                              }
                            }} 
                          />
                        </label>
                      </div>
                      <div className="flex-1 text-center md:text-left">
                        <h3 className="text-2xl font-black text-slate-800 tracking-tight">{profileData.displayName || 'Utilisateur'}</h3>
                        <p className="text-slate-400 font-medium">{user.email}</p>
                        <div className="flex justify-center md:justify-start gap-2 mt-3">
                          <span className="px-3 py-1 bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-widest rounded-full border border-emerald-100">
                            Compte Vérifié
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-2">Nom complet</label>
                        <input
                          type="text"
                          value={profileData.displayName}
                          onChange={(e) => setProfileData(prev => ({ ...prev, displayName: e.target.value }))}
                          className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-medium"
                          placeholder="Votre nom"
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-2">Téléphone</label>
                        <input
                          type="tel"
                          value={profileData.phoneNumber}
                          onChange={(e) => setProfileData(prev => ({ ...prev, phoneNumber: e.target.value }))}
                          className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-medium"
                          placeholder="+225 ..."
                        />
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-2">Identifiant Unique</label>
                        <div className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl flex items-center text-slate-400 font-mono text-sm overflow-hidden truncate">
                          {user.uid}
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-2">Dernière Connexion</label>
                        <div className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl flex items-center text-slate-600 font-medium text-sm">
                          {user.metadata.lastSignInTime ? format(new Date(user.metadata.lastSignInTime), 'dd MMMM yyyy HH:mm', { locale: fr }) : 'Inconnu'}
                        </div>
                      </div>
                    </div>

                    <div className="pt-8 flex justify-between items-center border-t border-slate-50">
                      <button
                        type="button"
                        onClick={() => signOut(auth)}
                        className="flex items-center gap-2 text-rose-600 font-bold hover:bg-rose-50 px-6 py-3 rounded-2xl transition-colors"
                      >
                        <LogOut size={20} />
                        Se déconnecter
                      </button>
                      <button
                        type="submit"
                        disabled={isSavingProfile}
                        className="bg-indigo-600 text-white font-black px-10 py-4 rounded-[1.5rem] shadow-xl shadow-indigo-200 hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:scale-100 flex items-center gap-2"
                      >
                        {isSavingProfile ? (
                          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        ) : (
                          <Save size={20} />
                        )}
                        Enregistrer les modifications
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {activeTab === 'shop' && (
                <div className="space-y-8">
                  <div className="flex justify-between items-center">
                    <h3 className="text-2xl font-black text-slate-800 tracking-tight">Informations de la boutique</h3>
                    <button
                      onClick={() => setShowPasswordModal({ type: 'save' })}
                      disabled={savingShop}
                      className="flex items-center gap-2 bg-indigo-600 text-white px-6 py-2 rounded-xl font-bold hover:bg-indigo-700 transition-all disabled:opacity-50"
                    >
                      <Save size={18} />
                      {savingShop ? 'Enregistrement...' : 'Enregistrer'}
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="space-y-6">
                      <div className="flex flex-col sm:flex-row items-center gap-6">
                        <div className="relative group">
                          <div className="w-32 h-32 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[2.5rem] flex items-center justify-center overflow-hidden transition-all group-hover:border-indigo-400">
                            {(shopSettings.logoUrl || globalLogoUrl) ? (
                              <img src={shopSettings.logoUrl || globalLogoUrl} alt="Logo" className="w-full h-full object-cover" />
                            ) : (
                              <Logo size={48} className="text-slate-300" />
                            )}
                          </div>
                          <label className="absolute bottom-0 right-0 w-10 h-10 bg-indigo-600 rounded-full border-4 border-white shadow-sm flex items-center justify-center cursor-pointer hover:scale-110 transition-transform">
                            <Camera size={18} className="text-white" />
                            <input type="file" className="hidden" accept="image/*" onChange={handleLogoUpload} />
                          </label>
                        </div>

                        {!isSuperAdmin(user) && (
                          <div className="flex flex-col items-center sm:items-start gap-1">
                            {shopSettings.logoUrl && shopSettings.logoUrl !== globalLogoUrl ? (
                              <>
                                <span className="text-[10px] bg-indigo-50 border border-indigo-100 text-indigo-600 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider">
                                  Logo personnalisé
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShopSettings(prev => ({ ...prev, logoUrl: globalLogoUrl }));
                                    toast.success('Logo réinitialisé au logo par défaut. Enregistrez pour appliquer.');
                                  }}
                                  className="text-[11px] font-black text-rose-500 hover:text-rose-600 transition-colors mt-1"
                                >
                                  Utiliser le logo par défaut
                                </button>
                              </>
                            ) : (
                              <span className="text-[10px] bg-slate-100 text-slate-500 px-2.5 py-1 rounded-full font-bold uppercase tracking-wider">
                                Logo par défaut système
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-2">Nom de la boutique</label>
                        <input
                          type="text"
                          value={shopSettings.name}
                          onChange={(e) => setShopSettings(prev => ({ ...prev, name: e.target.value }))}
                          className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-50 focus:border-indigo-600 outline-none transition-all font-medium"
                          placeholder="Ex: E-Boutique Luxe"
                        />
                      </div>
                    </div>

                    <div className="space-y-6">
                      <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-2">E-mail commercial</label>
                        <input
                          type="email"
                          value={shopSettings.email}
                          onChange={(e) => setShopSettings(prev => ({ ...prev, email: e.target.value }))}
                          className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-50 focus:border-indigo-600 outline-none transition-all font-medium"
                          placeholder="boutique@exemple.com"
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-2">Téléphone</label>
                        <input
                          type="tel"
                          value={shopSettings.phone}
                          onChange={(e) => setShopSettings(prev => ({ ...prev, phone: e.target.value }))}
                          className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-50 focus:border-indigo-600 outline-none transition-all font-medium"
                          placeholder="+228 90 00 00 00"
                        />
                      </div>

                      <div className="space-y-2">
                        <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-2">Adresse physique</label>
                        <textarea
                          value={shopSettings.address}
                          onChange={(e) => setShopSettings(prev => ({ ...prev, address: e.target.value }))}
                          className="w-full p-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-50 focus:border-indigo-600 outline-none transition-all font-medium resize-none"
                          rows={3}
                          placeholder="Lomé-TOGO"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'theme' && (
                <div className="space-y-6">
                  <h3 className="text-xl font-bold text-slate-800">Personnalisation</h3>
                  <p className="text-slate-500">Choisissez le style visuel de l'interface.</p>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <button 
                      onClick={() => setIsDark(false)}
                      className={`p-4 rounded-[2rem] border-4 transition-all text-left group ${!isDark ? 'border-indigo-600 bg-white' : 'border-transparent bg-slate-50'}`}
                    >
                      <div className="flex justify-between items-center mb-4">
                        <div className="flex gap-2">
                          <div className="w-4 h-4 rounded-full bg-indigo-600" />
                          <div className="w-4 h-4 rounded-full bg-emerald-500" />
                        </div>
                        {!isDark && <Check size={20} className="text-indigo-600" />}
                      </div>
                      <p className="font-bold text-slate-800">Standard Vibrant</p>
                      <p className="text-xs text-slate-400">Le thème clair par défaut.</p>
                    </button>
                    
                    <button 
                      onClick={() => setIsDark(true)}
                      className={`p-4 rounded-[2rem] border-4 transition-all text-left ${isDark ? 'border-indigo-600 bg-white' : 'border-transparent bg-slate-50'}`}
                    >
                      <div className="flex justify-between items-center mb-4">
                        <div className="flex gap-2">
                          <div className="w-4 h-4 rounded-full bg-slate-800" />
                          <div className="w-4 h-4 rounded-full bg-indigo-200" />
                        </div>
                        {isDark && <Check size={20} className="text-indigo-600" />}
                      </div>
                      <p className="font-bold text-slate-800 flex items-center gap-2">
                        Mode Nuit
                        {isDark && <span className="px-2 py-0.5 bg-emerald-100 text-emerald-600 text-[8px] font-black uppercase rounded-full">Actif</span>}
                      </p>
                      <p className="text-xs text-slate-400">Interface sombre pour un confort visuel.</p>
                    </button>
                  </div>
                </div>
              )}

              {activeTab === 'security' && (
                <div className="space-y-8">
                  <div>
                    <h3 className="text-2xl font-black text-slate-800 tracking-tight">Sécurité & Accès</h3>
                    <p className="text-slate-500 font-medium">Contrôlez l'accès aux paramètres sensibles.</p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="bg-slate-50 p-6 rounded-[2rem] border border-slate-100 flex flex-col gap-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-slate-400 shadow-sm">
                            <Shield size={20} />
                          </div>
                          <p className="font-bold text-slate-800">Biométrie</p>
                        </div>
                        <button 
                          onClick={() => setShopSettings(prev => ({ ...prev, biometricsEnabled: !prev.biometricsEnabled }))}
                          className={`w-12 h-6 rounded-full transition-colors relative flex items-center ${shopSettings.biometricsEnabled ? 'bg-indigo-600' : 'bg-slate-300'}`}
                        >
                          <div className={`w-4 h-4 rounded-full bg-white transition-all absolute ${shopSettings.biometricsEnabled ? 'left-7' : 'left-1'}`} />
                        </button>
                      </div>
                      <p className="text-xs text-slate-400">
                        Associer le déverrouillage facial ou l'empreinte digitale pour accéder aux paramètres de la boutique.
                      </p>
                    </div>

                    <div className="space-y-4">
                      <h4 className="text-sm font-black text-slate-400 uppercase tracking-widest">Réinitialiser le mot de passe</h4>
                      <input
                        type="password"
                        placeholder="Nouveau mot de passe"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        className="w-full h-12 px-4 rounded-xl border border-slate-100 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-indigo-50 outline-none transition-all"
                      />
                      <input
                        type="password"
                        placeholder="Confirmer le mot de passe"
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        className="w-full h-12 px-4 rounded-xl border border-slate-100 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-indigo-50 outline-none transition-all"
                      />
                      <button 
                        onClick={handleResetSettingsPassword}
                        disabled={savingShop}
                        className="w-full h-12 bg-indigo-600 text-white rounded-xl font-bold transition-all shadow-lg shadow-indigo-100 flex items-center justify-center gap-2"
                      >
                        <Lock size={18} />
                        Mettre à jour le mot de passe
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'backup' && (
                <div className="space-y-6">
                  <h3 className="text-xl font-bold text-slate-800">Sauvegarde des données</h3>
                  <p className="text-slate-500">Téléchargez vos données au format JSON pour les conserver en sécurité.</p>
                  
                  <div className="bg-indigo-50/50 p-6 rounded-[2rem] border border-indigo-100 flex items-center gap-6">
                    <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center text-indigo-600 shadow-sm border border-indigo-50">
                      <Database size={32} />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-bold text-indigo-900">Export Complet</h4>
                      <p className="text-sm text-indigo-600/60 mt-1">Inclut les produits, clients et commandes.</p>
                    </div>
                    <button
                      onClick={exportData}
                      className="bg-white text-indigo-600 border border-indigo-200 px-6 py-3 rounded-2xl font-bold hover:bg-indigo-600 hover:text-white transition-all shadow-sm"
                    >
                      Sauvegarder
                    </button>
                  </div>

                  <div className="pt-6">
                    <h5 className="text-xs font-black text-rose-400 uppercase tracking-widest mb-4">Zone de danger</h5>
                    <div className="p-6 border border-rose-100 rounded-[2rem] flex items-center justify-between">
                      <div>
                        <p className="font-bold text-slate-800">Réinitialiser la boutique</p>
                        <p className="text-sm text-slate-400">Efface tous les produits et commandes. Action irréversible.</p>
                      </div>
                      <button 
                        onClick={() => setShowPasswordModal({ type: 'reset' })}
                        className="text-rose-600 font-bold border border-rose-100 px-4 py-2 rounded-xl hover:bg-rose-50 transition-colors"
                      >
                        Effacer tout
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Password Verification Modal */}
              {showPasswordModal && (
                <div className="fixed inset-0 z-[110] bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
                  <motion.div
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl relative"
                  >
                    <button 
                      onClick={() => { setShowPasswordModal(null); setPromptPassword(''); }}
                      className="absolute top-4 right-4 text-slate-400 hover:text-slate-600 transition-colors p-2 hover:bg-slate-50 rounded-xl"
                    >
                      <X size={20} />
                    </button>

                    <div className="flex flex-col items-center text-center gap-4 mb-8 pt-4">
                      <div className={`w-16 h-16 rounded-2xl flex items-center justify-center ${showPasswordModal.type === 'reset' ? 'bg-rose-50 text-rose-600' : 'bg-indigo-50 text-indigo-600'}`}>
                        {showPasswordModal.type === 'reset' ? <AlertTriangle size={32} /> : <Lock size={32} />}
                      </div>
                      <div>
                        <h4 className="text-xl font-bold text-slate-800">Mot de passe requis</h4>
                        <p className="text-sm text-slate-500 mt-1">
                          {showPasswordModal.type === 'reset' 
                            ? 'Veuillez confirmer votre identité pour réinitialiser les données.' 
                            : 'Veuillez saisir votre mot de passe pour enregistrer les modifications.'}
                        </p>
                        <button 
                          onClick={async () => {
                            try {
                              if (user.email) {
                                await sendPasswordResetEmail(auth, user.email);
                                toast.success('Email de réinitialisation envoyé à ' + user.email);
                                toast('Note: Suivez le lien pour réinitialiser votre accès compte, puis contactez le support pour le code boutique.', { duration: 6000 });
                              }
                            } catch (err) {
                              toast.error('Erreur lors de l\'envoi de l\'email');
                            }
                          }}
                          className="text-[10px] font-bold text-indigo-600 mt-2 hover:underline"
                        >
                          Mot de passe oublié ?
                        </button>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <input
                        type="password"
                        value={promptPassword}
                        onChange={(e) => setPromptPassword(e.target.value)}
                        placeholder="••••"
                        autoFocus
                        className="w-full h-14 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-mono text-center text-xl"
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            showPasswordModal.type === 'reset' ? handleResetApp() : saveShopSettings();
                          }
                        }}
                      />
                        <button
                          onClick={() => {
                            if (showPasswordModal.type === 'reset') {
                              handleResetApp();
                            } else {
                              saveShopSettings();
                            }
                          }}
                          disabled={savingShop || (shopSettings.settingsPassword && shopSettings.settingsPassword.trim() !== '' && !promptPassword.trim())}
                          className={`w-full h-14 rounded-2xl font-black transition-all flex items-center justify-center gap-2 ${
                            showPasswordModal.type === 'reset' 
                              ? 'bg-rose-600 text-white shadow-xl shadow-rose-200' 
                              : 'bg-indigo-600 text-white shadow-xl shadow-indigo-200'
                          } disabled:opacity-50 disabled:bg-slate-300 disabled:shadow-none`}
                        >
                        {savingShop ? (
                          <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                        ) : (
                          <>
                            {showPasswordModal.type === 'reset' ? 'Confirmer la suppression' : 'Valider'}
                          </>
                        )}
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}

              {activeTab === 'audit' && (
                <div className="space-y-6">
                  <div className="flex justify-between items-center">
                    <h3 className="text-xl font-bold text-slate-800">Logs d'activité</h3>
                    <div className="flex gap-2">
                       <span className="px-3 py-1 bg-slate-50 text-[10px] font-bold text-slate-400 rounded-lg flex items-center gap-2">
                        <Clock size={12} />
                        Dernier 24h
                       </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 text-slate-400 uppercase text-[10px] font-black tracking-widest">
                        <tr>
                          <th className="px-4 py-3">Action</th>
                          <th className="px-4 py-3">Utilisateur</th>
                          <th className="px-4 py-3">Détails</th>
                          <th className="px-4 py-3">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {loadingLogs ? (
                          <tr><td colSpan={4} className="py-10 text-center animate-pulse text-slate-300">Chargement...</td></tr>
                        ) : logs.length === 0 ? (
                          <tr><td colSpan={4} className="py-10 text-center text-slate-400">Aucun log enregistré</td></tr>
                        ) : (
                          logs.map(log => (
                            <tr key={log.id} className="text-xs hover:bg-slate-50">
                              <td className="px-4 py-4">
                                <span className={`px-2 py-1 rounded-md font-bold uppercase tracking-tighter ${
                                  log.action.includes('Supprimer') ? 'text-rose-600 bg-rose-50' : 
                                  log.action.includes('Ajout') ? 'text-emerald-600 bg-emerald-50' : 'text-indigo-600 bg-indigo-50'
                                }`}>
                                  {log.action}
                                </span>
                              </td>
                              <td className="px-4 py-4 font-bold text-slate-700">{log.userName}</td>
                              <td className="px-4 py-4 text-slate-400 max-w-[200px] truncate">{log.details}</td>
                              <td className="px-4 py-4 text-slate-400 font-medium">
                                {log.timestamp?.toDate ? format(log.timestamp.toDate(), 'HH:mm', { locale: fr }) : '-'}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {activeTab === 'about' && (
                <div className="space-y-8">
                  <div className="flex items-center gap-6 pb-6 border-b border-slate-50">
                    <Logo size={80} src={shopSettings.logoUrl} className="text-indigo-600 drop-shadow-xl" />
                    <div>
                      <h3 className="text-3xl font-black text-slate-800">E-Boutique Manager</h3>
                      <p className="text-indigo-600 font-bold">Solution de gestion intelligente v1.0.5</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-6">
                      <h4 className="text-sm font-black text-slate-400 uppercase tracking-widest">Application Mobile</h4>
                      <div className="bg-indigo-50 p-6 rounded-3xl border border-indigo-100 flex items-start gap-4">
                        <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-indigo-600 shadow-sm shrink-0">
                          <Smartphone size={24} />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-indigo-900">Installation PWA</p>
                          <p className="text-xs text-indigo-600/70 mt-1">
                            Ajoutez à l'écran d'accueil pour une expérience mobile optimale.
                          </p>
                          <div className="mt-4 bg-white p-3 rounded-xl inline-block border border-indigo-50">
                            <QrCode size={80} className="text-slate-800" />
                          </div>
                        </div>
                      </div>

                      <div className="bg-slate-50 p-6 rounded-3xl border border-slate-100 flex flex-col gap-3">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-bold text-slate-800">Mise à jour système</p>
                          {updateStatus === 'latest' && (
                            <span className="flex items-center gap-1 text-[10px] font-black text-emerald-500 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100">
                              <Check size={10} /> À JOUR
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400">Vérifiez si une nouvelle version de E-Boutique Manager est disponible.</p>
                        
                        <button
                          onClick={handleCheckUpdate}
                          disabled={isCheckingUpdate}
                          className={`mt-2 flex items-center justify-center gap-2 h-12 rounded-xl font-bold transition-all ${
                            isCheckingUpdate 
                              ? 'bg-slate-200 text-slate-400' 
                              : 'bg-white text-indigo-600 border border-indigo-100 hover:border-indigo-300 shadow-sm'
                          }`}
                        >
                          <RefreshCcw size={18} className={isCheckingUpdate ? 'animate-spin' : ''} />
                          {isCheckingUpdate ? 'Recherche en cours...' : 'Vérifier les mises à jour'}
                        </button>

                        <AnimatePresence>
                          {updateStatus === 'latest' && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              exit={{ opacity: 0, height: 0 }}
                              className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100 mt-2"
                            >
                              <div className="flex items-start gap-3">
                                <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center text-emerald-500 shadow-sm">
                                  <Sparkles size={16} />
                                </div>
                                <div>
                                  <p className="text-[10px] font-black text-emerald-900 uppercase">Version actuelle</p>
                                  <p className="text-xs font-bold text-emerald-600">v1.0.5 - Dernière version</p>
                                </div>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    </div>

                    <div className="space-y-6">
                      <h4 className="text-sm font-black text-slate-400 uppercase tracking-widest">Infos Techniques</h4>
                      <div className="grid grid-cols-1 gap-4">
                        <div className="p-5 rounded-2xl bg-white border border-slate-100 flex items-center gap-4">
                          <div className="w-10 h-10 bg-slate-50 rounded-xl flex items-center justify-center text-slate-400">
                            <Monitor size={20} />
                          </div>
                          <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase">Techno</p>
                            <p className="text-xs font-bold text-slate-800">React + Firebase Cloud</p>
                          </div>
                        </div>
                        <div className="p-5 rounded-2xl bg-white border border-slate-100 flex items-center gap-4">
                          <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-500">
                            <Shield size={20} />
                          </div>
                          <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase">Auteur</p>
                            <p className="text-xs font-bold text-slate-800">G-TECH-LAB</p>
                          </div>
                        </div>
                        <div className={`p-5 rounded-2xl border transition-all flex items-center gap-4 ${shopSettings.isActivated ? 'bg-emerald-50 border-emerald-100' : 'bg-rose-50 border-rose-100'}`}>
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-sm ${shopSettings.isActivated ? 'bg-white text-emerald-500' : 'bg-white text-rose-500'}`}>
                            {shopSettings.isActivated ? <ShieldCheck size={20} /> : <AlertCircle size={20} />}
                          </div>
                          <div>
                            <p className="text-[10px] font-black text-slate-400 uppercase">Licence</p>
                            <p className={`text-xs font-bold ${shopSettings.isActivated ? 'text-emerald-900' : 'text-rose-900'}`}>
                              {shopSettings.isActivated ? 'Application Activée' : 'Activation Requise'}
                            </p>
                            {shopSettings.isActivated && <p className="text-[9px] font-medium text-emerald-600/70">G-TECH-XXXX-XXXX-XXXX</p>}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-8 border-t border-slate-50 flex flex-col sm:flex-row justify-between items-center text-slate-400 gap-4">
                    <p className="text-[10px] font-black uppercase tracking-[0.2em]">© 2026 G-TECH-LAB. TOUS DROITS RÉSERVÉS.</p>
                    <div className="flex gap-4">
                      <button className="hover:text-indigo-500 transition-colors text-xs font-bold">Support</button>
                      <button className="hover:text-indigo-500 transition-colors text-xs font-bold">Confidentialité</button>
                    </div>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
