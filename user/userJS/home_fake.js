import { auth } from "../../firebase-config.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";

onAuthStateChanged(auth, function (user) {
    if (user) {
        window.location.replace(
            new URL("../userHTML/homeMain.html", import.meta.url).href
        );
    }
});
