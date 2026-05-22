import { useState, useEffect, FormEvent } from 'react';
import { db, collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, query, where, OperationType, handleFirestoreError, logAction, User, serverTimestamp } from '../lib/firebase';
import { Customer, ShopSettings } from '../types';
import { Plus, Search, User as UserIcon, Phone, MapPin, X, Save, Edit2, Trash2, MessageCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { getShopSettings, generateMatricule, formatPrice } from '../lib/utils';
import { DeleteConfirmationModal } from './DeleteConfirmationModal';

export function Customers({ user }: { user: User }) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null);
  const [shopSettings, setShopSettings] = useState<ShopSettings | null>(null);
  const [deleteData, setDeleteData] = useState<{ isOpen: boolean; customerId: string | null }>({
    isOpen: false,
    customerId: null
  });

  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: ''
  });

  useEffect(() => {
    async function fetchSettings() {
      const settings = await getShopSettings(user.uid);
      setShopSettings(settings);
    }
    fetchSettings();
  }, [user.uid]);

  useEffect(() => {
    if (editingCustomer) {
      setFormData({
        name: editingCustomer.name,
        phone: editingCustomer.phone || '',
        address: editingCustomer.address || ''
      });
      setIsModalOpen(true);
    } else {
      setFormData({ name: '', phone: '', address: '' });
    }
  }, [editingCustomer]);

  useEffect(() => {
    const q = query(collection(db, 'customers'), where('ownerId', '==', user.uid));
    const unsub = onSnapshot(q, (snap) => {
      setCustomers(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Customer)));
      setLoading(false);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'customers'));
    return () => unsub();
  }, [user.uid]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (editingCustomer) {
        await updateDoc(doc(db, 'customers', editingCustomer.id), {
          ...formData,
          updatedAt: serverTimestamp()
        });
        await logAction(user, 'Modifier client', 'Client', editingCustomer.id, `Client ${formData.name} modifié`);
        toast.success('Client mis à jour');
      } else {
        const shop = await getShopSettings(user.uid);
        const matricule = generateMatricule(shop.name, formData.name, customers.length + 1);

        const docRef = await addDoc(collection(db, 'customers'), {
          ...formData,
          ownerId: user.uid,
          matricule,
          totalSpent: 0,
          createdAt: serverTimestamp()
        });
        await logAction(user, 'Nouveau client', 'Client', docRef.id, `Client ${formData.name} créé avec matricule ${matricule}`);
        toast.success('Client ajouté avec succès');
      }
      setIsModalOpen(false);
      setEditingCustomer(null);
      setFormData({ name: '', phone: '', address: '' });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'customers');
    }
  };

  const confirmDelete = async () => {
    if (!deleteData.customerId) return;
    try {
      await deleteDoc(doc(db, 'customers', deleteData.customerId));
      await logAction(user, 'Supprimer client', 'Client', deleteData.customerId, 'Client supprimé');
      toast.success('Client supprimé');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'customers');
    }
  };

  const filteredCustomers = customers.filter(c => 
    c.name.toLowerCase().includes(search.toLowerCase()) || 
    (c.phone && c.phone.includes(search))
  );

  const openWhatsApp = (phone: string) => {
    const cleanPhone = phone.replace(/\D/g, '');
    window.open(`https://wa.me/${cleanPhone}`, '_blank');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Nos Clients</h1>
          <p className="text-slate-500 font-medium mt-1">Gérez votre base de données clients.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-95 shadow-xl shadow-indigo-200"
          >
            <Plus size={20} />
            Nouveau client
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <div className="relative">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <input
            type="text"
            placeholder="Rechercher un client par nom ou téléphone..."
            className="w-full h-16 pl-14 pr-6 bg-white border border-slate-100 rounded-[2rem] focus:ring-4 focus:ring-indigo-50 focus:border-indigo-600 outline-none transition-all shadow-sm font-medium"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead className="bg-slate-50 text-slate-400 uppercase text-[10px] font-bold tracking-wider">
                <tr>
                  <th className="px-8 py-4">Client</th>
                  <th className="px-8 py-4">Téléphone</th>
                  <th className="px-8 py-4">Adresse</th>
                  <th className="px-8 py-4">Dépenses</th>
                  <th className="px-8 py-4">Date d'inscription</th>
                  <th className="px-8 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-8 py-10 text-center text-slate-400 font-medium">Aucun client trouvé</td>
                  </tr>
                ) : (
                  filteredCustomers.map((customer, i) => (
                    <tr key={customer.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center font-bold text-sm border border-indigo-100">
                            {customer.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-bold text-slate-800 leading-tight">{customer.name}</p>
                            <span className="text-[10px] font-mono text-indigo-400 font-bold bg-indigo-50 px-1 py-0.5 rounded border border-indigo-100">{customer.matricule}</span>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-slate-600 font-medium">{customer.phone || '-'}</span>
                          {customer.phone && (
                            <button 
                              onClick={() => openWhatsApp(customer.phone!)}
                              className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center hover:bg-emerald-100 transition-colors"
                              title="Contacter sur WhatsApp"
                            >
                              <MessageCircle size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <p className="text-xs text-slate-500 font-medium max-w-[200px] truncate">{customer.address || '-'}</p>
                      </td>
                      <td className="px-8 py-5">
                        <span className="text-sm font-black text-indigo-600">{formatPrice(customer.totalSpent || 0)}</span>
                      </td>
                      <td className="px-8 py-5 text-xs text-slate-400 font-medium">
                        {customer.createdAt?.toDate ? format(customer.createdAt.toDate(), 'dd MMM yyyy', { locale: fr }) : '-'}
                      </td>
                      <td className="px-8 py-5 text-right">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => setEditingCustomer(customer)} className="p-2.5 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-xl transition-all shadow-sm border border-transparent hover:border-slate-100">
                            <Edit2 size={18} />
                          </button>
                          <button onClick={() => setDeleteData({ isOpen: true, customerId: customer.id })} className="p-2.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-xl transition-all shadow-sm border border-transparent hover:border-slate-100">
                            <Trash2 size={18} />
                          </button>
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

      <DeleteConfirmationModal
        isOpen={deleteData.isOpen}
        onClose={() => setDeleteData({ isOpen: false, customerId: null })}
        onConfirm={confirmDelete}
        correctPassword={shopSettings?.settingsPassword}
        title="Supprimer le client"
        message="Voulez-vous vraiment supprimer ce client de votre base de données ?"
      />

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-gray-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[85vh]"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-8 border-b border-gray-100 flex justify-between items-center bg-indigo-50/30 shrink-0">
                <h3 className="text-xl font-black text-slate-800">
                  {editingCustomer ? 'Modifier le client' : 'Nouveau client'}
                </h3>
                <button onClick={() => { setIsModalOpen(false); setEditingCustomer(null); }} className="p-2 hover:bg-white rounded-xl transition-all">
                  <X size={20} className="text-slate-400" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-2">Nom complet</label>
                    <input
                      required
                      type="text"
                      className="w-full h-14 px-6 rounded-2xl border border-slate-100 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-medium"
                      value={formData.name}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-2">Téléphone</label>
                    <input
                      type="tel"
                      className="w-full h-14 px-6 rounded-2xl border border-slate-100 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-medium"
                      value={formData.phone}
                      placeholder="+228 XX XX XX XX"
                      onChange={e => setFormData({ ...formData, phone: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-2">Adresse</label>
                    <textarea
                      rows={2}
                      className="w-full px-6 py-4 rounded-2xl border border-slate-100 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all resize-none font-medium text-sm"
                      value={formData.address}
                      placeholder="Ville, Quartier, Rue..."
                      onChange={e => setFormData({ ...formData, address: e.target.value })}
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full h-14 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-black flex items-center justify-center gap-2 mt-4 transition-all shadow-xl shadow-indigo-200"
                  >
                    <Save size={20} />
                    Enregistrer le client
                  </button>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}

