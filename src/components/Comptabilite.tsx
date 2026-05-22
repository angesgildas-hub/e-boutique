import React, { useState, useEffect } from 'react';
import { db, collection, onSnapshot, query, OperationType, handleFirestoreError, User } from '../lib/firebase';
import { ShopSettings } from '../types';
import { Receipt, Search, Filter, Calendar, CreditCard, CheckCircle2, Clock, XCircle, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { formatPrice } from '../lib/utils';

export function Comptabilite({ user }: { user: User }) {
  const [shops, setShops] = useState<(ShopSettings & { id: string })[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubShops = onSnapshot(query(collection(db, 'settings')), (snap) => {
      const shopData = snap.docs
        .map(doc => ({ ...doc.data() as ShopSettings, id: doc.id }))
        .filter(shop => shop.id !== 'shop');
      setShops(shopData);
      setLoading(false);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'settings'));

    return () => unsubShops();
  }, []);

  const filteredShops = shops.filter(shop => 
    shop.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    shop.ownerEmail?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const stats = {
    active: shops.filter(s => {
      if (!s.licenseExpiry) return false;
      const expiry = s.licenseExpiry.toDate ? s.licenseExpiry.toDate() : new Date(s.licenseExpiry);
      return expiry > new Date();
    }).length,
    expired: shops.filter(s => {
      if (!s.licenseExpiry) return true;
      const expiry = s.licenseExpiry.toDate ? s.licenseExpiry.toDate() : new Date(s.licenseExpiry);
      return expiry <= new Date();
    }).length,
  };

  const getFormattedDate = (date: any) => {
    if (!date) return 'Aucune';
    try {
      const d = typeof date.toDate === 'function' ? date.toDate() : new Date(date);
      return format(d, 'PPP', { locale: fr });
    } catch (e) {
      return 'Date invalide';
    }
  };

  const isExpired = (date: any) => {
    if (!date) return true;
    try {
      const d = typeof date.toDate === 'function' ? date.toDate() : new Date(date);
      return d <= new Date();
    } catch (e) {
      return true;
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <Receipt className="text-emerald-600" size={36} />
            Comptabilité
          </h1>
          <p className="text-slate-500 font-medium mt-1">Suivi des abonnements et paiements des boutiques.</p>
        </div>
        
        <div className="relative w-full md:w-96">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <input
            type="text"
            placeholder="Rechercher une boutique..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-4 bg-white border border-slate-100 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all shadow-sm font-medium"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-emerald-600 p-8 rounded-[2.5rem] text-white shadow-xl flex items-center justify-between overflow-hidden relative group">
          <div className="relative z-10">
            <p className="text-xs uppercase font-bold tracking-widest opacity-80">Abonnements Actifs</p>
            <h3 className="text-4xl font-black mt-2">{stats.active}</h3>
          </div>
          <CheckCircle2 size={100} className="absolute -right-4 -bottom-4 opacity-10 group-hover:scale-110 transition-transform duration-500" />
        </div>
        <div className="bg-rose-600 p-8 rounded-[2.5rem] text-white shadow-xl flex items-center justify-between overflow-hidden relative group">
          <div className="relative z-10">
            <p className="text-xs uppercase font-bold tracking-widest opacity-80">Abonnements Expirés</p>
            <h3 className="text-4xl font-black mt-2">{stats.expired}</h3>
          </div>
          <AlertCircle size={100} className="absolute -right-4 -bottom-4 opacity-10 group-hover:scale-110 transition-transform duration-500" />
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
          <h3 className="font-black text-xl text-slate-800 tracking-tight">Liste des paiements</h3>
          <div className="flex gap-2">
            <span className="px-3 py-1 bg-white border border-slate-200 rounded-full text-[10px] font-black uppercase text-slate-400">Toutes les boutiques</span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="text-[10px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
              <tr>
                <th className="px-8 py-5">Boutique</th>
                <th className="px-8 py-5">Email Propriétaire</th>
                <th className="px-8 py-5">Date d'expiration</th>
                <th className="px-8 py-5">Statut</th>
                <th className="px-8 py-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {filteredShops.map((shop) => {
                const expired = isExpired(shop.licenseExpiry);
                return (
                  <tr key={shop.id} className="hover:bg-slate-50 transition-colors group">
                    <td className="px-8 py-6">
                      <div className="font-bold text-slate-900">{shop.name}</div>
                      <div className="text-[10px] text-slate-400 font-medium">Boutique ID: {shop.id.substring(0, 8)}...</div>
                    </td>
                    <td className="px-8 py-6">
                      <div className="text-sm text-slate-600 font-medium">{shop.ownerEmail}</div>
                    </td>
                    <td className="px-8 py-6 font-bold text-slate-700">
                      {getFormattedDate(shop.licenseExpiry)}
                    </td>
                    <td className="px-8 py-6">
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
                        expired ? 'bg-rose-50 text-rose-600 border border-rose-100' : 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                      }`}>
                        {expired ? 'Expiré' : 'Payé'}
                      </span>
                    </td>
                    <td className="px-8 py-6 text-right">
                      <button className="text-xs font-black text-emerald-600 hover:underline uppercase tracking-widest">Voir Détails</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
