import { useState, useEffect, FormEvent } from 'react';
import { db, collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, query, where, orderBy, OperationType, handleFirestoreError, logAction, User, serverTimestamp } from '../lib/firebase';
import { Expense, ShopSettings } from '../types';
import { Plus, Search, X, Save, Edit2, Trash2, Receipt, Calendar, Tag, FileText } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { getShopSettings, formatPrice } from '../lib/utils';
import { DeleteConfirmationModal } from './DeleteConfirmationModal';

const CATEGORIES = [
  'Loyer',
  'Électricité',
  'Eau',
  'Internet',
  'Fournitures',
  'Transport',
  'Marketing',
  'Salaire',
  'Autre'
];

export function Expenses({ user }: { user: User }) {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [shopSettings, setShopSettings] = useState<ShopSettings | null>(null);
  const [deleteData, setDeleteData] = useState<{ isOpen: boolean; expenseId: string | null }>({
    isOpen: false,
    expenseId: null
  });

  const [formData, setFormData] = useState({
    amount: '',
    category: 'Fournitures',
    description: '',
    date: format(new Date(), 'yyyy-MM-dd')
  });

  useEffect(() => {
    async function fetchSettings() {
      const settings = await getShopSettings(user.uid);
      setShopSettings(settings);
    }
    fetchSettings();
  }, [user.uid]);

  useEffect(() => {
    if (editingExpense) {
      setFormData({
        amount: editingExpense.amount.toString(),
        category: editingExpense.category,
        description: editingExpense.description || '',
        date: format(editingExpense.date?.toDate ? editingExpense.date.toDate() : new Date(editingExpense.date), 'yyyy-MM-dd')
      });
      setIsModalOpen(true);
    } else {
      setFormData({ 
        amount: '', 
        category: 'Fournitures', 
        description: '', 
        date: format(new Date(), 'yyyy-MM-dd') 
      });
    }
  }, [editingExpense]);

  useEffect(() => {
    const q = query(
      collection(db, 'expenses'), 
      where('ownerId', '==', user.uid),
      orderBy('date', 'desc')
    );
    const unsub = onSnapshot(q, (snap) => {
      setExpenses(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Expense)));
      setLoading(false);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'expenses'));
    return () => unsub();
  }, [user.uid]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const expenseData = {
        ...formData,
        amount: parseFloat(formData.amount),
        date: new Date(formData.date),
      };

      if (editingExpense) {
        await updateDoc(doc(db, 'expenses', editingExpense.id), {
          ...expenseData,
          updatedAt: serverTimestamp()
        });
        await logAction(user, 'Modifier dépense', 'Dépense', editingExpense.id, `Dépense de ${formatPrice(expenseData.amount)} modifiée`);
        toast.success('Dépense mise à jour');
      } else {
        const docRef = await addDoc(collection(db, 'expenses'), {
          ...expenseData,
          ownerId: user.uid,
          createdAt: serverTimestamp()
        });
        await logAction(user, 'Nouvelle dépense', 'Dépense', docRef.id, `Dépense de ${formatPrice(expenseData.amount)} ajoutée (${formData.category})`);
        toast.success('Dépense enregistrée');
      }
      setIsModalOpen(false);
      setEditingExpense(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'expenses');
    }
  };

  const confirmDelete = async () => {
    if (!deleteData.expenseId) return;
    try {
      await deleteDoc(doc(db, 'expenses', deleteData.expenseId));
      await logAction(user, 'Supprimer dépense', 'Dépense', deleteData.expenseId, 'Dépense supprimée');
      toast.success('Dépense supprimée');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'expenses');
    }
  };

  const filteredExpenses = expenses.filter(e => 
    e.category.toLowerCase().includes(search.toLowerCase()) || 
    (e.description && e.description.toLowerCase().includes(search.toLowerCase()))
  );

  const totalExpenses = filteredExpenses.reduce((acc, curr) => acc + curr.amount, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Gestion des Dépenses</h1>
          <p className="text-slate-500 font-medium mt-1">Suivez les coûts opérationnels de votre boutique.</p>
        </div>
        <button
          onClick={() => setIsModalOpen(true)}
          className="bg-rose-600 hover:bg-rose-700 text-white px-8 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-95 shadow-xl shadow-rose-200"
        >
          <Plus size={20} />
          Nouvelle dépense
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 relative">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <input
            type="text"
            placeholder="Rechercher par catégorie ou description..."
            className="w-full h-16 pl-14 pr-6 bg-white border border-slate-100 rounded-[2rem] focus:ring-4 focus:ring-rose-50 focus:border-rose-600 outline-none transition-all shadow-sm font-medium"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        
        <div className="bg-rose-50 border border-rose-100 rounded-[2rem] p-6 flex items-center justify-between">
          <div>
            <p className="text-xs font-black text-rose-500 uppercase tracking-widest mb-1">Total affiché</p>
            <p className="text-2xl font-black text-rose-600">{formatPrice(totalExpenses)}</p>
          </div>
          <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-rose-600 shadow-sm">
            <Receipt size={24} />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-slate-400 uppercase text-[10px] font-bold tracking-wider">
              <tr>
                <th className="px-8 py-4">Dépense</th>
                <th className="px-8 py-4">Catégorie</th>
                <th className="px-8 py-4">Montant</th>
                <th className="px-8 py-4">Date</th>
                <th className="px-8 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-8 py-20 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-10 h-10 border-4 border-rose-600 border-t-transparent rounded-full animate-spin" />
                      <p className="text-slate-400 font-medium italic">Chargement des dépenses...</p>
                    </div>
                  </td>
                </tr>
              ) : filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-8 py-10 text-center text-slate-400 font-medium">Aucune dépense trouvée</td>
                </tr>
              ) : (
                filteredExpenses.map((expense) => (
                  <tr key={expense.id} className="hover:bg-rose-50/30 transition-colors group">
                    <td className="px-8 py-5">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-slate-50 text-slate-400 rounded-xl flex items-center justify-center font-bold text-sm border border-slate-100">
                          <Tag size={18} />
                        </div>
                        <div>
                          <p className="font-bold text-slate-800 leading-tight">
                            {expense.description || 'Pas de description'}
                          </p>
                          <span className="text-[10px] text-slate-400 font-medium">Réf: {expense.id.slice(0, 8)}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-8 py-5">
                      <span className="px-3 py-1 bg-slate-100 text-slate-600 rounded-full text-[10px] font-bold uppercase tracking-wider">
                        {expense.category}
                      </span>
                    </td>
                    <td className="px-8 py-5">
                      <span className="text-sm font-black text-rose-600">{formatPrice(expense.amount)}</span>
                    </td>
                    <td className="px-8 py-5">
                      <div className="flex items-center gap-2 text-xs text-slate-500 font-medium">
                        <Calendar size={14} className="text-slate-400" />
                        {expense.date?.toDate ? format(expense.date.toDate(), 'dd MMM yyyy', { locale: fr }) : format(new Date(expense.date), 'dd MMM yyyy', { locale: fr })}
                      </div>
                    </td>
                    <td className="px-8 py-5 text-right">
                      <div className="flex justify-end gap-2">
                        <button onClick={() => setEditingExpense(expense)} className="p-2.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-xl transition-all shadow-sm border border-transparent hover:border-slate-100">
                          <Edit2 size={18} />
                        </button>
                        <button onClick={() => setDeleteData({ isOpen: true, expenseId: expense.id })} className="p-2.5 text-slate-400 hover:text-rose-900 hover:bg-white rounded-xl transition-all shadow-sm border border-transparent hover:border-slate-100">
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

      <DeleteConfirmationModal
        isOpen={deleteData.isOpen}
        onClose={() => setDeleteData({ isOpen: false, expenseId: null })}
        onConfirm={confirmDelete}
        correctPassword={shopSettings?.settingsPassword}
        title="Supprimer la dépense"
        message="Cette action est irréversible. Voulez-vous vraiment supprimer cette dépense ?"
      />

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[85vh]"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-rose-50/30 shrink-0">
                <h3 className="text-xl font-black text-slate-800">
                  {editingExpense ? 'Modifier la dépense' : 'Nouvelle dépense'}
                </h3>
                <button onClick={() => { setIsModalOpen(false); setEditingExpense(null); }} className="p-2 hover:bg-white rounded-xl transition-all">
                  <X size={20} className="text-slate-400" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar p-8">
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-2">Montant (CFA)</label>
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      className="w-full h-14 px-6 rounded-2xl border border-slate-100 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none transition-all font-black text-lg text-rose-600"
                      value={formData.amount}
                      onChange={e => setFormData({ ...formData, amount: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-2">Date</label>
                    <input
                      required
                      type="date"
                      className="w-full h-14 px-6 rounded-2xl border border-slate-100 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none transition-all font-medium"
                      value={formData.date}
                      onChange={e => setFormData({ ...formData, date: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-2">Catégorie</label>
                    <div className="grid grid-cols-2 gap-2">
                      {CATEGORIES.map(cat => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setFormData({ ...formData, category: cat })}
                          className={`py-3 rounded-xl border text-[10px] font-black uppercase tracking-wider transition-all ${
                            formData.category === cat 
                              ? 'bg-rose-600 border-rose-600 text-white shadow-lg shadow-rose-200' 
                              : 'bg-slate-50 border-slate-100 text-slate-400 hover:border-rose-200'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 px-2">Description</label>
                    <textarea
                      rows={2}
                      className="w-full px-6 py-4 rounded-2xl border border-slate-100 bg-slate-50 focus:bg-white focus:ring-4 focus:ring-rose-500/10 focus:border-rose-500 outline-none transition-all resize-none font-medium text-sm"
                      value={formData.description}
                      placeholder="Détails de la dépense..."
                      onChange={e => setFormData({ ...formData, description: e.target.value })}
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full h-14 bg-rose-600 hover:bg-rose-700 text-white rounded-2xl font-black flex items-center justify-center gap-2 mt-4 transition-all shadow-xl shadow-rose-200"
                  >
                    <Save size={20} />
                    Enregistrer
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
