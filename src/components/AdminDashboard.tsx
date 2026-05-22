import React, { useState, useEffect } from 'react';
import { db, collection, onSnapshot, query, OperationType, handleFirestoreError, User } from '../lib/firebase';
import { ShopSettings } from '../types';
import { Store, CheckCircle2, Clock, XCircle, TrendingUp, Users, Shield, Wallet } from 'lucide-react';
import { motion } from 'motion/react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { format, subDays } from 'date-fns';
import { fr } from 'date-fns/locale';

export function AdminDashboard({ user }: { user: User }) {
  const [shops, setShops] = useState<(ShopSettings & { id: string })[]>([]);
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

  const stats = {
    total: shops.length,
    approved: shops.filter(s => s.status === 'approved').length,
    pending: shops.filter(s => s.status === 'pending').length,
    rejected: shops.filter(s => s.status === 'rejected').length,
    activated: shops.filter(s => s.isActivated).length,
    deactivated: shops.filter(s => s.isDeactivated).length,
  };

  const statCards = [
    { name: 'Total Boutiques', value: stats.total, icon: Store, bg: 'bg-indigo-600' },
    { name: 'Approuvées', value: stats.approved, icon: CheckCircle2, bg: 'bg-emerald-600' },
    { name: 'En attente', value: stats.pending, icon: Clock, bg: 'bg-amber-600' },
    { name: 'Désactivées', value: stats.deactivated, icon: Shield, bg: 'bg-slate-900' },
  ];

  // Dummy chart data for growth
  const chartData = Array.from({ length: 7 }, (_, i) => {
    const d = subDays(new Date(), i);
    return {
      date: format(d, 'dd MMM', { locale: fr }),
      shops: Math.floor(Math.random() * 5) + stats.total - 10,
    };
  }).reverse();

  if (loading) return null;

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-10 pb-10"
    >
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
        <div className="flex-1">
          <h1 className="text-4xl font-extrabold text-slate-800 tracking-tight">Tableau de bord Principal</h1>
          <p className="text-slate-500 font-medium mt-1">Surveillez l'ensemble de l'écosystème E-Boutique.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, i) => (
          <motion.div
            key={stat.name}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className={`${stat.bg} p-8 rounded-[2.5rem] text-white shadow-xl relative overflow-hidden group`}
          >
            <div className="absolute -right-4 -bottom-4 opacity-10 group-hover:scale-110 transition-transform duration-500">
              <stat.icon size={120} />
            </div>
            <div className="relative z-10">
              <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-6 backdrop-blur-md">
                <stat.icon size={24} />
              </div>
              <p className="text-xs uppercase font-bold tracking-[0.2em] opacity-80">{stat.name}</p>
              <h3 className="text-3xl font-black mt-2 tracking-tight">{stat.value}</h3>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h3 className="font-black text-xl text-slate-800 tracking-tight">Croissance des Boutiques</h3>
              <p className="text-slate-400 text-sm font-medium">Nouveaux partenaires sur les 7 derniers jours</p>
            </div>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorShops" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }} />
                <Tooltip />
                <Area type="monotone" dataKey="shops" stroke="#6366f1" strokeWidth={4} fillOpacity={1} fill="url(#colorShops)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-slate-900 p-8 rounded-[3rem] text-white shadow-2xl relative overflow-hidden flex flex-col justify-center">
          <div className="space-y-8 relative z-10">
            <div className="flex items-center gap-5">
              <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center backdrop-blur-md">
                <Shield size={28} className="text-indigo-400" />
              </div>
              <div>
                <p className="text-[10px] font-black text-white/40 uppercase tracking-widest mb-1">Super Administrateur</p>
                <p className="text-xl font-black truncate max-w-[180px]">{user.displayName || 'Gildas'}</p>
              </div>
            </div>
            
            <div className="pt-8 border-t border-white/10">
              <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] mb-4">Aperçu rapide</p>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-white/5 rounded-2xl">
                  <p className="text-[10px] font-bold text-indigo-300 uppercase mb-1">Actives</p>
                  <p className="text-xl font-black">{stats.activated}</p>
                </div>
                <div className="p-4 bg-white/5 rounded-2xl">
                  <p className="text-[10px] font-bold text-rose-300 uppercase mb-1">Rejetées</p>
                  <p className="text-xl font-black">{stats.rejected}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
