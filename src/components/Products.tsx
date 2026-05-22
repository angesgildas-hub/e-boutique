import React, { useState, useEffect, FormEvent, useRef } from 'react';
import { db, collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, query, where, OperationType, handleFirestoreError, logAction, User, serverTimestamp } from '../lib/firebase';
import { Product, ShopSettings } from '../types';
import { Plus, Search, Edit2, Trash2, X, Save, Package, Camera } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import { getShopSettings, generateMatricule, formatPrice } from '../lib/utils';
import { DeleteConfirmationModal } from './DeleteConfirmationModal';

export function Products({ user }: { user: User }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [shopSettings, setShopSettings] = useState<ShopSettings | null>(null);
  const [deleteData, setDeleteData] = useState<{ isOpen: boolean; productId: string | null }>({
    isOpen: false,
    productId: null
  });

  const [formData, setFormData] = useState({
    name: '',
    matricule: '',
    description: '',
    category: '',
    price: 0,
    costPrice: 0,
    stockQuantity: 0,
    alertThreshold: 5,
    imageUrl: ''
  });

  useEffect(() => {
    async function fetchSettings() {
      const settings = await getShopSettings(user.uid);
      setShopSettings(settings);
    }
    fetchSettings();
  }, [user.uid]);

  useEffect(() => {
    const q = query(collection(db, 'products'), where('ownerId', '==', user.uid));
    const unsub = onSnapshot(q, (snap) => {
      setProducts(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
      setLoading(false);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'products'));
    return () => unsub();
  }, [user.uid]);

  const openModal = (product: Product | null = null) => {
    if (product) {
      setEditingProduct(product);
      setFormData({
        name: product.name,
        matricule: product.matricule || '',
        description: product.description || '',
        category: product.category || '',
        price: product.price,
        costPrice: product.costPrice || 0,
        stockQuantity: product.stockQuantity,
        alertThreshold: product.alertThreshold || 5,
        imageUrl: product.imageUrl || ''
      });
    } else {
      setEditingProduct(null);
      setFormData({
        name: '',
        matricule: '',
        description: '',
        category: '',
        price: 0,
        costPrice: 0,
        stockQuantity: 0,
        alertThreshold: 5,
        imageUrl: ''
      });
    }
    setIsModalOpen(true);
  };

  const handleCapture = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setFormData(prev => ({ ...prev, imageUrl: reader.result as string }));
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      const shop = await getShopSettings(user.uid);
      let matricule = formData.matricule;
      
      if (!editingProduct) {
        matricule = generateMatricule(shop.name, formData.name, products.length + 1);
      }

      const data = {
        ...formData,
        ownerId: user.uid,
        matricule,
        updatedAt: serverTimestamp(),
        createdAt: editingProduct ? editingProduct.createdAt : serverTimestamp()
      };

      if (editingProduct) {
        await updateDoc(doc(db, 'products', editingProduct.id), data);
        await logAction(user, 'Modification', 'Produit', editingProduct.id, `Produit ${data.name} mis à jour`);
        toast.success('Produit mis à jour');
      } else {
        const docRef = await addDoc(collection(db, 'products'), data);
        await logAction(user, 'Ajout', 'Produit', docRef.id, `Produit ${data.name} crée`);
        toast.success('Produit ajouté');
      }
      setIsModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'products');
    }
  };

  const confirmDelete = async () => {
    if (!deleteData.productId) return;
    try {
      await deleteDoc(doc(db, 'products', deleteData.productId));
      await logAction(user, 'Suppression', 'Produit', deleteData.productId, `Produit ID ${deleteData.productId} supprimé`);
      toast.success('Produit supprimé');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'products');
    }
  };

  const filteredProducts = products.filter(p => 
    p.name.toLowerCase().includes(search.toLowerCase()) || 
    p.category?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Gestion des produits</h1>
          <p className="text-slate-500 font-medium mt-1">Gérez votre inventaire et vos prix.</p>
        </div>
        <button
          onClick={() => openModal()}
          className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-95 shadow-xl shadow-indigo-200"
        >
          <Plus size={20} />
          Ajouter un produit
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <div className="relative">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <input
            type="text"
            placeholder="Rechercher un produit, une catégorie..."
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
                  <th className="px-8 py-4">Produit</th>
                  <th className="px-8 py-4">Catégorie</th>
                  <th className="px-8 py-4">Prix</th>
                  <th className="px-8 py-4">Stock</th>
                  <th className="px-8 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-8 py-10 text-center text-slate-400 font-medium">Aucun produit trouvé</td>
                  </tr>
                ) : (
                  filteredProducts.map((product) => (
                    <tr key={product.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="px-8 py-5">
                        <div className="flex items-center gap-4">
                          <div className="w-12 h-12 bg-slate-100 rounded-xl flex items-center justify-center overflow-hidden border border-slate-100 shadow-inner">
                            {product.imageUrl ? (
                              <img src={product.imageUrl} alt={product.name} className="w-full h-full object-cover transition-transform group-hover:scale-110" referrerPolicy="no-referrer" />
                            ) : (
                              <Package size={24} className="text-slate-300" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-bold text-slate-800">{product.name}</p>
                              <span className="text-[10px] font-mono text-slate-400 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-100">{product.matricule}</span>
                            </div>
                            <p className="text-xs text-slate-400 font-medium line-clamp-1">{product.description}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{product.category || '-'}</span>
                      </td>
                      <td className="px-8 py-5 font-black text-slate-800">{formatPrice(product.price)}</td>
                      <td className="px-8 py-5">
                        <span className={`text-sm font-black px-3 py-1 rounded-lg ${product.stockQuantity <= (product.alertThreshold || 5) ? 'bg-rose-100 text-rose-600' : 'bg-emerald-100 text-emerald-600'}`}>
                          {product.stockQuantity}
                        </span>
                      </td>
                      <td className="px-8 py-5 text-right">
                        <div className="flex justify-end gap-2">
                          <button onClick={() => openModal(product)} className="p-2.5 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-xl transition-all shadow-sm border border-transparent hover:border-slate-100">
                            <Edit2 size={18} />
                          </button>
                          <button onClick={() => setDeleteData({ isOpen: true, productId: product.id })} className="p-2.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-xl transition-all shadow-sm border border-transparent hover:border-slate-100">
                            <Trash2 size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <DeleteConfirmationModal
        isOpen={deleteData.isOpen}
        onClose={() => setDeleteData({ isOpen: false, productId: null })}
        onConfirm={confirmDelete}
        correctPassword={shopSettings?.settingsPassword}
        title="Supprimer le produit"
        message="Voulez-vous vraiment supprimer ce produit de votre inventaire ?"
      />

      {/* Modal Content */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6">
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
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[85vh]"
              onClick={e => e.stopPropagation()}
            >
              <div className="px-6 py-4 border-b border-gray-100 flex justify-between items-center shrink-0">
                <h3 className="text-lg font-bold text-gray-900">
                  {editingProduct ? 'Modifier le produit' : 'Nouveau produit'}
                </h3>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-gray-50 rounded-xl transition-all">
                  <X size={20} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto custom-scrollbar">
                <form onSubmit={handleSubmit} className="p-6 space-y-4">
                  <div className="flex justify-center mb-6">
                  <div className="relative group">
                    <div className="w-32 h-32 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[2rem] flex items-center justify-center overflow-hidden transition-all group-hover:border-indigo-400">
                      {formData.imageUrl ? (
                        <img src={formData.imageUrl} alt="Preview" className="w-full h-full object-cover" />
                      ) : (
                        <Package size={40} className="text-slate-300" />
                      )}
                    </div>
                    <label className="absolute bottom-0 right-0 w-10 h-10 bg-indigo-600 rounded-full border-4 border-white shadow-sm flex items-center justify-center cursor-pointer hover:scale-110 transition-transform">
                      <Camera size={18} className="text-white" />
                      <input type="file" className="hidden" accept="image/*" capture="environment" onChange={handleCapture} />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="col-span-2">
                    <div className="flex justify-between items-center mb-1">
                      <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Nom du produit</label>
                      {formData.matricule && (
                        <span className="text-[10px] font-mono text-indigo-400 font-bold">{formData.matricule}</span>
                      )}
                    </div>
                    <input
                      required
                      type="text"
                      className="w-full h-12 px-4 rounded-xl border border-gray-100 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-100 outline-none transition-all"
                      value={formData.name}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase mb-1 tracking-wider">Prix d'achat (FCFA)</label>
                    <input
                      required
                      type="number"
                      className="w-full h-12 px-4 rounded-xl border border-gray-100 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-rose-100 outline-none transition-all font-bold text-rose-600"
                      value={formData.costPrice}
                      onChange={e => setFormData({ ...formData, costPrice: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase mb-1 tracking-wider">Prix de vente (FCFA)</label>
                    <input
                      required
                      type="number"
                      className="w-full h-12 px-4 rounded-xl border border-gray-100 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-emerald-100 outline-none transition-all font-bold text-emerald-600"
                      value={formData.price}
                      onChange={e => setFormData({ ...formData, price: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase mb-1 tracking-wider">Stock</label>
                    <input
                      required
                      type="number"
                      className="w-full h-12 px-4 rounded-xl border border-gray-100 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-100 outline-none transition-all"
                      value={formData.stockQuantity}
                      onChange={e => setFormData({ ...formData, stockQuantity: Number(e.target.value) })}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-400 uppercase mb-1 tracking-wider">Seuil d'alerte</label>
                    <input
                      required
                      type="number"
                      className="w-full h-12 px-4 rounded-xl border border-gray-100 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-100 outline-none transition-all"
                      value={formData.alertThreshold}
                      onChange={e => setFormData({ ...formData, alertThreshold: Number(e.target.value) })}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-gray-400 uppercase mb-1 tracking-wider">Catégorie</label>
                    <input
                      type="text"
                      className="w-full h-12 px-4 rounded-xl border border-gray-100 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-100 outline-none transition-all"
                      value={formData.category}
                      onChange={e => setFormData({ ...formData, category: e.target.value })}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-gray-400 uppercase mb-1 tracking-wider">URL Image</label>
                    <input
                      type="text"
                      className="w-full h-12 px-4 rounded-xl border border-gray-100 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-100 outline-none transition-all"
                      value={formData.imageUrl}
                      placeholder="https://images.unsplash.com/..."
                      onChange={e => setFormData({ ...formData, imageUrl: e.target.value })}
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-gray-400 uppercase mb-1 tracking-wider">Description</label>
                    <textarea
                      rows={3}
                      className="w-full px-4 py-3 rounded-xl border border-gray-100 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-100 outline-none transition-all resize-none"
                      value={formData.description}
                      onChange={e => setFormData({ ...formData, description: e.target.value })}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="w-full h-14 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-semibold flex items-center justify-center gap-2 mt-4 transition-all shadow-lg shadow-indigo-100"
                >
                  <Save size={20} />
                  Enregistrer le produit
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
