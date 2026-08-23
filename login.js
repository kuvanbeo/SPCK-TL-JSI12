import { auth, db } from "./firebase-config.js";

import {
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";

import {
  collection,
  query,
  where,
  limit,
  getDocs,
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";

const accountInput = document.getElementById("txt-email");
const passwordInput = document.getElementById("txt-password");
const btnLogin = document.getElementById("btn-login");

const registeredEmail = new URLSearchParams(window.location.search).get("email");
if (registeredEmail && accountInput) {
  accountInput.value = registeredEmail;
  passwordInput?.focus();
}

function showMessage(message, type = "info") {
  if (window.AppUI) {
    window.AppUI.toast(message, type);
  } else {
    alert(message);
  }
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function getErrorMessage(error) {
  const messages = {
    "auth/invalid-email": "Email không hợp lệ.",
    "auth/invalid-credential": "Tài khoản hoặc mật khẩu không đúng.",
    "auth/user-not-found": "Không tìm thấy tài khoản này.",
    "auth/wrong-password": "Mật khẩu không đúng.",
    "auth/user-disabled": "Tài khoản này đã bị vô hiệu hóa.",
    "auth/too-many-requests": "Bạn thử quá nhiều lần. Hãy chờ một lúc rồi thử lại.",
    "auth/network-request-failed": "Không thể kết nối mạng. Hãy kiểm tra Internet.",
    "app/user-profile-deleted": "Tài khoản này đã bị Admin xóa khỏi hệ thống.",
    "app/admin-auth-not-ready": "Tài khoản Admin trong Firebase Authentication chưa được cấu hình đúng UID.",
    "app/admin-password-mismatch": "Tên đăng nhập hoặc mật khẩu Admin không đúng."
  };

  return messages[error.code] || error.message || "Đăng nhập thất bại.";
}

async function findAdminByUsername(username) {
  const adminQuery = query(
    collection(db, "okay"),
    where("username", "==", username),
    limit(1)
  );

  const snapshot = await getDocs(adminQuery);
  if (snapshot.empty) return null;

  const adminDoc = snapshot.docs[0];
  return {
    id: adminDoc.id,
    ...adminDoc.data()
  };
}

async function tryAdminLogin(username, password) {
  // Admin đăng nhập bằng username trong collection okay.
  if (isValidEmail(username)) return false;

  const admin = await findAdminByUsername(username);
  if (!admin) return false;

  if (String(admin.password || "") !== password) {
    const error = new Error("Sai mật khẩu Admin");
    error.code = "app/admin-password-mismatch";
    throw error;
  }

  const adminEmail = admin.authEmail || admin.email;
  if (!adminEmail) {
    const error = new Error("Document Admin thiếu authEmail.");
    error.code = "app/admin-auth-not-ready";
    throw error;
  }

  if (auth.currentUser) await signOut(auth);

  // Tài khoản admin@gmail.com PHẢI được tạo sẵn trong Firebase Authentication.
  const credential = await signInWithEmailAndPassword(auth, adminEmail, password);

  // Cách cũ/đúng theo project: UID Firebase Auth == Document ID của okay/{UID}.
  if (credential.user.uid !== admin.id) {
    await signOut(auth);
    const error = new Error("UID Firebase Authentication không trùng Document ID trong collection okay.");
    error.code = "app/admin-auth-not-ready";
    throw error;
  }

  sessionStorage.setItem("trode_admin_doc_id", admin.id);
  if (window.AppUI) window.AppUI.setFlash("Đăng nhập Admin thành công.", "success");
  window.location.replace("admin/adminHTML/adminPage.html");
  return true;
}

function getSafeUserRedirect() {
  const fallback = new URL("user/userHTML/homeMain.html", import.meta.url);
  const redirectValue = new URLSearchParams(window.location.search).get("redirect");
  if (!redirectValue) return fallback.href;

  try {
    const target = new URL(redirectValue, window.location.href);
    const projectRoot = new URL(".", import.meta.url);

    const isSameProject =
      target.origin === projectRoot.origin &&
      target.pathname.startsWith(projectRoot.pathname);

    const isAdminPath = target.pathname.includes("/admin/");

    if (isSameProject && !isAdminPath) {
      return target.href;
    }
  } catch (error) {
    console.warn("Redirect không hợp lệ:", error);
  }

  return fallback.href;
}

async function loginNormalUser(email, password) {
  if (!isValidEmail(email)) {
    showMessage("Nhập email người dùng hoặc username Admin.", "warning");
    return;
  }

  const credential = await signInWithEmailAndPassword(auth, email, password);
  const profile = await getDoc(doc(db, "users", credential.user.uid));

  // Admin xóa document users/{uid} thì user không được dùng website nữa.
  if (!profile.exists()) {
    await signOut(auth);
    const error = new Error("Tài khoản đã bị Admin xóa.");
    error.code = "app/user-profile-deleted";
    throw error;
  }

  if (window.AppUI) {
    window.AppUI.setFlash("Đăng nhập thành công.", "success");
  }

  window.location.replace(getSafeUserRedirect());
}

async function handleLogin() {
  const account = accountInput?.value.trim() || "";
  const password = passwordInput?.value || "";

  if (!account || !password) {
    showMessage("Vui lòng nhập đầy đủ tài khoản và mật khẩu.", "warning");
    return;
  }

  try {
    btnLogin.disabled = true;
    btnLogin.textContent = "Đang đăng nhập...";

    const adminLoggedIn = await tryAdminLogin(account, password);
    if (adminLoggedIn) return;

    await loginNormalUser(account, password);
  } catch (error) {
    console.error("Đăng nhập thất bại:", error);
    showMessage(getErrorMessage(error), "error");
  } finally {
    btnLogin.disabled = false;
    btnLogin.textContent = "Đăng nhập";
  }
}

btnLogin?.addEventListener("click", handleLogin);
[accountInput, passwordInput].forEach((input) => {
  input?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      handleLogin();
    }
  });
});

// Nút hiện/ẩn mật khẩu: giữ logic cũ nhưng đổi icon theo trạng thái.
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
    const targetId = button.dataset.target;
    const input = targetId ? document.getElementById(targetId) : passwordInput;
    if (!input) return;

    const syncIcon = () => {
      const isVisible = input.type === "text";
      button.innerHTML = isVisible ? eyeOffIcon : eyeIcon;
      button.setAttribute("aria-label", isVisible ? "Ẩn mật khẩu" : "Hiện mật khẩu");
      button.setAttribute("aria-pressed", String(isVisible));
    };

    syncIcon();

    button.addEventListener("click", (event) => {
      event.preventDefault();
      input.type = input.type === "password" ? "text" : "password";
      syncIcon();
      input.focus({ preventScroll: true });
    });
  });
}
setupPasswordToggles();
