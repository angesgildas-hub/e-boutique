import { useState, useEffect, FormEvent } from 'react';
import { db, collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc, query, where, orderBy, OperationType, handleFirestoreError, logAction, User, serverTimestamp } from '../lib/firebase';
import { Order, Product, Customer, ShopSettings } from '../types';
import { Plus, Search, Eye, X, Save, ShoppingBag, Package, FileText, Trash2, MessageCircle, FileDown, BookOpen, Check } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import { format, startOfDay, endOfDay, isWithinInterval } from 'date-fns';
import { fr } from 'date-fns/locale';
import { getShopSettings, generateMatricule, formatPrice } from '../lib/utils';
import { generateThermalReceipt } from '../lib/pdf';
import { DeleteConfirmationModal } from './DeleteConfirmationModal';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export function Orders({ user }: { user: User }) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isClosureModalOpen, setIsClosureModalOpen] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [shopSettings, setShopSettings] = useState<ShopSettings | null>(null);
  const [deleteData, setDeleteData] = useState<{ isOpen: boolean; orderId: string | null }>({
    isOpen: false,
    orderId: null
  });
  
  const [newOrder, setNewOrder] = useState({
    customerId: '',
    items: [] as { productId: string, name: string, quantity: number, price: number }[],
    discount: 0,
    status: 'pending' as const
  });

  useEffect(() => {
    async function fetchSettings() {
      const settings = await getShopSettings(user.uid);
      setShopSettings(settings);
    }
    fetchSettings();
  }, [user.uid]);

  useEffect(() => {
    const unsubOrders = onSnapshot(query(collection(db, 'orders'), where('ownerId', '==', user.uid), orderBy('createdAt', 'desc')), (snap) => {
      setOrders(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Order)));
      setLoading(false);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'orders'));

    const unsubProducts = onSnapshot(query(collection(db, 'products'), where('ownerId', '==', user.uid)), (snap) => {
      setProducts(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Product)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'products'));

    const unsubCustomers = onSnapshot(query(collection(db, 'customers'), where('ownerId', '==', user.uid)), (snap) => {
      setCustomers(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as Customer)));
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'customers'));

    return () => {
      unsubOrders();
      unsubProducts();
      unsubCustomers();
    };
  }, [user.uid]);

  const addItemToOrder = (product: Product) => {
    const existingItem = newOrder.items.find(i => i.productId === product.id);
    if (existingItem) {
      if (existingItem.quantity + 1 > product.stockQuantity) {
        toast.error('Stock insuffisant');
        return;
      }
      setNewOrder({
        ...newOrder,
        items: newOrder.items.map(i => i.productId === product.id ? { ...i, quantity: i.quantity + 1 } : i)
      });
    } else {
      if (product.stockQuantity < 1) {
        toast.error('Stock épuisé');
        return;
      }
      setNewOrder({
        ...newOrder,
        items: [...newOrder.items, { productId: product.id, name: product.name, quantity: 1, price: product.price }]
      });
    }
  };

  const removeItemFromOrder = (productId: string) => {
    setNewOrder({
      ...newOrder,
      items: newOrder.items.filter(i => i.productId !== productId)
    });
  };

  const calculateSubtotal = () => {
    return newOrder.items.reduce((acc, curr) => acc + (curr.price * curr.quantity), 0);
  };

  const calculateTotal = () => {
    return Math.max(0, calculateSubtotal() - (newOrder.discount || 0));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (newOrder.items.length === 0) return toast.error('Ajoutez des produits');

    const customer = customers.find(c => c.id === newOrder.customerId);
    const isPassager = !newOrder.customerId || !customer;

    try {
      const shop = await getShopSettings(user.uid);
      const matricule = generateMatricule(shop.name, 'CMD', orders.length + 1);

      const orderData = {
        ownerId: user.uid,
        matricule,
        customerId: isPassager ? 'passager' : newOrder.customerId,
        customerName: isPassager ? 'Client Passager' : customer.name,
        items: newOrder.items,
        totalAmount: calculateTotal(),
        discount: newOrder.discount || 0,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      // 1. Create Order
      const docRef = await addDoc(collection(db, 'orders'), orderData);
      
      // 2. Update Product Stock (Not atomic here, but for simplicity)
      for (const item of newOrder.items) {
        const product = products.find(p => p.id === item.productId);
        if (product) {
          await updateDoc(doc(db, 'products', product.id), {
            stockQuantity: product.stockQuantity - item.quantity,
            updatedAt: serverTimestamp()
          });
        }
      }

      // 3. Update Customer Total Spent (Skip if Passager)
      if (!isPassager && customer) {
        await updateDoc(doc(db, 'customers', customer.id), {
          totalSpent: (customer.totalSpent || 0) + orderData.totalAmount,
          updatedAt: serverTimestamp()
        });
      }

      await logAction(user, 'Vente', 'Commande', docRef.id, `Vente de ${orderData.totalAmount} FCFA à ${orderData.customerName} (Matricule: ${matricule})`);
      toast.success('Commande créée avec succès');
      setIsModalOpen(false);
      setNewOrder({ customerId: '', items: [], status: 'pending', discount: 0 });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'orders');
    }
  };

  const sendWhatsAppMessage = async (order: Order) => {
    try {
      const shop = await getShopSettings(user.uid);
      const customer = customers.find(c => c.id === order.customerId);
      
      if (!customer?.phone) {
        toast.error("Le client n'a pas de numéro de téléphone configuré.");
        return;
      }

      const orderSummary = order.items.map(item => `- ${item.name} x${item.quantity}: ${formatPrice(item.price * item.quantity)}`).join('\n');
      const message = `*Reçu de Commande #${order.matricule || order.id.substring(0, 8)}*\n\n` +
                      `Bonjour ${customer.name},\n\n` +
                      `Merci pour votre achat chez *${shop.name}*.\n\n` +
                      `*Détails de la commande :*\n${orderSummary}\n\n` +
                      `*Total : ${formatPrice(order.totalAmount)}*\n` +
                      `*Date : ${format(new Date(), 'dd/MM/yyyy HH:mm')}*\n\n` +
                      `À bientôt !`;
      
      const whatsappUrl = `https://wa.me/${customer.phone.replace(/\D/g, '')}?text=${encodeURIComponent(message)}`;
      window.open(whatsappUrl, '_blank');
      toast.success('Lien WhatsApp ouvert');
    } catch (error) {
      console.error('WhatsApp redirect failed:', error);
      toast.error('Erreur lors de la préparation du message WhatsApp');
    }
  };

  const triggerReceipt = async (order: Order) => {
    try {
      const shop = await getShopSettings(user.uid);
      const customer = customers.find(c => c.id === order.customerId);
      const pdfBlob = await generateThermalReceipt(order, shop, customer);
      
      const url = URL.createObjectURL(pdfBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `recu_${order.matricule || order.id.substring(0, 8)}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      toast.success('Reçu PDF prêt');
    } catch (error) {
      console.error('PDF Generation failed:', error);
      toast.error('Erreur lors de la génération du PDF');
    }
  };

  const updateOrderStatus = async (order: Order, status: 'completed' | 'cancelled') => {
    try {
      await updateDoc(doc(db, 'orders', order.id), { 
        status,
        updatedAt: serverTimestamp()
      });
      await logAction(user, 'Maj Statut', 'Commande', order.id, `Statut changé en ${status}`);
      toast.success('Statut mis à jour');

      if (status === 'completed') {
        await triggerReceipt(order);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'orders');
    }
  };
    
  const confirmDelete = async () => {
    if (!deleteData.orderId) return;
    try {
      await deleteDoc(doc(db, 'orders', deleteData.orderId));
      await logAction(user, 'Suppression', 'Commande', deleteData.orderId, `Commande index ${deleteData.orderId} supprimée`);
      toast.success('Commande supprimée');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'orders');
    }
  };

  const getTodayOrders = () => {
    const today = new Date();
    const start = startOfDay(today);
    const end = endOfDay(today);

    return orders.filter(o => {
      if (!o.createdAt) return false;
      const date = o.createdAt.toDate ? o.createdAt.toDate() : new Date(o.createdAt);
      return isWithinInterval(date, { start, end }) && o.status === 'completed';
    });
  };

  const handleCloseCash = async () => {
    setIsClosing(true);
    try {
      const todayOrders = getTodayOrders();
      const totalSales = todayOrders.reduce((acc, curr) => acc + curr.totalAmount, 0);
      
      const closureData = {
        ownerId: user.uid,
        totalSales,
        orderCount: todayOrders.length,
        closedAt: serverTimestamp(),
        startDate: startOfDay(new Date()),
        endDate: endOfDay(new Date())
      };

      const docRef = await addDoc(collection(db, 'cashClosures'), closureData);
      await logAction(user, 'Clôture', 'Caisse', docRef.id, `Clôture de caisse effectuée : ${formatPrice(totalSales)} pour ${todayOrders.length} commandes.`);
      
      await generateClosurePDF(closureData, todayOrders);
      
      toast.success('Caisse clôturée avec succès');
      setIsClosureModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'cashClosures');
    } finally {
      setIsClosing(false);
    }
  };

  const generateClosurePDF = async (closure: any, dayOrders: Order[]) => {
    const doc = new jsPDF();
    const shop = await getShopSettings(user.uid);
    
    // Header
    doc.setFontSize(22);
    doc.setTextColor(79, 70, 229); // indigo-600
    doc.text(shop.name || 'Boutique', 105, 20, { align: 'center' });
    
    doc.setFontSize(16);
    doc.setTextColor(30, 41, 59); // slate-800
    doc.text('Journal de Clôture de Caisse', 105, 30, { align: 'center' });
    
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139); // slate-500
    doc.text(`Date : ${format(new Date(), 'dd/MM/yyyy HH:mm')}`, 105, 38, { align: 'center' });
    
    // Summary Box
    doc.setDrawColor(226, 232, 240); // slate-200
    doc.setFillColor(248, 250, 252); // slate-50
    doc.roundedRect(20, 45, 170, 40, 5, 5, 'FD');
    
    doc.setFontSize(14);
    doc.setTextColor(79, 70, 229);
    doc.text(`TOTAL DES VENTES : ${formatPrice(closure.totalSales)} CFA`, 105, 65, { align: 'center' });
    
    doc.setFontSize(10);
    doc.setTextColor(30, 41, 59);
    doc.text(`Nombre de commandes : ${closure.orderCount}`, 105, 75, { align: 'center' });

    // Table
    const tableData = dayOrders.map(o => [
      o.matricule || o.id.substring(0, 8),
      o.customerName,
      format(o.createdAt?.toDate ? o.createdAt.toDate() : new Date(), 'HH:mm'),
      `${formatPrice(o.totalAmount)} CFA`
    ]);

    autoTable(doc, {
      startY: 95,
      head: [['Référence', 'Client', 'Heure', 'Montant']],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [79, 70, 229], fontSize: 10, halign: 'center' },
      columnStyles: {
        0: { halign: 'center' },
        2: { halign: 'center' },
        3: { halign: 'right', fontStyle: 'bold' }
      }
    });

    // Signature
    const finalY = (doc as any).lastAutoTable.finalY + 30;
    doc.setFontSize(10);
    doc.text('Signature du Gérant', 150, finalY, { align: 'center' });
    doc.line(130, finalY + 10, 170, finalY + 10);

    doc.save(`cloture_caisse_${format(new Date(), 'yyyyMMdd_HHmm')}.pdf`);
  };

  const filteredOrders = orders.filter(o => 
    o.customerName.toLowerCase().includes(search.toLowerCase()) ||
    o.matricule?.toLowerCase().includes(search.toLowerCase()) ||
    o.id.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-800 tracking-tight">Commandes</h1>
          <p className="text-slate-500 font-medium mt-1">Suivi et gestion des ventes.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            onClick={() => setIsClosureModalOpen(true)}
            className="bg-white border border-slate-200 hover:border-amber-300 text-amber-600 px-6 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-95 shadow-sm"
          >
            <BookOpen size={20} />
            Clôturer la Caisse
          </button>
          <button
            onClick={() => setIsModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3.5 rounded-2xl font-bold flex items-center justify-center gap-2 transition-all active:scale-95 shadow-xl shadow-indigo-200"
          >
            <Plus size={20} />
            Nouvelle commande
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        <div className="relative">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
          <input
            type="text"
            placeholder="Rechercher par client ou ID..."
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
                  <th className="px-8 py-4">Date</th>
                  <th className="px-8 py-4">Articles</th>
                  <th className="px-8 py-4">Total</th>
                  <th className="px-8 py-4">Statut</th>
                  <th className="px-8 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {filteredOrders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-8 py-10 text-center text-slate-400 font-medium">Aucune commande trouvée</td>
                  </tr>
                ) : (
                  filteredOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50 transition-colors group">
                      <td className="px-8 py-5">
                         <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center font-bold text-sm shadow-sm">
                              {order.customerName.charAt(0)}
                            </div>
                            <div>
                              <span className="font-bold text-slate-800 block leading-tight">{order.customerName}</span>
                              <span className="text-[10px] font-mono text-slate-400">#{order.matricule || order.id.substring(0, 8)}</span>
                            </div>
                          </div>
                      </td>
                      <td className="px-8 py-5 text-sm text-slate-500 font-medium">
                        {order.createdAt?.toDate ? format(order.createdAt.toDate(), 'dd MMM yyyy', { locale: fr }) : '-'}
                      </td>
                      <td className="px-8 py-5">
                        <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">{order.items.length} article(s)</span>
                      </td>
                      <td className="px-8 py-5">
                        <div className="font-black text-slate-800">{formatPrice(order.totalAmount)}</div>
                        {(order.discount ?? 0) > 0 && (
                          <div className="text-[10px] text-rose-500 font-medium whitespace-nowrap">Remise: -{formatPrice(order.discount!)}</div>
                        )}
                      </td>
                      <td className="px-8 py-5">
                          <select
                            disabled={order.status === 'completed' || order.status === 'cancelled'}
                            value={order.status}
                            onChange={(e) => updateOrderStatus(order, e.target.value as any)}
                            className={`text-[10px] font-black uppercase tracking-wider px-4 py-1.5 rounded-full border-none outline-none cursor-pointer shadow-sm transition-all disabled:opacity-60 disabled:cursor-not-allowed ${
                              order.status === 'completed' ? 'bg-emerald-100 text-emerald-700' :
                              order.status === 'pending' ? 'bg-amber-100 text-amber-700' :
                              'bg-rose-100 text-rose-700'
                            }`}
                          >
                          <option value="pending">En attente</option>
                          <option value="completed">Livré</option>
                          <option value="cancelled">Annulé</option>
                        </select>
                      </td>
                      <td className="px-8 py-5 text-right">
                        <div className="flex justify-end gap-2">
                          {order.status === 'completed' && (
                            <>
                              <button 
                                onClick={(e) => { e.stopPropagation(); sendWhatsAppMessage(order); }} 
                                className="p-2.5 text-slate-400 hover:text-emerald-600 hover:bg-white rounded-xl transition-all shadow-sm border border-transparent hover:border-slate-100" 
                                title="Envoyer par WhatsApp"
                              >
                                <MessageCircle size={18} />
                              </button>
                              <button 
                                onClick={(e) => { e.stopPropagation(); triggerReceipt(order); }} 
                                className="p-2.5 text-slate-400 hover:text-blue-600 hover:bg-white rounded-xl transition-all shadow-sm border border-transparent hover:border-slate-100" 
                                title="Télécharger PDF"
                              >
                                <FileDown size={18} />
                              </button>
                            </>
                          )}
                          <button 
                            className="p-2.5 text-slate-400 hover:text-indigo-600 hover:bg-white rounded-xl transition-all shadow-sm border border-transparent hover:border-slate-100" 
                            title="Détails"
                          >
                            <Eye size={18} />
                          </button>
                          <button 
                            disabled={order.status === 'completed'}
                            onClick={(e) => { e.stopPropagation(); setDeleteData({ isOpen: true, orderId: order.id }); }} 
                            className="p-2.5 text-slate-400 hover:text-rose-600 hover:bg-white rounded-xl transition-all shadow-sm border border-transparent hover:border-slate-100 disabled:opacity-30 disabled:cursor-not-allowed" 
                            title="Supprimer"
                          >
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
        onClose={() => setDeleteData({ isOpen: false, orderId: null })}
        onConfirm={confirmDelete}
        correctPassword={shopSettings?.settingsPassword}
        title="Supprimer la commande"
        message="Voulez-vous vraiment supprimer cette commande définitivement ?"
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
              className="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh] sm:max-h-[85vh]"
              onClick={e => e.stopPropagation()}
            >
              <div className="p-6 border-b border-gray-100 flex justify-between items-center shrink-0">
                <h3 className="text-xl font-bold text-gray-900">Nouvelle commande</h3>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-gray-50 rounded-xl transition-all">
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-2 gap-8 custom-scrollbar">
                {/* Product Selection */}
                <div className="space-y-4">
                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Sélectionnez le client (Optionnel)</label>
                  <select 
                    className="w-full h-12 px-4 rounded-xl border border-gray-100 bg-gray-50 focus:bg-white focus:ring-2 focus:ring-indigo-100 outline-none mb-6"
                    value={newOrder.customerId}
                    onChange={e => setNewOrder({...newOrder, customerId: e.target.value})}
                  >
                    <option value="">-- Client Passager --</option>
                    {customers.map(c => (
                      <option key={c.id} value={c.id}>{c.name} {c.phone ? `(${c.phone})` : ''}</option>
                    ))}
                  </select>

                  <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider">Catalogue Produits</label>
                  <div className="grid grid-cols-1 gap-3 max-h-[400px] overflow-y-auto pr-2">
                    {products.map(p => (
                      <button
                        key={p.id}
                        onClick={() => addItemToOrder(p)}
                        className="flex items-center gap-3 p-3 rounded-2xl bg-gray-50 hover:bg-indigo-50 border border-transparent hover:border-indigo-100 transition-all text-left group"
                      >
                         <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center overflow-hidden border border-gray-100">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                          ) : (
                            <Package size={20} className="text-gray-300" />
                          )}
                        </div>
                        <div className="flex-1">
                          <p className="text-sm font-bold text-gray-900">{p.name}</p>
                          <p className="text-xs text-indigo-600 font-medium">{formatPrice(p.price)}</p>
                        </div>
                        <div className="text-right">
                          <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded-md ${p.stockQuantity > 0 ? 'bg-emerald-100 text-emerald-600' : 'bg-red-100 text-red-600'}`}>
                            Stock: {p.stockQuantity}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Cart View */}
                <div className="bg-indigo-50/50 rounded-3xl p-6 flex flex-col h-full border border-indigo-100/50">
                  <h4 className="font-bold text-indigo-900 mb-6 flex items-center gap-2">
                    <ShoppingBag size={20} />
                    Panier
                  </h4>
                  <div className="flex-1 space-y-3 overflow-y-auto min-h-[200px]">
                    {newOrder.items.length === 0 ? (
                      <p className="text-gray-400 text-sm text-center py-10">Votre panier est vide</p>
                    ) : (
                      newOrder.items.map(item => (
                        <div key={item.productId} className="flex items-center justify-between bg-white p-3 rounded-2xl shadow-sm">
                          <div className="flex-1">
                            <p className="text-sm font-bold text-gray-900">{item.name}</p>
                            <p className="text-xs text-gray-500">{formatPrice(item.price)} x {item.quantity}</p>
                          </div>
                          <div className="flex items-center gap-4">
                            <span className="font-bold text-indigo-600">{formatPrice(item.price * item.quantity)}</span>
                            <button onClick={() => removeItemFromOrder(item.productId)} className="text-red-400 hover:text-red-600 px-1">
                              <X size={16} />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                  <div className="mt-6 pt-6 border-t border-indigo-100 space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between items-center text-slate-500 text-sm">
                        <span>Sous-total</span>
                        <span>{formatPrice(calculateSubtotal())}</span>
                      </div>
                      <div className="flex justify-between items-center text-slate-500 text-sm">
                        <span>Remise (FCFA)</span>
                        <input 
                          type="number"
                          value={newOrder.discount || ''}
                          onChange={(e) => setNewOrder({...newOrder, discount: Number(e.target.value) || 0})}
                          className="w-24 h-8 px-2 text-right bg-white border border-indigo-100 rounded-lg focus:ring-2 focus:ring-indigo-100 outline-none font-medium"
                          placeholder="0"
                        />
                      </div>
                    </div>
                    <div className="flex justify-between items-center text-indigo-900 border-t border-indigo-50 pt-2">
                      <span className="font-medium text-gray-500">Total net</span>
                      <span className="text-2xl font-black">{formatPrice(calculateTotal())}</span>
                    </div>
                    <button
                      onClick={handleSubmit}
                      disabled={newOrder.items.length === 0}
                      className="w-full h-14 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-indigo-200 transition-all active:scale-[0.98] disabled:opacity-50 disabled:grayscale"
                    >
                      <Save size={20} />
                      Confirmer la commande
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isClosureModalOpen && (
          <div className="fixed inset-0 z-[110] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsClosureModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
              onClick={e => e.stopPropagation()}
            >
              <div className="overflow-y-auto p-8 custom-scrollbar">
                <div className="flex flex-col items-center text-center space-y-4">
                  <div className="w-16 h-16 bg-amber-50 text-amber-600 rounded-2xl flex items-center justify-center shadow-inner shrink-0">
                    <BookOpen size={32} />
                  </div>
                  <div>
                    <h3 className="text-2xl font-bold text-slate-800">Clôture de Caisse</h3>
                    <p className="text-slate-500 text-sm">Résumé des ventes de la journée</p>
                  </div>

                  <div className="w-full bg-slate-50 rounded-2xl p-6 space-y-4 border border-slate-100">
                    <div className="flex justify-between items-center px-2">
                      <span className="text-slate-500 text-sm font-medium">Commandes aujourd'hui</span>
                      <span className="text-slate-800 font-bold">{getTodayOrders().length}</span>
                    </div>
                    <div className="flex justify-between items-center px-2 pt-4 border-t border-slate-200">
                      <span className="text-slate-600 font-bold">TOTAL VENTES</span>
                      <span className="text-2xl font-black text-indigo-600">
                        {formatPrice(getTodayOrders().reduce((acc, curr) => acc + curr.totalAmount, 0))}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 italic">
                    En confirmant, vous générez un rapport PDF de clôture et enregistrez le journal pour aujourd'hui.
                  </p>

                  <div className="flex flex-col w-full gap-3 pt-4 shrink-0">
                    <button
                      onClick={handleCloseCash}
                      disabled={isClosing || getTodayOrders().length === 0}
                      className="w-full h-14 bg-amber-500 hover:bg-amber-600 text-white rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-amber-200 transition-all active:scale-[0.98] disabled:opacity-50 disabled:grayscale"
                    >
                      {isClosing ? <Plus size={20} className="animate-spin" /> : <Check size={20} />}
                      Confirmer et Clôturer
                    </button>
                    <button
                      onClick={() => setIsClosureModalOpen(false)}
                      className="w-full h-14 bg-white text-slate-500 hover:bg-slate-50 rounded-2xl font-bold flex items-center justify-center transition-all"
                    >
                      Annuler
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
