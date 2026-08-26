import {
    initializeApp
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-app.js";

import {
    getAuth
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";

import {
    getFirestore
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";


const firebaseConfig = {
    apiKey: "AIzaSyAAn30xMs1rzEzO2Me9Ux90Sp4hzqntOmc",
    authDomain: "baodzai.firebaseapp.com",
    projectId: "baodzai",
    messagingSenderId: "464166619707",
    appId: "1:464166619707:web:d639ce690a0b6a69266a1e",
    measurementId: "G-YDMNV75N9J"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export {
    app,
    auth,
    db
};
