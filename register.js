import { auth, db } from "./firebase-config.js";

import {
    createUserWithEmailAndPassword,
    updateProfile,
    signOut
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";

import {
    doc,
    setDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";

const nameInput = document.getElementById("txt-name");
const emailInput = document.getElementById("txt-email");
const passwordInput = document.getElementById("txt-password");
const confirmPasswordInput = document.getElementById("txt-confirm-password");
const agreeCheckbox = document.querySelector(".agree-box input[type='checkbox']");
const btnRegister = document.getElementById("btn-register");

function showMessage(message, type = "info") {
    if (window.AppUI) {
        window.AppUI.toast(message, type);
    }
}

function getErrorMessage(error) {
    const messages = {
        "auth/invalid-email": "Địa chỉ email không hợp lệ.",
        "auth/email-already-in-use": "Email này đã được sử dụng bởi tài khoản khác.",
        "auth/weak-password": "Mật khẩu cần tối thiểu 6 ký tự.",
        "auth/network-request-failed": "Không thể kết nối mạng. Hãy kiểm tra Internet.",
        "auth/operation-not-allowed": "Firebase chưa bật đăng ký bằng Email và Mật khẩu."
    };

    return messages[error.code] || "Không thể đăng ký. Vui lòng thử lại.";
}

async function handleRegister() {
    const displayName = nameInput ? nameInput.value.trim() : "";
    const email = emailInput ? emailInput.value.trim() : "";
    const password = passwordInput ? passwordInput.value : "";
    const confirmPassword = confirmPasswordInput ? confirmPasswordInput.value : "";

    if (!displayName || !email || !password || !confirmPassword) {
        showMessage("Vui lòng nhập đầy đủ thông tin đăng ký.", "warning");
        return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showMessage("Địa chỉ email không hợp lệ. Ví dụ: username@gmail.com", "warning");
        emailInput.focus();
        return;
    }

    if (password.length < 6) {
        showMessage("Mật khẩu cần tối thiểu 6 ký tự.", "warning");
        passwordInput.focus();
        return;
    }

    if (password !== confirmPassword) {
        showMessage("Hai mật khẩu chưa trùng khớp.", "warning");
        confirmPasswordInput.focus();
        return;
    }

    if (agreeCheckbox && !agreeCheckbox.checked) {
        showMessage("Bạn cần đồng ý với điều khoản sử dụng.", "warning");
        return;
    }

    try {
        btnRegister.disabled = true;
        btnRegister.textContent = "Đang tạo tài khoản...";

        const credential = await createUserWithEmailAndPassword(
            auth,
            email,
            password
        );

        try {
            await updateProfile(credential.user, { displayName });

            await setDoc(doc(db, "users", credential.user.uid), {
                displayName,
                email,
                avatarUrl: "",
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp()
            }, { merge: true });
        } catch (profileError) {
            // Tài khoản Auth đã tạo thành công. Không để lỗi hồ sơ Firestore
            // giữ người dùng lại ở trang đăng ký.
            console.warn("Không thể lưu đầy đủ hồ sơ người dùng:", profileError);
        }

        try {
            await signOut(auth);
        } catch (signOutError) {
            console.warn("Không thể đăng xuất ngay sau đăng ký:", signOutError);
        }

        if (window.AppUI) {
            window.AppUI.setFlash(
                "Đăng ký thành công. Hãy đăng nhập bằng tài khoản vừa tạo.",
                "success"
            );
        }

        const loginUrl = new URL("login.html", import.meta.url);
        loginUrl.searchParams.set("email", email);
        window.location.replace(loginUrl.href);
    } catch (error) {
        console.error("Đăng ký thất bại:", error);
        showMessage(getErrorMessage(error), "error");
    } finally {
        btnRegister.disabled = false;
        btnRegister.textContent = "Đăng ký tài khoản";
    }
}

if (btnRegister) {
    btnRegister.addEventListener("click", handleRegister);
}

[nameInput, emailInput, passwordInput, confirmPasswordInput].forEach(function (input) {
    if (!input) return;

    input.addEventListener("keydown", function (event) {
        if (event.key === "Enter") {
            event.preventDefault();
            handleRegister();
        }
    });
});


function setupPasswordToggles() {
    const eyeIcon = `
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M3 12S6.5 5 12 5s9 7 9 7-3.5 7-9 7-9-7-9-7Z"
                  stroke="currentColor" stroke-width="1.8"
                  stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="12" cy="12" r="2.5"
                    stroke="currentColor" stroke-width="1.8"/>
        </svg>`;

    const eyeOffIcon = `
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M3 3L21 21" stroke="currentColor" stroke-width="1.8"
                  stroke-linecap="round"/>
            <path d="M10.6 10.7A2 2 0 0 0 13.3 13.4"
                  stroke="currentColor" stroke-width="1.8"
                  stroke-linecap="round"/>
            <path d="M9.9 4.3C10.6 4.1 11.3 4 12 4C17.5 4 21 12 21 12C20.5 13.1 19.8 14.2 19 15.1"
                  stroke="currentColor" stroke-width="1.8"
                  stroke-linecap="round" stroke-linejoin="round"/>
            <path d="M6.6 6.6C4.3 8.3 3 12 3 12C3 12 6.5 20 12 20C13.8 20 15.4 19.2 16.7 18.1"
                  stroke="currentColor" stroke-width="1.8"
                  stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;

    document.querySelectorAll(".toggle-password").forEach((button) => {
        button.addEventListener("click", () => {
            const input = document.getElementById(button.dataset.target || "");
            if (!input) return;

            const showPassword = input.type === "password";
            input.type = showPassword ? "text" : "password";
            button.innerHTML = showPassword ? eyeOffIcon : eyeIcon;
            button.setAttribute("aria-label", showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu");
            button.setAttribute("aria-pressed", String(showPassword));

            input.focus({ preventScroll: true });
            const textLength = input.value.length;
            input.setSelectionRange(textLength, textLength);
        });
    });
}

setupPasswordToggles();
