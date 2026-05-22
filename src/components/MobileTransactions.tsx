import React, { useState, useEffect } from 'react';
import { db, collection, addDoc, updateDoc, deleteDoc, doc, onSnapshot, query, where, orderBy, OperationType, handleFirestoreError, logAction, auth } from '../lib/firebase';
import { MobileTransaction } from '../types';
import { 
  Smartphone, Trash2, CheckCircle2, AlertCircle, Clock, Search, 
  Filter, Plus, RefreshCw, Layers, MapPin, ArrowUpRight, ArrowDownRight,
  User as UserIcon, Phone, FileText, ChevronRight, Coins, Settings, ArrowLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';

interface CEDEAO_Country {
  code: string;
  name: string;
  flag: string;
  currency: string;
  operators: {
    id: string;
    name: string;
    color: string;
    colorHex: string;
    logoIconLetter: string;
    placeholderMerchant: string;
  }[];
}

const CEDEAO_COUNTRIES: CEDEAO_Country[] = [
  {
    code: 'CI',
    name: 'Côte d’Ivoire',
    flag: '🇨🇮',
    currency: 'FCFA',
    operators: [
      { id: 'orange_ci', name: 'Orange Money', color: 'bg-orange-500 text-white', colorHex: '#F97316', logoIconLetter: 'O', placeholderMerchant: '0700000000' },
      { id: 'mtn_ci', name: 'MTN MoMo', color: 'bg-amber-400 text-slate-900', colorHex: '#F59E0B', logoIconLetter: 'M', placeholderMerchant: '0500000000' },
      { id: 'moov_ci', name: 'Moov Money', color: 'bg-blue-600 text-white', colorHex: '#2563EB', logoIconLetter: 'V', placeholderMerchant: '0100000000' },
      { id: 'wave_ci', name: 'Wave', color: 'bg-sky-400 text-slate-900', colorHex: '#38BDF8', logoIconLetter: 'W', placeholderMerchant: '0700000000' }
    ]
  },
  {
    code: 'SN',
    name: 'Sénégal',
    flag: '🇸🇳',
    currency: 'FCFA',
    operators: [
      { id: 'wave_sn', name: 'Wave', color: 'bg-sky-400 text-slate-900', colorHex: '#38BDF8', logoIconLetter: 'W', placeholderMerchant: '770000000' },
      { id: 'orange_sn', name: 'Orange Money', color: 'bg-orange-500 text-white', colorHex: '#F97316', logoIconLetter: 'O', placeholderMerchant: '770000000' },
      { id: 'free_sn', name: 'Free Money', color: 'bg-red-650 text-white', colorHex: '#DC2626', logoIconLetter: 'F', placeholderMerchant: '760000000' },
      { id: 'emoney_sn', name: 'E-Money', color: 'bg-emerald-600 text-white', colorHex: '#059669', logoIconLetter: 'E', placeholderMerchant: '700000000' }
    ]
  },
  {
    code: 'TG',
    name: 'Togo',
    flag: '🇹🇬',
    currency: 'FCFA',
    operators: [
      { id: 'tmoney_tg', name: 'T-Money', color: 'bg-amber-400 text-slate-900', colorHex: '#F59E0B', logoIconLetter: 'T', placeholderMerchant: '90000000' },
      { id: 'moov_tg', name: 'Moov Flooz', color: 'bg-blue-600 text-white', colorHex: '#2563EB', logoIconLetter: 'F', placeholderMerchant: '95000000' }
    ]
  },
  {
    code: 'BJ',
    name: 'Bénin',
    flag: '🇧🇯',
    currency: 'FCFA',
    operators: [
      { id: 'mtn_bj', name: 'MTN MoMo', color: 'bg-amber-400 text-slate-900', colorHex: '#F59E0B', logoIconLetter: 'M', placeholderMerchant: '97000000' },
      { id: 'moov_bj', name: 'Moov Flooz', color: 'bg-blue-600 text-white', colorHex: '#2563EB', logoIconLetter: 'F', placeholderMerchant: '95000000' },
      { id: 'cel_bj', name: 'Celtiis Cash', color: 'bg-purple-600 text-white', colorHex: '#9333EA', logoIconLetter: 'C', placeholderMerchant: '40000000' }
    ]
  },
  {
    code: 'BF',
    name: 'Burkina Faso',
    flag: '🇧🇫',
    currency: 'FCFA',
    operators: [
      { id: 'orange_bf', name: 'Orange Money', color: 'bg-orange-500 text-white', colorHex: '#F97316', logoIconLetter: 'O', placeholderMerchant: '76000000' },
      { id: 'moov_bf', name: 'Moov Money', color: 'bg-blue-500 text-white', colorHex: '#3B82F6', logoIconLetter: 'M', placeholderMerchant: '70000000' }
    ]
  },
  {
    code: 'ML',
    name: 'Mali',
    flag: '🇲🇱',
    currency: 'FCFA',
    operators: [
      { id: 'orange_ml', name: 'Orange Money', color: 'bg-orange-500 text-white', colorHex: '#F97316', logoIconLetter: 'O', placeholderMerchant: '70000000' },
      { id: 'moov_ml', name: 'Moov Money', color: 'bg-blue-600 text-white', colorHex: '#2563EB', logoIconLetter: 'M', placeholderMerchant: '60000000' }
    ]
  },
  {
    code: 'NE',
    name: 'Niger',
    flag: '🇳🇪',
    currency: 'FCFA',
    operators: [
      { id: 'airtel_ne', name: 'Airtel Money', color: 'bg-red-500 text-white', colorHex: '#EF4444', logoIconLetter: 'A', placeholderMerchant: '90000000' },
      { id: 'moov_ne', name: 'Moov Money', color: 'bg-blue-600 text-white', colorHex: '#2563EB', logoIconLetter: 'M', placeholderMerchant: '95000000' },
      { id: 'orange_ne', name: 'Orange Money', color: 'bg-orange-500 text-white', colorHex: '#F97316', logoIconLetter: 'O', placeholderMerchant: '90000000' }
    ]
  },
  {
    code: 'GN',
    name: 'Guinée',
    flag: '🇬🇳',
    currency: 'GNF',
    operators: [
      { id: 'orange_gn', name: 'Orange Money', color: 'bg-orange-500 text-white', colorHex: '#F97316', logoIconLetter: 'O', placeholderMerchant: '610000000' },
      { id: 'mtn_gn', name: 'MTN MoMo', color: 'bg-amber-400 text-slate-900', colorHex: '#F59E0B', logoIconLetter: 'M', placeholderMerchant: '620000000' }
    ]
  },
  {
    code: 'GW',
    name: 'Guinée-Bissau',
    flag: '🇬🇼',
    currency: 'FCFA',
    operators: [
      { id: 'mtn_gw', name: 'MTN MoMo', color: 'bg-amber-400 text-slate-900', colorHex: '#F59E0B', logoIconLetter: 'M', placeholderMerchant: '950000000' },
      { id: 'orange_gw', name: 'Orange Money', color: 'bg-orange-500 text-white', colorHex: '#F97316', logoIconLetter: 'O', placeholderMerchant: '960000000' }
    ]
  },
  {
    code: 'GH',
    name: 'Ghana',
    flag: '🇬🇭',
    currency: 'GHS',
    operators: [
      { id: 'mtn_gh', name: 'MTN MoMo', color: 'bg-amber-400 text-slate-900', colorHex: '#F59E0B', logoIconLetter: 'M', placeholderMerchant: '0240000000' },
      { id: 'telecel_gh', name: 'Telecel Cash', color: 'bg-red-600 text-white', colorHex: '#DC2626', logoIconLetter: 'T', placeholderMerchant: '0200000000' },
      { id: 'airtel_gh', name: 'AirtelTigo Money', color: 'bg-blue-500 text-white', colorHex: '#3B82F6', logoIconLetter: 'A', placeholderMerchant: '0260000000' }
    ]
  },
  {
    code: 'NG',
    name: 'Nigéria',
    flag: '🇳🇬',
    currency: 'NGN',
    operators: [
      { id: 'opay_ng', name: 'OPay', color: 'bg-emerald-500 text-white', colorHex: '#10B981', logoIconLetter: 'P', placeholderMerchant: '08000000000' },
      { id: 'palmpay_ng', name: 'PalmPay', color: 'bg-purple-600 text-white', colorHex: '#9333EA', logoIconLetter: 'P', placeholderMerchant: '08000000000' },
      { id: 'mtn_ng', name: 'MTN MoMo PSB', color: 'bg-amber-400 text-slate-900', colorHex: '#F59E0B', logoIconLetter: 'M', placeholderMerchant: '08000000000' }
    ]
  },
  {
    code: 'SL',
    name: 'Sierra Leone',
    flag: '🇸🇱',
    currency: 'SLL',
    operators: [
      { id: 'orange_sl', name: 'Orange Money', color: 'bg-orange-500 text-white', colorHex: '#F97316', logoIconLetter: 'O', placeholderMerchant: '076000000' },
      { id: 'afrimoney_sl', name: 'Afrimoney', color: 'bg-red-650 text-white', colorHex: '#DC2626', logoIconLetter: 'A', placeholderMerchant: '077000000' }
    ]
  },
  {
    code: 'LR',
    name: 'Libéria',
    flag: '🇱🇷',
    currency: 'LRD',
    operators: [
      { id: 'mtn_lr', name: 'MTN Mobile Money', color: 'bg-amber-400 text-slate-900', colorHex: '#F59E0B', logoIconLetter: 'M', placeholderMerchant: '08800000' },
      { id: 'orange_lr', name: 'Orange Money', color: 'bg-orange-500 text-white', colorHex: '#F97316', logoIconLetter: 'O', placeholderMerchant: '07700000' }
    ]
  },
  {
    code: 'GM',
    name: 'Gambie',
    flag: '🇬🇲',
    currency: 'GMD',
    operators: [
      { id: 'qmoney_gm', name: 'Qmoney', color: 'bg-green-600 text-white', colorHex: '#16A34A', logoIconLetter: 'Q', placeholderMerchant: '3000000' },
      { id: 'afrimoney_gm', name: 'Afrimoney', color: 'bg-red-650 text-white', colorHex: '#DC2626', logoIconLetter: 'A', placeholderMerchant: '7000000' }
    ]
  },
  {
    code: 'CV',
    name: 'Cap-Vert',
    flag: '🇨🇻',
    currency: 'CVE',
    operators: [
      { id: 'fastpay_cv', name: 'FastPay', color: 'bg-blue-700 text-white', colorHex: '#1D4ED8', logoIconLetter: 'P', placeholderMerchant: '9000000' },
      { id: 'unitel_cv', name: 'Unitel T+', color: 'bg-orange-600 text-white', colorHex: '#EA580C', logoIconLetter: 'U', placeholderMerchant: '9000000' }
    ]
  }
];

export function MobileTransactions({ user }: { user: any }) {
  // Navigation & View States
  const [activeTab, setActiveTab] = useState<'list' | 'add'>('list');
  const [selectedCountry, setSelectedCountry] = useState<CEDEAO_Country | null>(null);
  const [selectedOperator, setSelectedOperator] = useState<any | null>(null);

  // Default Merchant Numbers storage (operatorId -> merchant Number)
  const [merchantNumbers, setMerchantNumbers] = useState<Record<string, string>>(() => {
    try {
      const saved = localStorage.getItem(`merchant_nums_${user?.uid}`);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  // Local state for default global or transient merchant configuration
  const [editingMerchant, setEditingMerchant] = useState(false);
  const [tempMerchant, setTempMerchant] = useState('');

  // Form Fields State
  const [txType, setTxType] = useState<'deposit' | 'withdrawal'>('deposit');
  const [txAmount, setTxAmount] = useState('');
  const [txCustomerPhone, setTxCustomerPhone] = useState('');
  const [txCustomerName, setTxCustomerName] = useState('');
  const [txReference, setTxReference] = useState('');
  const [txStatus, setTxStatus] = useState<'completed' | 'pending' | 'failed'>('completed');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Firestore Data States
  const [transactions, setTransactions] = useState<MobileTransaction[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterCountry, setFilterCountry] = useState<string>('all');

  // Real-time listener for current user's mobile transactions
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'mobileTransactions'),
      where('ownerId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docsData = snapshot.docs.map(doc => ({
        ...doc.data(),
        id: doc.id
      })) as MobileTransaction[];
      setTransactions(docsData);
      setLoading(false);
    }, (err) => {
      handleFirestoreError(err, OperationType.LIST, 'mobileTransactions');
    });

    return () => unsubscribe();
  }, [user]);

  // Save merchant numbers to localstorage on update
  const saveMerchantNumber = (operatorId: string, number: string) => {
    const updated = { ...merchantNumbers, [operatorId]: number };
    setMerchantNumbers(updated);
    try {
      localStorage.setItem(`merchant_nums_${user?.uid}`, JSON.stringify(updated));
      toast.success('Numéro marchand enregistré par défaut !');
      setEditingMerchant(false);
    } catch (e) {
      console.error('Failed to save to localStorage', e);
    }
  };

  // Get merchant number for selected operator
  const getMerchantNumberForOperator = (operatorId: string, defaultPlaceholder: string) => {
    return merchantNumbers[operatorId] || defaultPlaceholder || '';
  };

  // Handle transaction creation
  const handleCreateTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!selectedCountry || !selectedOperator) {
      toast.error('Veuillez sélectionner un pays et un opérateur.');
      return;
    }

    const amountNum = parseFloat(txAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      toast.error('Veuillez indiquer un montant supérieur à 0.');
      return;
    }

    if (!txCustomerPhone.trim()) {
      toast.error('Veuillez saisir le numéro de téléphone du client.');
      return;
    }

    const activeMerchant = getMerchantNumberForOperator(selectedOperator.id, selectedOperator.placeholderMerchant);
    if (!activeMerchant) {
      toast.error('Veuillez spécifier votre numéro marchand.');
      return;
    }

    setIsSubmitting(true);
    try {
      const now = new Date();
      const payload = {
        ownerId: user.uid,
        country: selectedCountry.name,
        operator: selectedOperator.name,
        type: txType,
        amount: amountNum,
        customerPhone: txCustomerPhone.trim(),
        customerName: txCustomerName.trim() || undefined,
        merchantNumber: activeMerchant,
        reference: txReference.trim() || undefined,
        status: txStatus,
        createdAt: now,
        updatedAt: now
      };

      const docRef = await addDoc(collection(db, 'mobileTransactions'), payload);
      await logAction(
        user, 
        'Création', 
        'MobileTransaction', 
        docRef.id, 
        `Ajout transaction ${txType} de ${amountNum} ${selectedCountry.currency} via ${selectedOperator.name}`
      );

      toast.success('Transaction enregistrée avec succès !');
      
      // Reset form states
      setTxAmount('');
      setTxCustomerPhone('');
      setTxCustomerName('');
      setTxReference('');
      setTxStatus('completed');
      
      // Return to listing
      setActiveTab('list');
      setSelectedOperator(null);
    } catch (err) {
      toast.error("Erreur lors de l'enregistrement de la transaction");
      console.error(err);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Update status
  const handleUpdateStatus = async (txId: string, nextStatus: 'completed' | 'pending' | 'failed') => {
    try {
      const ref = doc(db, 'mobileTransactions', txId);
      await updateDoc(ref, { 
        status: nextStatus,
        updatedAt: new Date()
      });
      await logAction(user, 'Modification', 'MobileTransaction', txId, `Changement statut vers ${nextStatus}`);
      toast.success('Statut mis à jour !');
    } catch (err) {
      toast.error("Échec de la mise à jour");
    }
  };

  // Delete transaction
  const handleDeleteTransaction = async (txId: string) => {
    if (!window.confirm('Voulez-vous vraiment supprimer cet enregistrement de transaction ?')) return;
    try {
      await deleteDoc(doc(db, 'mobileTransactions', txId));
      await logAction(user, 'Suppression', 'MobileTransaction', txId, `Suppression de transaction`);
      toast.success('Transaction supprimée');
    } catch (err) {
      toast.error("Erreur de suppression");
    }
  };

  // Helper date formatter
  const formatDateString = (firebaseTimestamp: any) => {
    if (!firebaseTimestamp) return 'N/A';
    try {
      const d = typeof firebaseTimestamp.toDate === 'function' ? firebaseTimestamp.toDate() : new Date(firebaseTimestamp);
      return format(d, 'dd MMM yyyy à HH:mm', { locale: fr });
    } catch {
      return 'N/A';
    }
  };

  // Currency utility based on country name or fallback
  const getCurrencyForCountry = (countryName: string) => {
    const c = CEDEAO_COUNTRIES.find(item => item.name === countryName);
    return c?.currency || 'FCFA';
  };

  // Filtered transactions list
  const filteredTransactions = transactions.filter(tx => {
    const searchLow = searchQuery.toLowerCase();
    const matchSearch = 
      tx.customerPhone.toLowerCase().includes(searchLow) ||
      (tx.customerName || '').toLowerCase().includes(searchLow) ||
      (tx.reference || '').toLowerCase().includes(searchLow) ||
      tx.operator.toLowerCase().includes(searchLow);
      
    const matchType = filterType === 'all' || tx.type === filterType;
    const matchStatus = filterStatus === 'all' || tx.status === filterStatus;
    const matchCountry = filterCountry === 'all' || tx.country === filterCountry;

    return matchSearch && matchType && matchStatus && matchCountry;
  });

  // Calculate Transaction Stats
  const stats = {
    totalDeposits: transactions.filter(t => t.type === 'deposit' && t.status === 'completed').reduce((sum, current) => sum + current.amount, 0),
    totalWithdrawals: transactions.filter(t => t.type === 'withdrawal' && t.status === 'completed').reduce((sum, current) => sum + current.amount, 0),
    countCompleted: transactions.filter(t => t.status === 'completed').length,
    countPending: transactions.filter(t => t.status === 'pending').length,
    countFailed: transactions.filter(t => t.status === 'failed').length,
  };

  // Standard pricing formatter
  const localFormatPrice = (amount: number, countryName?: string) => {
    const currency = countryName ? getCurrencyForCountry(countryName) : 'FCFA';
    return new Intl.NumberFormat('fr-FR').format(amount) + ' ' + currency;
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-12">
      
      {/* Visual Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-white p-8 rounded-[2.5rem] border border-slate-100 shadow-sm">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-indigo-50 text-indigo-750 rounded-2xl flex items-center justify-center">
              <Smartphone size={24} />
            </div>
            <div>
              <h1 className="text-3xl font-black text-slate-930 tracking-tight">Transactions Mobiles</h1>
              <p className="text-slate-500 font-medium">Envois (dépôts) et retraits Mobile Money en Afrique</p>
            </div>
          </div>
        </div>

        <div className="flex gap-4">
          <button
            onClick={() => {
              setActiveTab('list');
              setSelectedCountry(null);
              setSelectedOperator(null);
            }}
            className={`px-6 py-3 rounded-2xl font-bold text-sm transition-all duration-200 flex items-center gap-2 ${
              activeTab === 'list' 
                ? 'bg-indigo-650 text-white shadow-lg shadow-indigo-600/10' 
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Layers size={18} />
            Historique & Statistiques
          </button>
          <button
            onClick={() => {
              setActiveTab('add');
              setSelectedCountry(CEDEAO_COUNTRIES[0]); // default
              setSelectedOperator(null);
            }}
            className={`px-6 py-3 rounded-2xl font-bold text-sm transition-all duration-200 flex items-center gap-2 ${
              activeTab === 'add' 
                ? 'bg-indigo-650 text-white shadow-lg shadow-indigo-600/10' 
                : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Plus size={18} />
            Nouvelle Opération
          </button>
        </div>
      </div>

      {/* Main Container tabs */}
      {activeTab === 'list' ? (
        <div className="space-y-8">
          {/* Quick Metrics Widget */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            <div className="bg-emerald-550 p-8 rounded-[2rem] text-white shadow-xl relative overflow-hidden group">
              <div className="absolute -right-4 -bottom-4 opacity-15 group-hover:scale-110 transition-transform duration-500">
                <ArrowUpRight size={140} />
              </div>
              <div className="relative z-10">
                <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-6">
                  <Coins size={24} className="text-white" />
                </div>
                <p className="text-xs uppercase font-extrabold tracking-widest opacity-80">Cumul des Envois (Dépôts)</p>
                <h3 className="text-3xl font-black mt-2 tracking-tight">{localFormatPrice(stats.totalDeposits, 'Côte d’Ivoire')}</h3>
                <p className="text-xs font-semibold opacity-70 mt-1">Transactions terminées</p>
              </div>
            </div>

            <div className="bg-amber-500 p-8 rounded-[2rem] text-white shadow-xl relative overflow-hidden group">
              <div className="absolute -right-4 -bottom-4 opacity-15 group-hover:scale-110 transition-transform duration-500">
                <ArrowDownRight size={140} />
              </div>
              <div className="relative z-10">
                <div className="w-12 h-12 bg-white/20 rounded-2xl flex items-center justify-center mb-6">
                  <Smartphone size={24} className="text-white" />
                </div>
                <p className="text-xs uppercase font-extrabold tracking-widest opacity-80">Cumul des Retraits</p>
                <h3 className="text-3xl font-black mt-2 tracking-tight">{localFormatPrice(stats.totalWithdrawals, 'Côte d’Ivoire')}</h3>
                <p className="text-xs font-semibold opacity-70 mt-1">Transactions terminées</p>
              </div>
            </div>

            <div className="bg-slate-900 p-8 rounded-[2rem] text-white shadow-xl relative overflow-hidden flex flex-col justify-between">
              <div>
                <p className="text-xs uppercase font-extrabold tracking-widest text-[#94a3b8]">Volume & États</p>
                <div className="grid grid-cols-3 gap-4 mt-6">
                  <div className="bg-white/5 p-4 rounded-xl text-center">
                    <p className="text-xs font-bold text-emerald-400">Succès</p>
                    <p className="text-xl font-black mt-1 text-white">{stats.countCompleted}</p>
                  </div>
                  <div className="bg-white/5 p-4 rounded-xl text-center">
                    <p className="text-xs font-bold text-amber-450">En cours</p>
                    <p className="text-xl font-black mt-1 text-white">{stats.countPending}</p>
                  </div>
                  <div className="bg-white/5 p-4 rounded-xl text-center">
                    <p className="text-xs font-bold text-rose-400">Échecs</p>
                    <p className="text-xl font-black mt-1 text-white">{stats.countFailed}</p>
                  </div>
                </div>
              </div>
            </div>

          </div>

          {/* Filtering Block */}
          <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm space-y-4">
            <div className="flex flex-col lg:flex-row gap-4">
              <div className="relative flex-1">
                <Search size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Rechercher par téléphone client, nom, référence, opérateur..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-600 outline-none transition-all font-semibold text-sm text-slate-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 min-w-[300px] xl:min-w-[450px]">
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 rounded-2xl px-4 py-2">
                  <Filter size={16} className="text-indigo-650" />
                  <select
                    value={filterType}
                    onChange={(e) => setFilterType(e.target.value)}
                    className="bg-transparent border-none outline-none text-xs font-bold text-slate-700 w-full"
                  >
                    <option value="all">Tous les Types</option>
                    <option value="deposit">Dépôt (Envoi)</option>
                    <option value="withdrawal">Retrait</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 rounded-2xl px-4 py-2">
                  <Layers size={16} className="text-indigo-650" />
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="bg-transparent border-none outline-none text-xs font-bold text-slate-700 w-full"
                  >
                    <option value="all">Tous les États</option>
                    <option value="completed">Succès</option>
                    <option value="pending">En attente</option>
                    <option value="failed">Échoué</option>
                  </select>
                </div>

                <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 rounded-2xl px-4 py-2">
                  <MapPin size={16} className="text-indigo-650" />
                  <select
                    value={filterCountry}
                    onChange={(e) => setFilterCountry(e.target.value)}
                    className="bg-transparent border-none outline-none text-xs font-bold text-slate-700 w-full"
                  >
                    <option value="all">Tous les pays</option>
                    {CEDEAO_COUNTRIES.map(c => (
                      <option key={c.code} value={c.name}>{c.flag} {c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Transactions List */}
          <div className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm overflow-hidden">
            <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
              <h3 className="font-extrabold text-lg text-slate-800 flex items-center gap-2">
                <Layers size={18} className="text-indigo-650" />
                Liste des opérations mobiles ({filteredTransactions.length})
              </h3>
            </div>

            {loading ? (
              <div className="p-20 text-center">
                <RefreshCw size={36} className="text-indigo-600 animate-spin mx-auto mb-4" />
                <p className="text-slate-400 font-bold">Chargement des transactions...</p>
              </div>
            ) : filteredTransactions.length === 0 ? (
              <div className="p-20 text-center text-slate-400">
                <Smartphone size={48} className="mx-auto text-slate-200 mb-4" />
                <p className="text-lg font-black text-slate-600">Aucune transaction trouvée</p>
                <p className="text-xs text-slate-400 mt-1">Créez votre première opération mobile en cliquant sur "Nouvelle Opération"</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-[10px] uppercase font-extrabold text-slate-400 tracking-widest border-b border-slate-100 bg-slate-50/60">
                      <th className="px-8 py-4">Opérateur / Pays</th>
                      <th className="px-8 py-4">Détails Client</th>
                      <th className="px-8 py-4">Numéro Marchand</th>
                      <th className="px-8 py-4">Type & Montant</th>
                      <th className="px-8 py-4">Statut</th>
                      <th className="px-8 py-4 text-right">Actions / Mise à Jour</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredTransactions.map((tx) => {
                      const flag = CEDEAO_COUNTRIES.find(c => c.name === tx.country)?.flag || '🌍';
                      return (
                        <tr key={tx.id} className="hover:bg-slate-50 transition-colors group">
                          <td className="px-8 py-5">
                            <div className="flex items-center gap-3">
                              <span className="text-2xl">{flag}</span>
                              <div>
                                <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                                  {tx.operator}
                                </div>
                                <div className="text-[10px] text-slate-400 font-semibold">{tx.country}</div>
                              </div>
                            </div>
                          </td>

                          <td className="px-8 py-5">
                            <div className="text-sm font-bold text-slate-800">{tx.customerPhone}</div>
                            {tx.customerName && (
                              <div className="text-xs text-slate-400 font-medium">{tx.customerName}</div>
                            )}
                            {tx.reference && (
                              <div className="text-[10px] text-indigo-650 bg-indigo-50 px-2 py-0.5 rounded-md inline-block font-bold mt-1 max-w-[150px] truncate">
                                Réf: {tx.reference}
                              </div>
                            )}
                          </td>

                          <td className="px-8 py-5">
                            <div className="text-xs font-bold text-slate-600 flex items-center gap-1">
                              <Smartphone size={14} className="text-slate-400" />
                              {tx.merchantNumber}
                            </div>
                            <div className="text-[9px] text-slate-400 font-semibold">{formatDateString(tx.createdAt)}</div>
                          </td>

                          <td className="px-8 py-5">
                            <div className="flex items-center gap-2">
                              {tx.type === 'deposit' ? (
                                <span className="bg-emerald-50 text-emerald-600 px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-1">
                                  <ArrowUpRight size={12} />
                                  Dépôt
                                </span>
                              ) : (
                                <span className="bg-amber-50 text-amber-700 px-2.5 py-1 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-1">
                                  <ArrowDownRight size={12} />
                                  Retrait
                                </span>
                              )}
                              <span className="font-black text-sm text-slate-900">
                                {localFormatPrice(tx.amount, tx.country)}
                              </span>
                            </div>
                          </td>

                          <td className="px-8 py-5">
                            {tx.status === 'completed' ? (
                              <span className="px-3 py-1 bg-emerald-50 text-emerald-600 border border-emerald-100 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-1 w-max">
                                <CheckCircle2 size={12} /> Réussi
                              </span>
                            ) : tx.status === 'pending' ? (
                              <span className="px-3 py-1 bg-amber-50 text-amber-600 border border-amber-150 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-1 w-max">
                                <Clock size={12} className="animate-pulse" /> En attente
                              </span>
                            ) : (
                              <span className="px-3 py-1 bg-rose-50 text-rose-600 border border-rose-100 rounded-full text-[10px] font-black uppercase tracking-widest flex items-center gap-1 w-max">
                                <AlertCircle size={12} /> Échoué
                              </span>
                            )}
                          </td>

                          <td className="px-8 py-5 text-right">
                            <div className="flex justify-end gap-1.5 opacity-80 group-hover:opacity-100 transition-opacity">
                              {tx.status === 'pending' && (
                                <>
                                  <button
                                    onClick={() => handleUpdateStatus(tx.id, 'completed')}
                                    title="Marquer comme Réussi"
                                    className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors"
                                  >
                                    <CheckCircle2 size={16} />
                                  </button>
                                  <button
                                    onClick={() => handleUpdateStatus(tx.id, 'failed')}
                                    title="Marquer comme Échoué"
                                    className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl transition-colors"
                                  >
                                    <AlertCircle size={16} />
                                  </button>
                                </>
                              )}
                              <button
                                onClick={() => handleDeleteTransaction(tx.id)}
                                title="Supprimer la transaction"
                                className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                              >
                                <Trash2 size={16} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Nouvelle Opération Multi-Step Tab */
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* STEP 1: Pays CEDEAO & Opérateur */}
          <div className="lg:col-span-1 space-y-6">
            <div className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm space-y-6">
              <div>
                <h3 className="font-extrabold text-slate-900 text-md flex items-center gap-2">
                  <span className="w-6 h-6 bg-indigo-50 text-indigo-700 text-xs font-black rounded-lg flex items-center justify-center">1</span>
                  Pays de la CEDEAO
                </h3>
                <p className="text-slate-400 text-xs mt-1">Sélectionnez le pays de l'opération mobile money</p>
              </div>

              <div className="grid grid-cols-2 gap-3 max-h-[300px] overflow-y-auto pr-1">
                {CEDEAO_COUNTRIES.map((country) => {
                  const isSelected = selectedCountry?.code === country.code;
                  return (
                    <button
                      key={country.code}
                      onClick={() => {
                        setSelectedCountry(country);
                        setSelectedOperator(null);
                      }}
                      className={`p-4 rounded-2xl border text-left transition-all duration-200 flex flex-col gap-2 ${
                        isSelected 
                          ? 'border-indigo-650 bg-indigo-50/40 ring-2 ring-indigo-500/10' 
                          : 'border-slate-100 hover:border-indigo-200 bg-white'
                      }`}
                    >
                      <span className="text-2xl">{country.flag}</span>
                      <div>
                        <div className="font-extrabold text-xs text-slate-800">{country.name}</div>
                        <div className="text-[10px] text-slate-400 font-bold uppercase">{country.currency}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedCountry && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white p-6 rounded-[2rem] border border-slate-100 shadow-sm space-y-4"
              >
                <div>
                  <h3 className="font-extrabold text-slate-900 text-md flex items-center gap-2">
                    <span className="w-6 h-6 bg-indigo-50 text-indigo-700 text-xs font-black rounded-lg flex items-center justify-center">2</span>
                    Opérateurs Disponibles
                  </h3>
                  <p className="text-slate-400 text-xs mt-1">Opérateurs mobile money de : {selectedCountry.flag} {selectedCountry.name}</p>
                </div>

                <div className="space-y-3">
                  {selectedCountry.operators.map((operator) => {
                    const isSelected = selectedOperator?.id === operator.id;
                    const merchantNum = getMerchantNumberForOperator(operator.id, operator.placeholderMerchant);
                    
                    return (
                      <button
                        key={operator.id}
                        onClick={() => {
                          setSelectedOperator(operator);
                          setTempMerchant(merchantNum);
                        }}
                        className={`w-full p-4 rounded-2xl border text-left flex items-center justify-between transition-all duration-200 ${
                          isSelected 
                            ? 'border-indigo-650 bg-indigo-50/40' 
                            : 'border-slate-150 hover:border-indigo-200 bg-white'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black ${operator.color}`}>
                            {operator.logoIconLetter}
                          </div>
                          <div>
                            <div className="font-extrabold text-sm text-slate-820">{operator.name}</div>
                            <div className="text-[10px] text-slate-450 font-semibold truncate max-w-[140px]">
                              Marchand: {merchantNum}
                            </div>
                          </div>
                        </div>
                        <ChevronRight size={16} className={isSelected ? 'text-indigo-650' : 'text-slate-300'} />
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </div>

          {/* STEP 2: Operation Form */}
          <div className="lg:col-span-2">
            <AnimatePresence mode="wait">
              {!selectedOperator ? (
                <div className="bg-slate-50 border-2 border-dashed border-slate-200 p-12 rounded-[2rem] text-center text-slate-400 h-full flex flex-col justify-center items-center gap-4">
                  <Smartphone size={40} className="text-slate-300" />
                  <div>
                    <p className="font-extrabold text-slate-600">Choisissez un opérateur</p>
                    <p className="text-xs text-slate-400 mt-1">Sélectionnez d'abord un pays CEDEAO et un opérateur mobile money dans la colonne latérale.</p>
                  </div>
                </div>
              ) : (
                <motion.div 
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="bg-white p-8 rounded-[2rem] border border-slate-100 shadow-sm space-y-8"
                >
                  
                  {/* Current operator overview banner */}
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between p-6 bg-slate-50 rounded-2xl border border-slate-100 gap-4">
                    <div className="flex items-center gap-4">
                      <div className={`w-12 h-12 rounded-2xl flex items-center justify-center text-md font-black ${selectedOperator.color}`}>
                        {selectedOperator.logoIconLetter}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-slate-450">Opérateur Sélectionné</span>
                          <span className="text-sm">{selectedCountry?.flag}</span>
                        </div>
                        <h4 className="font-black text-lg text-slate-900">{selectedOperator.name} ({selectedCountry?.name})</h4>
                      </div>
                    </div>

                    <div className="flex flex-col sm:items-end w-full sm:w-auto">
                      <span className="text-[10px] font-bold text-slate-400 uppercase">CONFIGURATION MARCHAND</span>
                      {editingMerchant ? (
                        <div className="flex items-center gap-2 mt-1">
                          <input
                            type="text"
                            value={tempMerchant}
                            onChange={(e) => setTempMerchant(e.target.value)}
                            placeholder="N° Marchand"
                            className="bg-white border rounded-xl px-3 py-1.5 text-xs outline-none focus:ring-2 focus:ring-indigo-500 font-bold w-36"
                          />
                          <button
                            onClick={() => saveMerchantNumber(selectedOperator.id, tempMerchant)}
                            className="bg-indigo-650 hover:bg-indigo-750 text-white text-xs font-black px-3 py-2 rounded-xl transition"
                          >
                            Sauver
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 mt-1.5">
                          <span className="text-xs font-black text-[#5046e5] bg-indigo-50 border border-indigo-100 px-3 py-1 rounded-xl">
                            {getMerchantNumberForOperator(selectedOperator.id, selectedOperator.placeholderMerchant)}
                          </span>
                          <button
                            onClick={() => {
                              setTempMerchant(getMerchantNumberForOperator(selectedOperator.id, selectedOperator.placeholderMerchant));
                              setEditingMerchant(true);
                            }}
                            className="text-xs font-extrabold text-slate-500 hover:text-indigo-650 flex items-center gap-1 hover:underline"
                          >
                            <Settings size={12} /> Modifier
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* FORM FIELDS */}
                  <form onSubmit={handleCreateTransaction} className="space-y-6">
                    
                    {/* Operation Type Switch */}
                    <div>
                      <label className="block text-xs uppercase font-extrabold text-slate-450 tracking-wider mb-2">Type d'opération mobile money</label>
                      <div className="grid grid-cols-2 gap-4">
                        <button
                          type="button"
                          onClick={() => setTxType('deposit')}
                          className={`p-4 rounded-2xl font-black text-sm transition-all duration-200 border flex items-center justify-center gap-2 ${
                            txType === 'deposit'
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-700 font-extrabold'
                              : 'border-slate-150 hover:border-slate-300 text-slate-600 bg-white'
                          }`}
                        >
                          <ArrowUpRight size={18} />
                          Envoi (Dépôt client)
                        </button>
                        <button
                          type="button"
                          onClick={() => setTxType('withdrawal')}
                          className={`p-4 rounded-2xl font-black text-sm transition-all duration-200 border flex items-center justify-center gap-2 ${
                            txType === 'withdrawal'
                              ? 'border-amber-500 bg-amber-50 text-amber-700 font-extrabold'
                              : 'border-slate-150 hover:border-slate-300 text-slate-600 bg-white'
                          }`}
                        >
                          <ArrowDownRight size={18} />
                          Retrait (Fonds client)
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      
                      {/* Amount */}
                      <div>
                        <label className="block text-xs uppercase font-extrabold text-slate-450 tracking-wider mb-2">Montant ({selectedCountry?.currency})</label>
                        <div className="relative">
                          <Coins className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                          <input
                            type="number"
                            required
                            placeholder="Indiquez le montant de la transaction"
                            value={txAmount}
                            onChange={(e) => setTxAmount(e.target.value)}
                            className="w-full pl-12 pr-12 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-650 outline-none transition-all font-bold text-sm text-slate-800"
                          />
                          <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">
                            {selectedCountry?.currency}
                          </span>
                        </div>
                      </div>

                      {/* Customer Phone */}
                      <div>
                        <label className="block text-xs uppercase font-extrabold text-slate-450 tracking-wider mb-2">Numéro de téléphone du client</label>
                        <div className="relative">
                          <Phone className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                          <input
                            type="tel"
                            required
                            placeholder="Ex: 90 00 00 00"
                            value={txCustomerPhone}
                            onChange={(e) => setTxCustomerPhone(e.target.value)}
                            className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-650 outline-none transition-all font-bold text-sm text-slate-800"
                          />
                        </div>
                      </div>

                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      
                      {/* Customer Name */}
                      <div>
                        <label className="block text-xs uppercase font-extrabold text-slate-450 tracking-wider mb-2 flex justify-between">
                          <span>Nom du client</span>
                          <span className="text-[10px] text-slate-400 font-medium lowercase">optionnel</span>
                        </label>
                        <div className="relative">
                          <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                          <input
                            type="text"
                            placeholder="Ex: Jean Dupont"
                            value={txCustomerName}
                            onChange={(e) => setTxCustomerName(e.target.value)}
                            className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-650 outline-none transition-all font-bold text-sm text-slate-800"
                          />
                        </div>
                      </div>

                      {/* Transaction Reference / Code */}
                      <div>
                        <label className="block text-xs uppercase font-extrabold text-slate-450 tracking-wider mb-2 flex justify-between">
                          <span>Code / ID Référence</span>
                          <span className="text-[10px] text-slate-400 font-medium lowercase">optionnel</span>
                        </label>
                        <div className="relative">
                          <FileText className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                          <input
                            type="text"
                            placeholder="Ex: TX-92837318"
                            value={txReference}
                            onChange={(e) => setTxReference(e.target.value)}
                            className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-650 outline-none transition-all font-bold text-sm text-slate-800"
                          />
                        </div>
                      </div>

                    </div>

                    {/* Status selection */}
                    <div>
                      <label className="block text-xs uppercase font-extrabold text-slate-450 tracking-wider mb-2">Statut de la transaction</label>
                      <div className="grid grid-cols-3 gap-3">
                        <button
                          type="button"
                          onClick={() => setTxStatus('completed')}
                          className={`p-3 rounded-xl border font-bold text-xs transition duration-200 flex items-center justify-center gap-1.5 ${
                            txStatus === 'completed'
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-700'
                              : 'border-slate-150 text-slate-600 bg-white'
                          }`}
                        >
                          <CheckCircle2 size={14} /> Succès
                        </button>
                        <button
                          type="button"
                          onClick={() => setTxStatus('pending')}
                          className={`p-3 rounded-xl border font-bold text-xs transition duration-200 flex items-center justify-center gap-1.5 ${
                            txStatus === 'pending'
                              ? 'border-amber-400 bg-amber-55 text-amber-700'
                              : 'border-slate-150 text-slate-600 bg-white'
                          }`}
                        >
                          <Clock size={14} /> En cours
                        </button>
                        <button
                          type="button"
                          onClick={() => setTxStatus('failed')}
                          className={`p-3 rounded-xl border font-bold text-xs transition duration-200 flex items-center justify-center gap-1.5 ${
                            txStatus === 'failed'
                              ? 'border-rose-500 bg-rose-50 text-rose-700'
                              : 'border-slate-150 text-slate-600 bg-white'
                          }`}
                        >
                          <AlertCircle size={14} /> Échec
                        </button>
                      </div>
                    </div>

                    {/* Footer Submit */}
                    <div className="pt-4 flex justify-end gap-3 border-t border-slate-50">
                      <button
                        type="button"
                        onClick={() => setSelectedOperator(null)}
                        className="px-6 py-3 border border-slate-150 bg-white text-slate-600 rounded-2xl font-bold text-sm hover:bg-slate-50 transition"
                      >
                        Annuler
                      </button>
                      
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="px-8 py-3.5 bg-indigo-650 hover:bg-indigo-755 text-white font-black text-sm rounded-2xl shadow-lg shadow-indigo-500/10 transition-all duration-150 disabled:opacity-50 flex items-center gap-2"
                      >
                        {isSubmitting ? (
                          <>
                            <RefreshCw size={16} className="animate-spin" />
                            Enregistrement...
                          </>
                        ) : (
                          <>
                            Enregistrer la transaction
                          </>
                        )}
                      </button>
                    </div>

                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

        </div>
      )}

    </div>
  );
}
