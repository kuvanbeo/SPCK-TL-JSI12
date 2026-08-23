import { auth, db } from "../../firebase-config.js";
import { onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";
import { doc, getDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";

let handled = false;

function redirectToLogin(message) {
  if (window.AppUI) {
    if (message) window.AppUI.setFlash(message, "error");
    window.AppUI.redirectToLogin(message || "Bạn cần đăng nhập để sử dụng trang này.");
    return;
  }
  const loginUrl = new URL("../../login.html", import.meta.url);
  loginUrl.searchParams.set("redirect", window.location.href);
  window.location.replace(loginUrl.href);
}

async function kickUser(message) {
  await signOut(auth).catch(() => {});
  redirectToLogin(message);
}

onAuthStateChanged(auth, async (user) => {
  if (handled) return;
  if (!user) {
    handled = true;
    redirectToLogin("Bạn cần đăng nhập để sử dụng trang này.");
    return;
  }

  try {
    // Nếu UID này là Admin thì không cho đi nhầm vào giao diện user.
    const adminSnap = await getDoc(doc(db, "okay", user.uid));
    if (adminSnap.exists()) {
      handled = true;
      window.location.replace("../../admin/adminHTML/adminPage.html");
      return;
    }

    const profileRef = doc(db, "users", user.uid);
    const profileSnapshot = await getDoc(profileRef);
    if (!profileSnapshot.exists()) {
      handled = true;
      await kickUser("Tài khoản này đã bị quản trị viên xóa khỏi hệ thống.");
      return;
    }
    if (profileSnapshot.data().accountStatus === "blocked") {
      handled = true;
      await kickUser("Tài khoản này đã bị quản trị viên khóa.");
      return;
    }

    onSnapshot(profileRef, async (snapshot) => {
      if (auth.currentUser?.uid !== user.uid) return;
      if (!snapshot.exists()) {
        await kickUser("Tài khoản này đã bị quản trị viên xóa khỏi hệ thống.");
        return;
      }
      if (snapshot.data().accountStatus === "blocked") {
        await kickUser("Tài khoản này đã bị quản trị viên khóa.");
      }
    }, (error) => console.warn("Không theo dõi được hồ sơ user:", error));
  } catch (error) {
    console.warn("Không kiểm tra được hồ sơ user:", error);
  }

  handled = true;
});
