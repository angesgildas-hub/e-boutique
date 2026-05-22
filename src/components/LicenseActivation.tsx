import React, { useState } from 'react';
import { db, doc, setDoc, logAction, User } from '../lib/firebase';
import { ShopSettings } from '../types';
import { Key, ShieldCheck, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';
import toast from 'react-hot-toast';
import { Logo } from './Logo';

const LICENSE_KEY = 'G-TECH-AKAO-1995-GILD';

export function LicenseActivation({ user, shopSettings }: { user: User, shopSettings: ShopSettings }) {
  const [inputKey, setInputKey] = useState('');
  const [isValidating, setIsValidating] = useState(false);

  const handleActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsValidating(true);

    // Artificial delay for professionalism
    await new Promise(resolve => setTimeout(resolve, 800));

    if (inputKey.trim() === LICENSE_KEY) {
      try {
        const dataToUpdate = {
          ...shopSettings,
          isActivated: true
        };
        await setDoc(doc(db, 'settings', user.uid), dataToUpdate);
        await setDoc(doc(db, 'settings', 'shop'), dataToUpdate);
        
        await logAction(user, 'Activation', 'Système', user.uid, 'Application activée par clé licence');
        toast.success('Application activée avec succès !');
      } catch (error) {
        toast.error("Erreur lors de l'activation");
      }
    } else {
      toast.error('Clé de licence invalide');
    }
    setIsValidating(false);
  };

  return (
    <div className="fixed inset-0 z-[200] bg-slate-900 flex items-center justify-center p-4">
      <div className="absolute inset-0 opacity-10 bg-[radial-gradient(#4f46e5_1px,transparent_1px)] [background-size:20px_20px]" />
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-md bg-white rounded-[2.5rem] p-8 shadow-2xl overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-full h-2 bg-indigo-600" />
        
        <div className="flex flex-col items-center text-center mb-10">
          <div className="w-20 h-20 bg-indigo-50 text-indigo-600 rounded-3xl flex items-center justify-center mb-6 shadow-sm border border-indigo-100">
            <Key size={40} />
          </div>
          
          <Logo size={48} src={shopSettings.logoUrl} className="mb-4" />
          <h2 className="text-2xl font-black text-slate-800 tracking-tight">Activation Requise</h2>
          <p className="text-slate-500 mt-2 font-medium">
            Veuillez entrer votre clé de licence pour débloquer toutes les fonctionnalités de votre gestionnaire.
          </p>
        </div>

        <form onSubmit={handleActivate} className="space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest px-2 flex items-center gap-2">
              <ShieldCheck size={12} />
              Clé de Licence G-TECH
            </label>
            <input
              required
              type="text"
              placeholder="XXXX-XXXX-XXXX-XXXX"
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value.toUpperCase())}
              className="w-full h-16 px-6 bg-slate-50 border border-slate-100 rounded-2xl focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-500 outline-none transition-all font-mono text-center text-lg tracking-widest"
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={isValidating || !inputKey.trim()}
            className="w-full h-16 bg-indigo-600 text-white rounded-[1.5rem] font-black flex items-center justify-center gap-3 shadow-xl shadow-indigo-200 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-50 disabled:scale-100"
          >
            {isValidating ? (
              <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              <>
                <Key size={20} />
                Activer l'application
              </>
            )}
          </button>
        </form>

        <div className="mt-8 pt-8 border-t border-slate-50 flex items-center gap-3 text-slate-400">
          <AlertCircle size={16} className="shrink-0" />
          <p className="text-[10px] font-bold leading-relaxed">
            Pour obtenir votre clé de licence, veuillez contacter le support technique de G-TECH-LAB.
          </p>
        </div>
      </motion.div>
    </div>
  );
}
