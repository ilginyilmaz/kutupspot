// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getFirestore } from 'firebase/firestore';
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyBcsCN2OnR-S2qdsfUCXLs_N2O7G1pCAxY",
  authDomain: "kutupspot-a8bc7.firebaseapp.com",
  projectId: "kutupspot-a8bc7",
  storageBucket: "kutupspot-a8bc7.firebasestorage.app",
  messagingSenderId: "805208773915",
  appId: "1:805208773915:web:e510f095f1d963494c6fbe"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);