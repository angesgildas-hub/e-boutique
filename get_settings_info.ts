import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';
import fs from 'fs';

const firebaseConfig = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp(firebaseConfig);
const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);

async function run() {
  const docRef = doc(db, 'settings', 'shop');
  const snap = await getDoc(docRef);
  if (snap.exists()) {
    const data = snap.data();
    console.log('--- GLOBAL SHOP DOCUMENT ---');
    console.log(`ID: ${snap.id}`);
    console.log(`Name: ${data.name}`);
    console.log(`LogoUrl length: ${data.logoUrl ? data.logoUrl.length : 0}`);
    if (data.logoUrl) {
      console.log(`LogoUrl: ${data.logoUrl.substring(0, 150)}...`);
    } else {
      console.log('LogoUrl is empty or null');
    }
  } else {
    console.log('Global shop document does not exist!');
  }
}

run().catch(console.error);
