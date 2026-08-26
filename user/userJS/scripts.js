import {
    auth,
    db
} from "../../firebase-config.js";

import {
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    signOut,
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";

import {
    doc,
    getDoc,
    collection,
    getDocs,
    query,
    where,
    limit
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";


const DEFAULT_AVATAR =
    "https://cdn.jsdelivr.net/gh/alohe/avatars/png/vibrent_1.png";

function showUIMessage(message, type = "info") {
    if (window.AppUI) {
        window.AppUI.toast(message, type);
    }
}


const userInfo =
    document.getElementById("user-info");

const emailInput =
    document.getElementById("txt-email");

const passwordInput =
    document.getElementById("txt-password");

const btnLogin =
    document.getElementById("btn-login");

const btnLogout =
    document.getElementById("btn-logout");

const btnRegister =
    document.getElementById("btn-register");

const userName =
    document.getElementById("user-name");

const userAvatar =
    document.getElementById("user-avatar");


function isValidEmail(email) {

    const emailPattern =
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    return emailPattern.test(email);

}


function getFirebaseErrorMessage(error) {

    if (error.code === "auth/invalid-email") {
        return "Email không hợp lệ. Ví dụ đúng: baodzai@gmail.com";
    }

    if (error.code === "auth/missing-password") {
        return "Bạn chưa nhập mật khẩu.";
    }

    if (error.code === "auth/weak-password") {
        return "Mật khẩu phải có ít nhất 6 ký tự.";
    }

    if (error.code === "auth/email-already-in-use") {
        return "Email này đã được đăng ký. Hãy dùng email khác hoặc đăng nhập.";
    }

    if (error.code === "auth/invalid-credential") {
        return "Email hoặc mật khẩu không đúng.";
    }

    if (error.code === "auth/user-not-found") {
        return "Không tìm thấy tài khoản với email này.";
    }

    if (error.code === "auth/wrong-password") {
        return "Mật khẩu không đúng.";
    }

    if (error.code === "auth/user-disabled") {
        return "Tài khoản này đã bị vô hiệu hóa.";
    }

    if (error.code === "auth/too-many-requests") {
        return "Bạn thử quá nhiều lần. Vui lòng đợi một lúc rồi thử lại.";
    }

    if (error.code === "auth/network-request-failed") {
        return "Không thể kết nối mạng. Hãy kiểm tra Internet.";
    }

    if (error.code === "auth/operation-not-allowed") {
        return "Firebase chưa bật đăng nhập bằng Email và Mật khẩu.";
    }

    return "Đã xảy ra lỗi. Vui lòng thử lại.";
}



function clearAdminSession() {
    sessionStorage.removeItem("trode_admin_session");
    sessionStorage.removeItem("adminLoggedIn");
    sessionStorage.removeItem("adminId");
    sessionStorage.removeItem("adminName");
}

async function findAdminAccount(username, password) {
    const adminQuery = query(
        collection(db, "okay"),
        where("username", "==", username),
        where("password", "==", password),
        limit(1)
    );

    const snapshot = await getDocs(adminQuery);
    if (snapshot.empty) return null;

    const adminDocument = snapshot.docs[0];
    return {
        id: adminDocument.id,
        ...adminDocument.data()
    };
}

async function tryAdminLogin(account, password) {
    const adminData = await findAdminAccount(account, password);
    if (!adminData) return false;

    if (auth.currentUser) {
        await signOut(auth);
    }

    sessionStorage.setItem("trode_admin_session", JSON.stringify({
        id: adminData.id,
        username: adminData.username || "",
        fullname: adminData.fullname || adminData.fullName || adminData.username || "Admin"
    }));

    if (window.AppUI) {
        window.AppUI.setFlash("Đăng nhập quản trị thành công.", "success");
    }

    window.location.replace("../../admin/adminHTML/adminPage.html");
    return true;
}


function clearInputs() {

    if (emailInput) {
        emailInput.value = "";
    }

    if (passwordInput) {
        passwordInput.value = "";
    }

}


function getDisplayName(user, profileData) {

    if (profileData && profileData.displayName) {
        return profileData.displayName;
    }

    if (user.displayName) {
        return user.displayName;
    }

    if (user.email) {
        return user.email.split("@")[0];
    }

    return "Người dùng";
}


function getAvatarUrl(user, profileData) {

    if (profileData && profileData.avatarUrl) {
        return profileData.avatarUrl;
    }

    if (user.photoURL) {
        return user.photoURL;
    }

    return DEFAULT_AVATAR;
}


function updateAvatar(url) {

    if (!userAvatar) {
        return;
    }

    userAvatar.src =
        url || DEFAULT_AVATAR;

    userAvatar.onerror = function () {
        userAvatar.src =
            DEFAULT_AVATAR;
    };

}


async function loadNavbarProfile(user) {

    let profileData = {};

    try {

        const userReference =
            doc(
                db,
                "users",
                user.uid
            );

        const userSnapshot =
            await getDoc(userReference);

        if (userSnapshot.exists()) {
            profileData =
                userSnapshot.data();
        }

    } catch (error) {

        console.log(
            "Không đọc được hồ sơ Firestore:",
            error
        );

    }


    if (userName) {
        userName.innerText =
            getDisplayName(
                user,
                profileData
            );
    }

    updateAvatar(
        getAvatarUrl(
            user,
            profileData
        )
    );

}


onAuthStateChanged(
    auth,
    async function (user) {

        if (user) {

            if (userInfo) {
                userInfo.innerHTML =
                    "Đã đăng nhập: " +
                    user.email;
            }

            await loadNavbarProfile(user);

            if (btnLogin) {
                btnLogin.style.display =
                    "none";
            }

            if (btnRegister) {
                btnRegister.style.display =
                    "none";
            }

            if (btnLogout) {
                btnLogout.style.display =
                    "inline-flex";
            }

        } else {

            if (userInfo) {
                userInfo.innerHTML =
                    "Trạng thái: Chưa đăng nhập";
            }

            if (userName) {
                userName.innerText =
                    "Người dùng";
            }

            updateAvatar(
                DEFAULT_AVATAR
            );

            if (btnLogin) {
                btnLogin.style.display =
                    "inline-flex";
            }

            if (btnRegister) {
                btnRegister.style.display =
                    "inline-flex";
            }

            if (btnLogout) {
                btnLogout.style.display =
                    "none";
            }

        }

    }
);


if (btnRegister) {

    btnRegister.addEventListener(
        "click",
        async function () {

            const email =
                emailInput
                    ? emailInput.value.trim()
                    : "";

            const password =
                passwordInput
                    ? passwordInput.value
                    : "";

            if (
                email === "" ||
                password === ""
            ) {

                showUIMessage(
                    "Vui lòng nhập đầy đủ email và mật khẩu."
                );

                return;
            }

            if (!isValidEmail(email)) {

                showUIMessage(
                    "Email không hợp lệ.\nVí dụ đúng: baodzai@gmail.com"
                );

                return;
            }

            if (password.length < 6) {

                showUIMessage(
                    "Mật khẩu phải có ít nhất 6 ký tự."
                );

                return;
            }

            try {

                btnRegister.disabled =
                    true;

                btnRegister.innerText =
                    "Đang đăng ký...";

                const response =
                    await createUserWithEmailAndPassword(
                        auth,
                        email,
                        password
                    );

                showUIMessage(
                    "Đăng ký thành công!\nTài khoản: " +
                    response.user.email
                );

                clearInputs();

            } catch (error) {

                console.log(error);

                showUIMessage(
                    getFirebaseErrorMessage(
                        error
                    )
                );

            } finally {

                btnRegister.disabled =
                    false;

                btnRegister.innerText =
                    "Đăng ký";

            }

        }
    );

}


if (btnLogin) {

    btnLogin.addEventListener(
        "click",
        async function () {

            const account =
                emailInput
                    ? emailInput.value.trim()
                    : "";

            const password =
                passwordInput
                    ? passwordInput.value
                    : "";

            if (!account || !password) {
                showUIMessage(
                    "Vui lòng nhập đầy đủ tài khoản và mật khẩu.",
                    "warning"
                );
                return;
            }

            try {
                btnLogin.disabled = true;
                btnLogin.innerText = "Đang đăng nhập...";

                const isAdmin =
                    await tryAdminLogin(
                        account,
                        password
                    );

                if (isAdmin) {
                    return;
                }

                if (!isValidEmail(account)) {
                    showUIMessage(
                        "Tên đăng nhập hoặc mật khẩu admin không đúng.",
                        "error"
                    );
                    return;
                }

                await signInWithEmailAndPassword(
                    auth,
                    account,
                    password
                );

                clearAdminSession();

                if (window.AppUI) {
                    window.AppUI.setFlash(
                        "Đăng nhập thành công.",
                        "success"
                    );
                }

                clearInputs();
                window.location.replace("homeMain.html");

            } catch (error) {
                console.log(error);
                showUIMessage(
                    getFirebaseErrorMessage(error),
                    "error"
                );

            } finally {
                btnLogin.disabled = false;
                btnLogin.innerText = "Đăng nhập";
            }
        }
    );
}



if (btnLogout) {

    btnLogout.addEventListener(
        "click",
        async function (event) {

            event.preventDefault();

            try {

                clearAdminSession();

                if (auth.currentUser) {
                    await signOut(auth);
                }

                if (window.AppUI) {
                    window.AppUI.setFlash(
                        "Đăng xuất thành công.",
                        "success"
                    );
                }

                window.location.replace(
                    window.AppUI
                        ? window.AppUI.loginPageUrl
                        : "../../login.html"
                );

            } catch (error) {

                console.log(error);

                showUIMessage(
                    getFirebaseErrorMessage(
                        error
                    )
                );

            }

        }
    );

}
