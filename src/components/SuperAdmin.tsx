import React, { useState, useEffect } from 'react';
import { db, collection, onSnapshot, updateDoc, deleteDoc, doc, query, orderBy, limit, serverTimestamp, User, SUPER_ADMIN_EMAIL, handleFirestoreError, OperationType, addDoc, getDoc, setDoc } from '../lib/firebase';
import { ShopSettings, AuditLog } from '../types';
import { Shield, Search, CheckCircle2, XCircle, Clock, Trash2, Calendar, Store, Mail, Phone, ExternalLink, AlertTriangle, Pencil, LogIn, History, Send, Settings } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import { format, addMonths } from 'date-fns';
import { fr } from 'date-fns/locale';

export function SuperAdmin({ user }: { user: User }) {
  const [shops, setShops] = useState<(ShopSettings & { id: string })[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [editingShop, setEditingShop] = useState<{ id: string, name: string, ownerEmail: string, email: string, phone: string, address: string } | null>(null);
  const [globalLogoUrl, setGlobalLogoUrl] = useState('');
  const [activeTab, setActiveTab] = useState<'shops' | 'connections' | 'email_config'>('shops');
  const [logs, setLogs] = useState<(AuditLog & { shopName?: string, shopLogoUrl?: string })[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [approvedShopEmailModal, setApprovedShopEmailModal] = useState<any>(null);
  const [emailConfig, setEmailConfig] = useState({
    resendApiKey: '',
    fromEmail: 'onboarding@resend.dev',
    fromName: 'E-BOUTIQUE MANAGER'
  });
  const [savingEmailConfig, setSavingEmailConfig] = useState(false);

  useEffect(() => {
    if (user.email !== SUPER_ADMIN_EMAIL) return;
    const unsubEmailConfig = onSnapshot(doc(db, 'settings', 'email_config'), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setEmailConfig({
          resendApiKey: data.resendApiKey || '',
          fromEmail: data.fromEmail || 'onboarding@resend.dev',
          fromName: data.fromName || 'E-BOUTIQUE MANAGER'
        });
      }
    });
    return () => unsubEmailConfig();
  }, [user]);

  const handleSaveEmailConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingEmailConfig(true);
    try {
      await setDoc(doc(db, 'settings', 'email_config'), {
        ...emailConfig,
        updatedAt: serverTimestamp()
      }, { merge: true });
      toast.success('Configuration email mise à jour !');
    } catch (err) {
      console.error(err);
      toast.error('Erreur lors de la sauvegarde de la configuration');
    } finally {
      setSavingEmailConfig(false);
    }
  };

  useEffect(() => {
    const unsubscribeGlobal = onSnapshot(doc(db, 'settings', 'shop'), (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        setGlobalLogoUrl(data.logoUrl || '');
      }
    });
    return () => unsubscribeGlobal();
  }, []);

  useEffect(() => {
    if (user.email !== SUPER_ADMIN_EMAIL) return;

    const q = query(collection(db, 'settings'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const shopData = snapshot.docs
        .map(doc => ({ ...doc.data() as ShopSettings, id: doc.id }))
        .filter(shop => shop.id !== 'shop')
        .sort((a, b) => {
          const dateA = a.createdAt?.toDate?.() || new Date(0);
          const dateB = b.createdAt?.toDate?.() || new Date(0);
          return dateB.getTime() - dateA.getTime();
        });
      setShops(shopData);
      setLoading(false);
    }, (error) => {
      console.error('SuperAdmin fetch error:', error);
      toast.error('Erreur lors de la récupération des boutiques');
      setLoading(false);
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (user.email !== SUPER_ADMIN_EMAIL) return;

    // Récupérer les 500 derniers auditLogs. On effectue le filtrage client sur 'Connexion'
    // afin d'éviter la création obligatoire d'index Firestore composés complexes.
    const qLogs = query(
      collection(db, 'auditLogs'),
      orderBy('timestamp', 'desc'),
      limit(500)
    );

    const unsubscribe = onSnapshot(qLogs, (snapshot) => {
      const logsData = snapshot.docs.map(doc => ({
        ...doc.data() as Omit<AuditLog, 'id'>,
        id: doc.id
      }));

      // Associer les logs de connexion à leurs boutiques correspondantes
      const mappedLogs = logsData
        .filter(log => log.action === 'Connexion')
        .map(log => {
          const matchedShop = shops.find(s => s.id === log.userId);
          return {
            ...log,
            shopName: matchedShop ? matchedShop.name : (log.userName || 'Boutique (Autre)'),
            shopLogoUrl: matchedShop ? (matchedShop.logoUrl || '') : ''
          };
        });

      setLogs(mappedLogs);
      setLoadingLogs(false);
    }, (error) => {
      console.error('SuperAdmin auditLogs fetch error:', error);
      setLoadingLogs(false);
    });

    return () => unsubscribe();
  }, [user, shops]);

  const handleUpdateInfo = async () => {
    if (!editingShop) return;
    try {
      await updateDoc(doc(db, 'settings', editingShop.id), {
        name: editingShop.name,
        ownerEmail: editingShop.ownerEmail,
        email: editingShop.email,
        phone: editingShop.phone,
        address: editingShop.address,
        updatedAt: serverTimestamp()
      });
      toast.success('Informations mises à jour');
      setEditingShop(null);
    } catch (error) {
      toast.error('Erreur lors de la mise à jour');
    }
  };

  const handleUpdateStatus = async (shopId: string, status: 'approved' | 'rejected' | 'pending') => {
    try {
      await updateDoc(doc(db, 'settings', shopId), {
        status,
        isActivated: status === 'approved',
        updatedAt: serverTimestamp()
      });
      toast.success(`Statut mis à jour: ${status}`);

      if (status === 'approved') {
        const shop = shops.find(s => s.id === shopId);
        if (shop) {
          const targetEmail = shop.email || shop.ownerEmail;
          if (targetEmail) {
            // 1. Toujours enregistrer le mail dans Firestore (ex: compatible avec Trigger Email Extension ou historique)
            try {
              await addDoc(collection(db, 'mails'), {
                to: targetEmail,
                message: {
                  subject: "Votre demande d'inscription a été approuvée !",
                  html: `
                    <div style="font-family: sans-serif; padding: 20px; color: #1e293b;">
                      <h2 style="color: #4f46e5;">Félicitations !</h2>
                      <p>Votre demande d'inscription pour la boutique <strong>${shop.name || 'Ma boutique'}</strong> a été approuvée par l'administrateur.</p>
                      <p>Vous pouvez maintenant vous connecter et commencer à l'utiliser.</p>
                      <p style="margin-top: 20px; font-size: 12px; color: #64748b;">G-TECH-LAB support technique</p>
                    </div>
                  `
                },
                createdAt: serverTimestamp()
              });
              console.log('Document d\'email d\'approbation ajouté au Firestore');
            } catch (err) {
              console.warn('Erreur lors de la sauvegarde du mail dans Firestore:', err);
            }

            // 2. Envoi automatique direct via Resend si configuré (noreply)
            try {
              const configRef = doc(db, 'settings', 'email_config');
              const configSnap = await getDoc(configRef);
              if (configSnap.exists()) {
                const config = configSnap.data();
                const apiKey = config.resendApiKey;
                const fromEmail = config.fromEmail || 'onboarding@resend.dev';
                const fromName = config.fromName || 'E-BOUTIQUE MANAGER';

                if (apiKey) {
                  const response = await fetch('https://api.resend.com/emails', {
                    method: 'POST',
                    headers: {
                      'Authorization': `Bearer ${apiKey}`,
                      'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                      from: `${fromName} <${fromEmail}>`,
                      to: [targetEmail],
                      subject: "Votre demande d'inscription a été approuvée !",
                      html: `
                        <div style="font-family: sans-serif; padding: 30px; color: #1e293b; max-width: 600px; margin: 0 auto; border: 1px solid #f1f5f9; border-radius: 20px; box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.05); background-color: #ffffff;">
                          <div style="text-align: center; margin-bottom: 24px;">
                            <div style="display: inline-block; padding: 12px; background-color: #f5f3ff; border-radius: 16px;">
                              <span style="font-size: 24px;">🎉</span>
                            </div>
                          </div>
                          <h2 style="color: #4f46e5; text-align: center; font-size: 22px; font-weight: 800; margin-top: 0; font-family: sans-serif;">Félicitations !</h2>
                          <p style="font-size: 14px; line-height: 1.6; color: #334155; margin-bottom: 16px; font-family: sans-serif;">
                            Votre demande d'inscription pour la boutique <strong style="color: #0f172a;">${shop.name || 'Ma boutique'}</strong> a été approuvée par l'administrateur avec succès.
                          </p>
                          <p style="font-size: 14px; line-height: 1.6; color: #334155; margin-bottom: 24px; font-family: sans-serif;">
                            Vous pouvez dès maintenant accéder au tableau de bord, saisir votre mot de passe par défaut de sécurité dans vos paramètres pour commencer à gérer votre boutique.
                          </p>
                          <div style="text-align: center; margin-bottom: 24px;">
                            <a href="${window.location.origin}" style="display: inline-block; padding: 12px 24px; background-color: #4f46e5; color: #ffffff; text-decoration: none; font-weight: 700; border-radius: 12px; font-size: 13px; font-family: sans-serif;">Accéder au tableau de bord</a>
                          </div>
                          <hr style="border: none; border-top: 1px solid #f1f5f9; margin: 20px 0;" />
                          <p style="font-size: 11px; color: #94a3b8; text-align: center; margin-bottom: 0; font-family: sans-serif;">
                            Ceci est un message automatique envoyé de la part de l'administration de l'application. Merci de ne pas y répondre.
                          </p>
                        </div>
                      `
                    })
                  });
                  if (response.ok) {
                    toast.success('E-mail noreply de notification envoyé !');
                  } else {
                    const errRes = await response.json();
                    console.error('Erreur API Resend lors du post direct:', errRes);
                  }
                }
              }
            } catch (apiKeyErr) {
              console.error('Erreur récupération de clé ou envoi mail direct:', apiKeyErr);
            }
          }
          setApprovedShopEmailModal(shop);
        }
      }
    } catch (error) {
      toast.error('Erreur de mise à jour');
    }
  };

  const handleToggleActivation = async (shopId: string, currentDeactivated: boolean) => {
    try {
      await updateDoc(doc(db, 'settings', shopId), {
        isDeactivated: !currentDeactivated,
        updatedAt: serverTimestamp()
      });
      toast.success(currentDeactivated ? 'Boutique réactivée' : 'Boutique désactivée');
    } catch (error) {
      toast.error('Erreur de mise à jour');
    }
  };

  const handleExtendLicense = async (shopId: string, months: number) => {
    try {
      const shop = shops.find(s => s.id === shopId);
      let startDate = new Date();
      
      if (shop?.licenseExpiry) {
        const expiry = shop.licenseExpiry;
        const potentialDate = typeof expiry.toDate === 'function' ? expiry.toDate() : new Date(expiry);
        if (potentialDate instanceof Date && !isNaN(potentialDate.getTime())) {
          // If license is still valid and in the future, extend from that date
          if (potentialDate > new Date()) {
            startDate = potentialDate;
          }
        }
      }
      
      const newExpiry = addMonths(startDate, months);
      
      await updateDoc(doc(db, 'settings', shopId), {
        licenseExpiry: newExpiry,
        isActivated: true,
        status: 'approved',
        updatedAt: serverTimestamp()
      });
      toast.success(`Licence prolongée de ${months} mois`);
    } catch (error) {
      console.error('Extension error:', error);
      toast.error('Erreur de prolongation');
    }
  };

  const handleDeleteShop = async (shopId: string, shopName: string, correctPassword?: string) => {
    // Determine if we truly have a password to check
    const hasPassword = correctPassword && correctPassword.trim().length > 0;
    
    const promptMessage = hasPassword 
      ? `ATTENTION: Suppression de "${shopName}". Entrez le mot de passe de la boutique pour confirmer :`
      : `ATTENTION: Cette boutique n'a pas de mot de passe de sécurité. Pour confirmer la suppression de "${shopName}", tapez "SUPPRIMER" :`;
    
    const userInput = window.prompt(promptMessage);
    
    if (userInput === null) return;

    if (hasPassword) {
      // Allow the actual password OR the emergency 'SUPPRIMER' keyword for super admin
      if (userInput !== correctPassword && userInput.toUpperCase() !== 'SUPPRIMER') {
        toast.error('Mot de passe ou mot-clé de confirmation incorrect.');
        return;
      }
    } else {
      if (userInput.toUpperCase() !== 'SUPPRIMER') {
        toast.error('Confirmation incorrecte. Vous devez taper "SUPPRIMER".');
        return;
      }
    }

    if (!window.confirm(`ACTION IRREVERSIBLE: Confirmez-vous la suppression DEFINITIVE de "${shopName}" ?`)) {
      return;
    }

    const deletingToast = toast.loading('Suppression en cours...');
    try {
      console.log('[SuperAdmin] Identity check:', {
        currentUserEmail: user.email,
        expectedAdminEmail: SUPER_ADMIN_EMAIL,
        isMatch: user.email === SUPER_ADMIN_EMAIL
      });

      if (shopId === 'shop') {
        toast.error('La configuration globale ne peut pas être supprimée.', { id: deletingToast });
        return;
      }

      console.log('[SuperAdmin] Requesting deletion of:', shopId);
      const shopRef = doc(db, 'settings', shopId);
      await deleteDoc(shopRef);
      console.log('[SuperAdmin] Delete request sent successfully');
      toast.success('Boutique supprimée avec succès', { id: deletingToast });
    } catch (error) {
      console.error('[SuperAdmin] Delete failed:', error);
      toast.error('Erreur lors de la suppression. Vérifiez vos permissions.', { id: deletingToast });
      try {
        handleFirestoreError(error, OperationType.DELETE, `settings/${shopId}`);
      } catch (e) {
        // Error already logged by handleFirestoreError
      }
    }
  };

  const getFormattedDate = (date: any) => {
    if (!date) return 'Jamais';
    try {
      const d = typeof date.toDate === 'function' ? date.toDate() : new Date(date);
      if (isNaN(d.getTime())) return 'Format invalide';
      return format(d, 'PPP', { locale: fr });
    } catch (e) {
      return 'Erreur date';
    }
  };

  const getFormattedDateTime = (date: any) => {
    if (!date) return 'Jamais';
    try {
      const d = typeof date.toDate === 'function' ? date.toDate() : new Date(date);
      if (isNaN(d.getTime())) return 'Format invalide';
      return format(d, "d MMMM yyyy 'à' HH:mm", { locale: fr });
    } catch (e) {
      return 'Erreur date/heure';
    }
  };

  const filteredShops = shops.filter(shop => 
    shop.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    shop.ownerEmail?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    shop.email?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const filteredLogs = logs.filter(log => {
    const searchLower = searchTerm.toLowerCase();
    return (
      log.shopName?.toLowerCase().includes(searchLower) ||
      log.userName?.toLowerCase().includes(searchLower) ||
      log.details?.toLowerCase().includes(searchLower) ||
      log.userId?.toLowerCase().includes(searchLower)
    );
  });

  if (user.email !== SUPER_ADMIN_EMAIL) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center p-8">
        <Shield size={64} className="text-red-500 mb-4" />
        <h2 className="text-2xl font-black text-slate-800">Accès Refusé</h2>
        <p className="text-slate-500">Seul le super administrateur peut accéder à cette section.</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <Shield className="text-indigo-600" size={36} />
            Super Admin
          </h1>
          <p className="text-slate-500 font-medium mt-1">Gérer les boutiques, licences et approbations.</p>
        </div>
        
        <div className="relative w-full md:w-96">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <input
            type="text"
            placeholder="Rechercher une boutique ou un email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-4 bg-white border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all shadow-sm font-medium"
          />
        </div>
      </div>

      {/* Navigation des Onglets */}
      <div className="flex border-b border-slate-100 gap-8">
        <button
          onClick={() => setActiveTab('shops')}
          className={`pb-4 text-sm font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
            activeTab === 'shops'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          Boutiques abonnées ({shops.length})
        </button>
        <button
          onClick={() => setActiveTab('connections')}
          className={`pb-4 text-sm font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
            activeTab === 'connections'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          Historique de connexion ({logs.length})
        </button>
        <button
          onClick={() => setActiveTab('email_config')}
          className={`pb-4 text-sm font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer ${
            activeTab === 'email_config'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          Configuration Email
        </button>
      </div>

      {activeTab === 'shops' ? (
        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden overflow-x-auto">
          {loading ? (
            <div className="p-12 flex flex-col items-center justify-center">
              <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4" />
              <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Chargement des données...</p>
            </div>
          ) : filteredShops.length === 0 ? (
            <div className="p-12 text-center">
              <Store size={48} className="text-slate-200 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-slate-800">Aucune boutique trouvée</h3>
              <p className="text-slate-500">Aucune boutique ne correspond à votre recherche.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[1000px]">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Boutique</th>
                  <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Email / Tél</th>
                  <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Statut</th>
                  <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Licence</th>
                  <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Inscrit le</th>
                  <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredShops.map((shop) => (
                  <motion.tr
                    layout
                    key={shop.id}
                    className={`group transition-colors ${
                      shop.isDeactivated ? 'bg-red-50/30' : 'hover:bg-slate-50/50'
                    }`}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center border border-slate-200 shadow-sm flex-shrink-0 overflow-hidden">
                          {(shop.logoUrl || globalLogoUrl) ? (
                            <img src={shop.logoUrl || globalLogoUrl} alt={shop.name} className="w-full h-full object-cover rounded-xl" />
                          ) : (
                            <Store className="text-slate-400" size={24} />
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900">{shop.name}</div>
                          <div className="text-[10px] text-slate-400 font-medium truncate max-w-[150px]">
                            {shop.address || 'Sans adresse'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2 text-xs text-slate-600 font-semibold whitespace-nowrap">
                          <Mail size={13} className="text-indigo-500" />
                          <span className="text-slate-400 font-bold mr-0.5">Proprio:</span> {shop.ownerEmail}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-600 font-semibold whitespace-nowrap">
                          <Mail size={13} className="text-emerald-500" />
                          <span className="text-slate-400 font-bold mr-0.5">Boutique:</span> {shop.email || 'Non renseigné'}
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-400 whitespace-nowrap">
                          <Phone size={13} className="text-slate-400" />
                          {shop.phone || 'Non renseigné'}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-2">
                        <span className={`inline-flex px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest w-fit ${
                          shop.status === 'approved' ? 'bg-emerald-50 text-emerald-600 border border-emerald-100' :
                          shop.status === 'rejected' ? 'bg-red-50 text-red-600 border border-red-100' :
                          'bg-amber-50 text-amber-600 border border-amber-100'
                        }`}>
                          {shop.status === 'approved' ? 'Approuvé' :
                           shop.status === 'rejected' ? 'Refusé' : 
                           'En attente'}
                        </span>
                        {shop.isDeactivated && (
                          <span className="inline-flex px-3 py-1 bg-slate-900 text-white rounded-full text-[10px] font-black uppercase tracking-widest w-fit">
                            Désactivé
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm font-bold text-slate-700 whitespace-nowrap">
                        {getFormattedDate(shop.licenseExpiry)}
                      </div>
                      {shop.licenseExpiry && (
                        <div className="text-[10px] text-slate-400 font-medium mt-1">
                          {new Date(shop.licenseExpiry.toDate ? shop.licenseExpiry.toDate() : shop.licenseExpiry) > new Date() 
                            ? 'Active' 
                            : 'Expirée'}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-slate-600 font-medium whitespace-nowrap">
                        {getFormattedDate(shop.createdAt)}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => setEditingShop({ 
                            id: shop.id, 
                            name: shop.name || '', 
                            ownerEmail: shop.ownerEmail || '', 
                            email: shop.email || '', 
                            phone: shop.phone || '',
                            address: shop.address || ''
                          })}
                          className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
                          title="Modifier les infos"
                        >
                          <Pencil size={20} />
                        </button>

                        <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
                          <button
                            onClick={() => handleUpdateStatus(shop.id, 'approved')}
                            disabled={shop.status === 'approved'}
                            className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Approuver"
                          >
                            <CheckCircle2 size={20} />
                          </button>
                          <button
                            onClick={() => handleUpdateStatus(shop.id, 'rejected')}
                            disabled={shop.status === 'rejected'}
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                            title="Refuser"
                          >
                            <XCircle size={20} />
                          </button>
                        </div>

                        <div className="flex items-center bg-indigo-50 p-1 rounded-xl border border-indigo-100">
                          <button
                            onClick={() => handleExtendLicense(shop.id, 1)}
                            className="px-3 py-2 text-xs font-black text-indigo-700 hover:bg-white rounded-lg transition-all"
                            title="+1 Mois"
                          >
                            +1M
                          </button>
                          <button
                            onClick={() => handleExtendLicense(shop.id, 12)}
                            className="px-3 py-2 text-xs font-black bg-indigo-600 text-white hover:bg-indigo-700 rounded-lg shadow-sm transition-all"
                            title="+1 An"
                          >
                            +1A
                          </button>
                        </div>

                        <button
                          onClick={() => handleToggleActivation(shop.id, shop.isDeactivated || false)}
                          className={`p-2 rounded-xl transition-all border ${
                            shop.isDeactivated 
                              ? 'bg-emerald-500 text-white border-emerald-600' 
                              : 'bg-slate-900 text-white border-slate-950'
                          }`}
                          title={shop.isDeactivated ? 'Réactiver' : 'Désactivé'}
                        >
                          <Shield size={20} />
                        </button>

                        <button
                          onClick={() => handleDeleteShop(shop.id, shop.name || 'Inconnue', shop.settingsPassword)}
                          className="p-2 text-red-500 hover:bg-red-50 border border-slate-100 hover:border-red-100 rounded-xl transition-all"
                          title="Supprimer"
                        >
                          <Trash2 size={20} />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : activeTab === 'connections' ? (
        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden overflow-x-auto">
          {loadingLogs ? (
            <div className="p-12 flex flex-col items-center justify-center">
              <div className="w-10 h-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mb-4" />
              <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Chargement des connexions...</p>
            </div>
          ) : filteredLogs.length === 0 ? (
            <div className="p-12 text-center">
              <History size={48} className="text-slate-200 mx-auto mb-4" />
              <h3 className="text-xl font-bold text-slate-800">Aucune connexion enregistrée</h3>
              <p className="text-slate-500">Aucun historique de connexion disponible pour le moment.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[1000px]">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-100">
                  <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Boutique</th>
                  <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Utilisateur Connecté</th>
                  <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Date & Heure</th>
                  <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest">Méthode / Détails</th>
                  <th className="px-6 py-5 text-xs font-black text-slate-400 uppercase tracking-widest text-center">Statut</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredLogs.map((log) => (
                  <motion.tr
                    layout
                    key={log.id}
                    className="group hover:bg-slate-50/50 transition-colors"
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center border border-slate-200 shadow-sm flex-shrink-0 overflow-hidden">
                          {(log.shopLogoUrl || globalLogoUrl) ? (
                            <img src={log.shopLogoUrl || globalLogoUrl} alt={log.shopName} className="w-full h-full object-cover rounded-xl" />
                          ) : (
                            <Store className="text-slate-400" size={24} />
                          )}
                        </div>
                        <div>
                          <div className="font-bold text-slate-900">{log.shopName}</div>
                          <div className="text-[10px] text-slate-400 font-medium whitespace-nowrap truncate max-w-[150px]">
                            ID Boutique: {log.userId}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-indigo-50 flex items-center justify-center text-indigo-600 font-black text-xs uppercase">
                          {log.userName ? log.userName.charAt(0) : 'U'}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-slate-700">{log.userName || 'Boutique Propriétaire'}</div>
                          <div className="text-[10px] text-slate-400 font-medium font-mono truncate max-w-[150px]">{log.userId}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-1.5 text-sm font-bold text-slate-700 whitespace-nowrap">
                        <Clock size={14} className="text-slate-400" />
                        {getFormattedDateTime(log.timestamp)}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
                        <LogIn size={14} className="text-indigo-500" />
                        <span>{log.details || 'Connecté avec succès'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex px-3 py-1 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-full text-[10px] font-black uppercase tracking-widest">
                        ACTIF
                      </span>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <motion.div
          key="email-config-panel"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm p-8 max-w-2xl mx-auto"
        >
          <div className="flex items-center gap-4 mb-8">
            <div className="w-14 h-14 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center">
              <Settings size={28} />
            </div>
            <div>
              <h2 className="text-2xl font-black text-slate-900 tracking-tight">Configuration Email (Resend)</h2>
              <p className="text-slate-500 font-medium text-sm mt-0.5">Configurer l'envoi direct d'emails automatiques noreply via l'API Resend.</p>
            </div>
          </div>

          <form onSubmit={handleSaveEmailConfig} className="space-y-6">
            <div className="space-y-2">
              <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Clé d'API Resend</label>
              <input
                type="password"
                value={emailConfig.resendApiKey}
                onChange={(e) => setEmailConfig({ ...emailConfig, resendApiKey: e.target.value })}
                className="w-full h-14 px-5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-mono text-slate-700"
                placeholder="re_abcdef1234567890..."
              />
              <p className="text-slate-400 text-[11px] font-medium leading-relaxed px-1">
                Disponible dans votre tableau de bord Resend. Une clé valide permet l'envoi instantané d'emails de notification automatiques "noreply".
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Email Expéditeur (From)</label>
                <input
                  type="email"
                  value={emailConfig.fromEmail}
                  onChange={(e) => setEmailConfig({ ...emailConfig, fromEmail: e.target.value })}
                  className="w-full h-14 px-5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-bold text-slate-700"
                  placeholder="noreply@votredomaine.com"
                  required
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Nom Expéditeur</label>
                <input
                  type="text"
                  value={emailConfig.fromName}
                  onChange={(e) => setEmailConfig({ ...emailConfig, fromName: e.target.value })}
                  className="w-full h-14 px-5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-bold text-slate-700"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingEmailConfig}
              className="w-full h-14 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-2xl shadow-xl shadow-indigo-150 transition-all hover:scale-[1.01] active:scale-95 disabled:opacity-50 disabled:scale-100 select-none flex items-center justify-center gap-2 cursor-pointer mt-4"
            >
              {savingEmailConfig ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <Send size={18} />
                  Sauvegarder la configuration
                </>
              )}
            </button>
          </form>
        </motion.div>
      )}

      <AnimatePresence>
        {editingShop && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setEditingShop(null)}
              className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white w-full max-w-xl rounded-[2.5rem] p-8 shadow-2xl relative z-10 overflow-hidden"
            >
              <div className="flex items-center gap-4 mb-6">
                <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center">
                  <Pencil size={24} />
                </div>
                <div>
                  <h3 className="text-xl font-black text-slate-800">Modifier la boutique</h3>
                  <p className="text-sm text-slate-500 font-medium tracking-tight">Mettre à jour les informations du profil</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Nom de la boutique</label>
                  <input
                    type="text"
                    value={editingShop.name}
                    onChange={(e) => setEditingShop({ ...editingShop, name: e.target.value })}
                    className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-bold text-slate-700"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Email Propriétaire</label>
                  <input
                    type="email"
                    value={editingShop.ownerEmail}
                    onChange={(e) => setEditingShop({ ...editingShop, ownerEmail: e.target.value })}
                    className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-bold text-slate-700"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Email de la Boutique</label>
                  <input
                    type="email"
                    value={editingShop.email}
                    onChange={(e) => setEditingShop({ ...editingShop, email: e.target.value })}
                    className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-bold text-slate-700"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Téléphone</label>
                  <input
                    type="tel"
                    value={editingShop.phone}
                    onChange={(e) => setEditingShop({ ...editingShop, phone: e.target.value })}
                    className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-bold text-slate-700"
                  />
                </div>

                <div className="space-y-2 md:col-span-2">
                  <label className="text-xs font-black text-slate-400 uppercase tracking-widest px-1">Adresse</label>
                  <textarea
                    value={editingShop.address}
                    onChange={(e) => setEditingShop({ ...editingShop, address: e.target.value })}
                    rows={2}
                    className="w-full px-5 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-bold text-slate-700 resize-none"
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-8">
                <button
                  onClick={() => setEditingShop(null)}
                  className="flex-1 h-14 bg-slate-50 text-slate-600 rounded-2xl font-black hover:bg-slate-100 transition-all font-sans"
                >
                  Annuler
                </button>
                <button
                  onClick={handleUpdateInfo}
                  className="flex-1 h-14 bg-indigo-600 text-white rounded-2xl font-black shadow-lg shadow-indigo-500/20 hover:bg-indigo-700 transition-all font-sans"
                >
                  Enregistrer
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {approvedShopEmailModal && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setApprovedShopEmailModal(null)}
              className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-white w-full max-w-lg rounded-[2.5rem] p-8 md:p-10 shadow-2xl relative z-10 overflow-hidden text-center"
            >
              <div className="absolute top-0 left-0 w-full h-2 bg-emerald-500" />
              
              <div className="w-16 h-16 bg-emerald-50 text-emerald-600 rounded-2xl flex items-center justify-center mx-auto mb-6">
                <Mail size={32} />
              </div>
              <h2 className="text-2xl font-black text-slate-850 mb-2">Notification par Email</h2>
              <p className="text-slate-500 mb-6 font-medium text-sm leading-relaxed">
                Un e-mail automatique d'approbation a été enregistré dans le système (Firestore `/mails`) pour la boutique <span className="font-bold text-slate-800">"{approvedShopEmailModal.name}"</span>. Vous pouvez aussi lui envoyer un e-mail direct :
              </p>

              {/* Template Preview */}
              <div className="bg-slate-50 border border-slate-100 rounded-2xl p-5 mb-6 text-left space-y-2 max-h-[180px] overflow-y-auto font-sans">
                <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Aperçu du mail :</div>
                <div className="text-xs font-semibold text-slate-600">
                  <span className="text-slate-400">À : </span>{approvedShopEmailModal.email || approvedShopEmailModal.ownerEmail}
                </div>
                <div className="text-xs font-semibold text-slate-600">
                  <span className="text-slate-400">Sujet : </span>Votre demande d'inscription a été approuvée !
                </div>
                <div className="border-t border-slate-200/60 my-2 pt-2 text-xs text-slate-500 leading-relaxed font-medium">
                  Bonjour,<br/><br/>
                  Votre demande d'inscription pour la boutique <strong>{approvedShopEmailModal.name}</strong> a été approuvée avec succès !<br/>
                  Vous pouvez dès maintenant vous connecter sur l'application et configurer votre mot de passe de sécurité.<br/><br/>
                  Cordialement,<br/>
                  L'Admin E-BOUTIQUE MANAGER
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  onClick={() => {
                    const subject = encodeURIComponent("Votre demande d'inscription a été approuvée !");
                    const body = encodeURIComponent(`Bonjour,\n\nVotre demande d'inscription pour la boutique "${approvedShopEmailModal.name}" a été approuvée avec succès !\nVous pouvez dès maintenant vous connecter sur l'application et configurer votre mot de passe de sécurité.\n\nCordialement,\nL'Admin E-BOUTIQUE MANAGER`);
                    const emailAddr = approvedShopEmailModal.email || approvedShopEmailModal.ownerEmail;
                    window.location.href = `mailto:${emailAddr}?subject=${subject}&body=${body}`;
                  }}
                  className="flex-1 h-14 bg-indigo-600 hover:bg-indigo-700 text-white font-black rounded-2xl shadow-xl shadow-indigo-150 transition-all active:scale-95 flex items-center justify-center gap-2 text-sm cursor-pointer"
                >
                  <ExternalLink size={18} />
                  Ouvrir ma messagerie
                </button>
                <button
                  onClick={() => setApprovedShopEmailModal(null)}
                  className="h-14 px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-2xl transition-all active:scale-95 text-sm cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
