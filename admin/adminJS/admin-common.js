import { auth, db } from "../../firebase-config.js";
import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";
import {
  doc,
  getDoc
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";

export { auth, db };

function waitForAuth() {
  return new Promise((resolve) => {
    const stop = onAuthStateChanged(auth, (user) => {
      stop();
      resolve(user);
    });
  });
}

export async function requireAdmin() {
  const user = auth.currentUser || await waitForAuth();

  if (!user) {
    window.location.replace("../../login.html");
    return new Promise(() => {});
  }

  try {
    // Admin hợp lệ khi UID Auth trùng Document ID trong okay/{UID}.
    const adminSnap = await getDoc(doc(db, "okay", user.uid));

    if (!adminSnap.exists()) {
      await signOut(auth);
      sessionStorage.removeItem("trode_admin_doc_id");
      if (window.AppUI) window.AppUI.setFlash("Tài khoản này không có quyền Admin.", "error");
      window.location.replace("../../login.html");
      return new Promise(() => {});
    }

    const profile = adminSnap.data();
    const authEmail = String(profile.authEmail || profile.email || "").trim().toLowerCase();
    const currentEmail = String(user.email || "").trim().toLowerCase();

    if (authEmail && authEmail !== currentEmail) {
      await signOut(auth);
      sessionStorage.removeItem("trode_admin_doc_id");
      if (window.AppUI) window.AppUI.setFlash("Email Admin không khớp.", "error");
      window.location.replace("../../login.html");
      return new Promise(() => {});
    }

    const name = profile.fullName || profile.fullname || user.displayName || "Admin";
    const displayEmail = profile.authEmail || profile.email || user.email || "";

    sessionStorage.setItem("trode_admin_doc_id", adminSnap.id);
    document.querySelectorAll("[data-admin-name]").forEach((el) => el.textContent = name);
    document.querySelectorAll("[data-admin-email]").forEach((el) => el.textContent = displayEmail);

    return { id: adminSnap.id, user, profile };
  } catch (error) {
    console.error("Không kiểm tra được quyền Admin:", error);
    alert("Không thể xác minh quyền Admin. Hãy kiểm tra Firestore Rules và document okay/{UID}.");
    await signOut(auth).catch(() => {});
    window.location.replace("../../login.html");
    return new Promise(() => {});
  }
}

export function initAdminUI(activePage) {
  document.querySelectorAll(".nav a").forEach((link) => {
    link.classList.toggle("active", link.dataset.page === activePage);
  });

  document.getElementById("btn-menu")?.addEventListener("click", () => {
    document.querySelector(".sidebar")?.classList.toggle("open");
  });

  document.getElementById("btn-logout")?.addEventListener("click", async () => {
    sessionStorage.removeItem("trode_admin_doc_id");
    try { await signOut(auth); }
    finally { window.location.replace("../../login.html"); }
  });
}

export function money(value) {
  const number = Number(value);
  return Number.isFinite(number) ? new Intl.NumberFormat("vi-VN").format(number) + " đ" : "—";
}

export function dateText(value) {
  if (!value) return "—";
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" });
}

export function escapeHTML(value = "") {
  return String(value).replace(/[&<>'"]/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
  })[char]);
}

export function toast(message, type = "") {
  let wrap = document.querySelector(".toast-wrap");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.className = "toast-wrap";
    document.body.appendChild(wrap);
  }
  const item = document.createElement("div");
  item.className = `toast ${type}`;
  item.textContent = message;
  wrap.appendChild(item);
  setTimeout(() => item.remove(), 3500);
}

export function confirmAction(message) { return window.confirm(message); }
