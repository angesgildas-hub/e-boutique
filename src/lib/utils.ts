import { db, doc, getDoc, setDoc } from './firebase';
import { ShopSettings } from '../types';

export function generateMatricule(shopName: string, itemName: string, count: number): string {
  const shopPart = (shopName || 'BOU').substring(0, 3).toUpperCase();
  const itemPart = (itemName || 'XX').substring(0, 2).toUpperCase();
  const numPart = String(count).padStart(3, '0');
  return `${shopPart}${itemPart}${numPart}`;
}

export async function getShopSettings(userId?: string): Promise<ShopSettings> {
  const docId = userId || 'shop'; // Fallback for legacy or unauthenticated
  const docRef = doc(db, 'settings', docId);
  const snap = await getDoc(docRef);
  
  const processSettings = (data: any): ShopSettings => {
    const name = data.name || '';
    const lower = name.toLowerCase();
    if (lower.includes('josue') && lower.includes('akao')) {
      return { ...data, name: 'E-BOUTIQUE MANAGER' };
    }
    return data as ShopSettings;
  };

  let defaultLogoUrl = '';
  // Try to load default logoUrl from global 'shop' document as a fallback
  try {
    const globalRef = doc(db, 'settings', 'shop');
    const globalSnap = await getDoc(globalRef);
    if (globalSnap.exists()) {
      defaultLogoUrl = globalSnap.data().logoUrl || '';
    }
  } catch (error) {
    console.warn('Could not read global shop settings for default logo fallback:', error);
  }

  let settings: ShopSettings;
  if (snap.exists()) {
    settings = processSettings(snap.data());
  } else {
    // If user-specific doesn't exist, try global 'shop'
    if (userId) {
      const globalRef = doc(db, 'settings', 'shop');
      const globalSnap = await getDoc(globalRef);
      if (globalSnap.exists()) {
        settings = processSettings(globalSnap.data());
      } else {
        settings = {
          name: 'E-BOUTIQUE MANAGER',
          phone: '+228 90 00 00 00',
          email: '',
          address: 'Lomé-TOGO',
          logoUrl: defaultLogoUrl
        };
      }
    } else {
      settings = {
        name: 'E-BOUTIQUE MANAGER',
        phone: '+228 90 00 00 00',
        email: '',
        address: 'Lomé-TOGO',
        logoUrl: defaultLogoUrl
      };
    }
  }

  // Ensure logoUrl falls back if empty
  if (!settings.logoUrl) {
    settings.logoUrl = defaultLogoUrl;
  }

  return settings;
}

export function formatPrice(price: number): string {
  return new Intl.NumberFormat('de-DE').format(price) + ' FCFA';
}
