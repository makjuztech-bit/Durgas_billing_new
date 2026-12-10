// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "durgas-billing.firebaseapp.com",
  projectId: "durgas-billing",
  storageBucket: "durgas-billing.firebasestorage.app",
  messagingSenderId: "582606278321",
  appId: "1:582606278321:web:8aeca559d994e8a3ab1c90",
  measurementId: "G-5RJ95YKBW0"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);