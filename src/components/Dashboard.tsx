import { useState, useEffect } from 'react';
import { db, collection, onSnapshot, query, where, orderBy, limit, OperationType, handleFirestoreError, User } from '../lib/firebase';
import { Product, Order, Customer, Expense } from '../types';
import { Package, ShoppingCart, Users, TrendingUp, AlertCircle, Bell, Wallet, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Cell } from 'recharts';
import { format, subDays, isWithinInterval, startOfDay, endOfDay } from 'date-fns';
import { fr } from 'date-fns/locale';
import { formatPrice } from '../lib/utils';

export function Dashboard({ user }: { user: User }) {
  const [stats, setStats] = useState<{
    productsCount: number;
    ordersCount: number;
    customersCount: number;
    totalRevenue: number;
    totalExpenses: number;
    recentOrders: Order[];
    lowStockItems: Product[];
    chartData: any[];
    expenses: Expense[];
  }>({
    productsCount: 0,
    ordersCount: 0,
    customersCount: 0,
    totalRevenue: 0,
    totalExpenses: 0,
    recentOrders: [],
    lowStockItems: [],
    chartData: [],
    expenses: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubProducts = onSnapshot(query(collection(db, 'products'), where('ownerId', '==', user.uid)), (snap) => {
      const products = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product));
      setStats(prev => ({ 
        ...prev, 
        productsCount: snap.size,
        lowStockItems: products.filter(p => p.stockQuantity <= (p.alertThreshold || 5))
      }));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'products'));

    const unsubOrders = onSnapshot(query(collection(db, 'orders'), where('ownerId', '==', user.uid), orderBy('createdAt', 'desc')), (snap) => {
      const orders = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order));
      const total = orders.reduce((acc, curr) => acc + curr.totalAmount, 0);
      
      // Generate chart data for last 7 days
      const last7Days = Array.from({ length: 7 }, (_, i) => {
        const d = subDays(new Date(), i);
        return {
          date: format(d, 'dd MMM', { locale: fr }),
          sales: 0,
          rawDate: d
        };
      }).reverse();

      last7Days.forEach(day => {
        const dayOrders = orders.filter(o => {
          const oDate = o.createdAt?.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
          return format(oDate, 'yyyy-MM-dd') === format(day.rawDate, 'yyyy-MM-dd');
        });
        day.sales = dayOrders.reduce((acc, curr) => acc + curr.totalAmount, 0);
      });

      setStats(prev => ({ 
        ...prev, 
        ordersCount: snap.size, 
        totalRevenue: total,
        recentOrders: orders.slice(0, 5),
        chartData: last7Days
      }));
      setLoading(false);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'orders'));

    const unsubExpenses = onSnapshot(query(collection(db, 'expenses'), where('ownerId', '==', user.uid)), (snap) => {
      const expenses = snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Expense));
      const total = expenses.reduce((acc, curr) => acc + curr.amount, 0);
      setStats(prev => ({ ...prev, totalExpenses: total, expenses }));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'expenses'));

    const unsubCustomers = onSnapshot(query(collection(db, 'customers'), where('ownerId', '==', user.uid)), (snap) => {
      setStats(prev => ({ ...prev, customersCount: snap.size }));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'customers'));

    return () => {
      unsubProducts();
      unsubOrders();
      unsubExpenses();
      unsubCustomers();
    };
  }, [user.uid]);

  const profit = stats.totalRevenue - stats.totalExpenses;

  const statCards = [
    { 
      name: 'Ventes totales', 
      value: formatPrice(stats.totalRevenue), 
      icon: TrendingUp, 
      color: 'text-white', 
      bg: 'bg-indigo-600 shadow-indigo-600/20',
      trend: '+12%' 
    },
    { 
      name: 'Dépenses totales', 
      value: formatPrice(stats.totalExpenses), 
      icon: Wallet, 
      color: 'text-white', 
      bg: 'bg-rose-600 shadow-rose-600/20',
      trend: '-5%' 
    },
    { 
      name: 'Bénéfice Net', 
      value: formatPrice(profit), 
      icon: TrendingUp, 
      color: 'text-white', 
      bg: profit >= 0 ? 'bg-emerald-600 shadow-emerald-600/20' : 'bg-orange-600 shadow-orange-600/20' 
    },
    { 
      name: 'Commandes', 
      value: stats.ordersCount, 
      icon: ShoppingCart, 
      color: 'text-white', 
      bg: 'bg-amber-600 shadow-amber-600/20' 
    },
  ];

  const [showNotifications, setShowNotifications] = useState(false);

  if (loading) return null;

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-10 pb-10"
    >
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-6">
        <div className="flex-1">
          <h1 className="text-4xl font-extrabold text-slate-800 tracking-tight">Vue d'ensemble</h1>
          <p className="text-slate-500 font-medium mt-1">Gérez la croissance de votre boutique avec précision.</p>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="relative">
            <button 
              onClick={() => setShowNotifications(!showNotifications)}
              className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center text-slate-400 hover:text-indigo-600 transition-all border border-slate-100 shadow-sm relative group"
            >
              <Bell size={28} />
              {stats.lowStockItems.length > 0 && (
                <span className="absolute top-3 right-3 w-5 h-5 bg-rose-500 text-white text-[10px] font-black rounded-full flex items-center justify-center border-2 border-white animate-pulse">
                  {stats.lowStockItems.length}
                </span>
              )}
            </button>

            <AnimatePresence>
              {showNotifications && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setShowNotifications(false)} />
                  <motion.div
                    initial={{ opacity: 0, y: 15, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 15, scale: 0.95 }}
                    className="absolute right-0 mt-4 w-96 bg-white rounded-[2rem] shadow-[0_20px_50px_rgba(0,0,0,0.15)] border border-slate-100 z-50 overflow-hidden"
                  >
                    <div className="p-6 bg-slate-50 border-b border-slate-100 flex justify-between items-center">
                      <p className="text-xs font-black text-slate-800 uppercase tracking-widest">Stock en danger</p>
                      <span className="text-[10px] font-bold text-slate-400">{stats.lowStockItems.length} produits</span>
                    </div>
                    <div className="max-h-[400px] overflow-y-auto">
                      {stats.lowStockItems.length === 0 ? (
                        <div className="p-10 text-center">
                          <AlertCircle size={32} className="mx-auto text-slate-200 mb-3" />
                          <p className="text-sm text-slate-400 font-medium">Tout votre stock est optimal</p>
                        </div>
                      ) : (
                        <div className="divide-y divide-slate-50">
                          {stats.lowStockItems.map(item => (
                            <div key={item.id} className="p-5 hover:bg-slate-50 transition-colors flex items-center gap-4">
                              <div className="w-12 h-12 bg-rose-50 rounded-2xl flex items-center justify-center text-rose-500 border border-rose-100">
                                <AlertCircle size={24} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-bold text-slate-800 truncate">{item.name}</p>
                                <div className="flex items-center gap-2 mt-1">
                                  <span className="text-[10px] font-black uppercase bg-rose-100 text-rose-600 px-2 py-0.5 rounded">Stock: {item.stockQuantity}</span>
                                  <span className="text-[10px] text-slate-400 font-medium">Seuil: {item.alertThreshold || 5}</span>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>

          <div className="flex items-center gap-5 bg-white pl-4 pr-6 py-2 rounded-[2rem] border border-slate-100 shadow-sm">
            <div className="w-10 h-10 rounded-2xl overflow-hidden bg-indigo-50 flex items-center justify-center border border-indigo-100">
              {user.photoURL ? (
                <img src={user.photoURL} alt="Profile" className="w-full h-full object-cover" />
              ) : (
                <span className="font-black text-indigo-600 uppercase">{user.displayName?.charAt(0) || user.email?.charAt(0)}</span>
              )}
            </div>
            <div className="hidden sm:block">
              <p className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em] leading-none mb-1">Gérant</p>
              <p className="text-sm font-bold text-slate-800 tracking-tight leading-none truncate max-w-[140px]">{user.displayName || user.email}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statCards.map((stat, i) => (
          <motion.div
            key={stat.name}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className={`${stat.bg} p-8 rounded-[2.5rem] text-white shadow-xl group relative overflow-hidden`}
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
        <div className="lg:col-span-2 space-y-8">
          {/* Revenue Chart */}
          <div className="bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm relative overflow-hidden">
            <div className="flex items-center justify-between mb-10">
              <div>
                <h3 className="font-black text-xl text-slate-800 tracking-tight">Performance des Ventes</h3>
                <p className="text-slate-400 text-sm font-medium">Evolution des 7 derniers jours</p>
              </div>
              <div className="flex gap-4">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-indigo-500" />
                  <span className="text-[10px] font-black uppercase text-slate-400">Revenus</span>
                </div>
              </div>
            </div>
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={stats.chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorSales" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis 
                    dataKey="date" 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }} 
                  />
                  <YAxis 
                    axisLine={false} 
                    tickLine={false} 
                    tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }}
                  />
                  <Tooltip 
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 25px rgba(0,0,0,0.1)' }}
                    itemStyle={{ fontWeight: 800, fontSize: '12px' }}
                    labelStyle={{ fontWeight: 800, color: '#1e293b', marginBottom: '4px' }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="sales" 
                    stroke="#6366f1" 
                    strokeWidth={4}
                    fillOpacity={1} 
                    fill="url(#colorSales)" 
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-8 border-b border-slate-100 flex justify-between items-center">
              <h3 className="font-black text-xl text-slate-800 tracking-tight">Dernières transactions</h3>
              <button className="text-xs font-black text-indigo-600 uppercase tracking-widest hover:underline">Voir tout</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-slate-50 text-slate-400 uppercase text-[10px] font-bold tracking-[0.2em]">
                  <tr>
                    <th className="px-8 py-5">Client / Dépense</th>
                    <th className="px-8 py-5">Type</th>
                    <th className="px-8 py-5">Montant</th>
                    <th className="px-8 py-5 text-right">Statut</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {stats.recentOrders.length === 0 && stats.expenses.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-8 py-10 text-center text-slate-400 font-medium italic">Aucun mouvement récent</td>
                    </tr>
                  ) : (
                    [
                      ...stats.recentOrders.slice(0, 3).map(o => ({ ...o, type: 'VENTE' as const })),
                      ...stats.expenses.slice(0, 2).map(e => ({ ...e, type: 'DÉPENSE' as const, createdAt: e.date }))
                    ]
                    .sort((a, b) => {
                      const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt);
                      const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt);
                      return dateB.getTime() - dateA.getTime();
                    })
                    .map((item, i) => (
                      <tr key={i} className="hover:bg-slate-50 transition-colors group">
                        <td className="px-8 py-6">
                          <div className="flex items-center gap-4">
                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black text-xs shadow-sm border ${
                              item.type === 'VENTE' ? 'bg-indigo-50 text-indigo-600 border-indigo-100' : 'bg-rose-50 text-rose-600 border-rose-100'
                            }`}>
                              {item.type === 'VENTE' ? 'V' : 'D'}
                            </div>
                            <div>
                              <p className="font-bold text-slate-800">{'customerName' in item ? item.customerName : item.description || item.category}</p>
                              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                                {item.createdAt?.toDate ? format(item.createdAt.toDate(), 'dd MMM, HH:mm', { locale: fr }) : format(new Date(item.createdAt), 'dd MMM, HH:mm', { locale: fr })}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-8 py-6">
                          <span className={`text-[10px] font-black px-3 py-1 rounded-full uppercase tracking-widest ${
                            item.type === 'VENTE' ? 'bg-indigo-100 text-indigo-700' : 'bg-rose-100 text-rose-700'
                          }`}>
                            {item.type}
                          </span>
                        </td>
                        <td className="px-8 py-6 font-black text-slate-800">
                          {formatPrice('totalAmount' in item ? item.totalAmount : item.amount)}
                        </td>
                        <td className="px-8 py-6 text-right">
                          <div className={`flex justify-end items-center gap-2 ${item.type === 'VENTE' ? 'text-emerald-500' : 'text-rose-500'}`}>
                            {item.type === 'VENTE' ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
                            <span className="text-[10px] font-black uppercase tracking-widest">Confirmé</span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="space-y-8">
          {/* Expenses Breakdown */}
          <div className="bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm">
            <h3 className="font-black text-xl text-slate-800 mb-8 flex items-center gap-2">
              <Wallet size={28} className="text-rose-600" />
              Répartition des dépenses
            </h3>
            <div className="space-y-4">
              {Object.entries(
                stats.expenses.reduce((acc, curr) => {
                  acc[curr.category] = (acc[curr.category] || 0) + curr.amount;
                  return acc;
                }, {} as Record<string, number>)
              )
              .sort((a, b) => (b[1] as number) - (a[1] as number))
              .map(([cat, amount]) => (
                <div key={cat} className="space-y-2">
                  <div className="flex justify-between text-[10px] font-black uppercase tracking-widest text-slate-400">
                    <span>{cat}</span>
                    <span className="text-slate-800">{formatPrice(amount as number)}</span>
                  </div>
                  <div className="h-2 bg-slate-50 rounded-full overflow-hidden">
                    <motion.div 
                      initial={{ width: 0 }}
                      animate={{ width: `${stats.totalExpenses > 0 ? ((amount as number) / stats.totalExpenses) * 100 : 0}%` }}
                      className="h-full bg-rose-500 rounded-full"
                    />
                  </div>
                </div>
              ))}
              {stats.expenses.length === 0 && (
                <p className="text-sm text-slate-400 text-center py-4 italic">Aucune dépense enregistrée</p>
              )}
            </div>
          </div>

          {/* Inventory Health */}
          <div className="bg-white p-8 rounded-[3rem] border border-slate-100 shadow-sm">
            <h3 className="font-black text-xl text-slate-800 mb-8 flex items-center gap-2">
              <Package size={28} className="text-indigo-600" />
              Santé de l'inventaire
            </h3>
            
            <div className="space-y-6">
              <div className="flex justify-between items-end mb-2 px-1">
                <span className="text-xs font-black text-slate-400 uppercase tracking-widest">Alertes critiques</span>
                <span className="text-2xl font-black text-rose-600">{stats.lowStockItems.length}</span>
              </div>
              
              <div className="space-y-4">
                {stats.lowStockItems.length === 0 ? (
                  <div className="bg-emerald-50 border border-emerald-100 p-6 rounded-[2rem] text-center">
                    <p className="text-emerald-600 font-black text-xs uppercase tracking-widest leading-loose">Stock Optimal ✨</p>
                    <p className="text-emerald-400 text-[10px] font-medium">Tous vos produits sont disponibles</p>
                  </div>
                ) : (
                  stats.lowStockItems.slice(0, 4).map((item) => (
                    <div key={item.id} className="flex justify-between items-center p-5 rounded-[2rem] bg-rose-50/50 border border-rose-100/30 group hover:border-rose-300 transition-all">
                      <div>
                        <p className="text-sm font-bold text-slate-800 group-hover:text-rose-900 transition-colors">{item.name}</p>
                        <div className="flex items-center gap-2 mt-1">
                          <div className="w-2 h-2 rounded-full bg-rose-500" />
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">{item.category}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-[10px] font-black text-rose-600 bg-rose-100 px-3 py-1 rounded-full uppercase">
                          {item.stockQuantity} unités
                        </span>
                      </div>
                    </div>
                  ))
                )}
                
                {stats.lowStockItems.length > 4 && (
                  <button className="w-full py-4 text-[10px] font-black text-rose-600 uppercase tracking-widest hover:bg-rose-50 rounded-2xl transition-all">
                    Voir les {stats.lowStockItems.length - 4} autres
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="bg-slate-900 p-8 rounded-[3rem] text-white shadow-2xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/20 rounded-full blur-3xl -mr-16 -mt-16 group-hover:bg-indigo-500/30 transition-all duration-500" />
            <h3 className="font-black text-xl mb-8 relative z-10">Clients & Fidélité</h3>
            
            <div className="space-y-8 relative z-10">
              <div className="flex items-center gap-5">
                <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center backdrop-blur-md">
                  <Users size={28} className="text-indigo-400" />
                </div>
                <div>
                  <p className="text-[10px] font-black text-white/40 uppercase tracking-widest mb-1">Total Clients</p>
                  <p className="text-3xl font-black">{stats.customersCount}</p>
                </div>
              </div>
              
              <div className="pt-8 border-t border-white/10">
                <p className="text-[10px] font-black text-white/40 uppercase tracking-[0.2em] mb-4">Ticket Moyen</p>
                <div className="flex items-end justify-between">
                  <p className="text-2xl font-black">{formatPrice(stats.ordersCount > 0 ? Number(stats.totalRevenue) / stats.ordersCount : 0)}</p>
                  <div className="text-emerald-400 flex items-center gap-1 mb-1">
                    <ArrowUpRight size={14} />
                    <span className="text-[10px] font-bold">+2.4%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
