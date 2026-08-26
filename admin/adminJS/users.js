import { db, requireAdmin, initAdminUI, escapeHTML, dateText, toast, confirmAction } from "./admin-common.js";
import {
  collection, getDocs, doc, updateDoc, deleteDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";

await requireAdmin();
initAdminUI("users");

let users = [];
let editingUserId = null;
const body = document.getElementById("user-body");
const search = document.getElementById("search");
const modal = document.getElementById("user-modal");
const form = document.getElementById("user-form");

function fullName(user) {
  return user.displayName || user.fullName || user.fullname || user.name || user.username || "Chưa có tên";
}

function statusOf(user) {
  return user.accountStatus === "blocked" ? "blocked" : "active";
}

function statusBadge(user) {
  return statusOf(user) === "blocked"
    ? '<span class="badge badge-red">Đã khóa</span>'
    : '<span class="badge badge-green">Hoạt động</span>';
}

async function load() {
  try {
    const snap = await getDocs(collection(db, "users"));
    users = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    render();
  } catch (error) {
    console.error(error);
    body.innerHTML = '<tr><td colspan="6" class="empty">Không tải được users. Kiểm tra Firestore Rules.</td></tr>';
  }
}

function render() {
  const q = search.value.trim().toLowerCase();

  const list = users.filter((user) =>
    `${fullName(user)} ${user.email || ""} ${user.phone || user.phoneNumber || ""} ${user.id}`
      .toLowerCase()
      .includes(q)
  );

  if (!list.length) {
    body.innerHTML = '<tr><td colspan="6" class="empty">Không tìm thấy người dùng.</td></tr>';
    return;
  }

  body.innerHTML = list.map((user) => `
    <tr>
      <td>
        <strong>${escapeHTML(fullName(user))}</strong>
        <br>
        <small class="muted">UID: ${escapeHTML(user.id)}</small>
      </td>

      <td>${escapeHTML(user.email || "—")}</td>

      <td>${escapeHTML(user.phone || user.phoneNumber || "—")}</td>

      <td>${statusBadge(user)}</td>

      <td>${dateText(user.createdAt || user.created)}</td>

      <td>
        <div class="row-actions">
          <button
            class="btn btn-sm btn-primary"
            data-act="edit"
            data-id="${user.id}">
            Sửa
          </button>

          <button
            class="btn btn-sm ${statusOf(user) === "blocked" ? "btn-success" : "btn-warning"}"
            data-act="toggle"
            data-id="${user.id}">
            ${statusOf(user) === "blocked" ? "Mở khóa" : "Khóa"}
          </button>

          <button
            class="btn btn-sm btn-danger"
            data-act="delete"
            data-id="${user.id}">
            Xóa
          </button>
        </div>
      </td>
    </tr>
  `).join("");
}

function openEdit(user) {
  editingUserId = user.id;

  document.getElementById("edit-user-name").value =
    fullName(user) === "Chưa có tên" ? "" : fullName(user);

  document.getElementById("edit-user-email").value =
    user.email || "";

  document.getElementById("edit-user-phone").value =
    user.phone || user.phoneNumber || "";

  document.getElementById("edit-user-avatar").value =
    user.avatarUrl || "";

  document.getElementById("edit-user-status").value =
    statusOf(user);

  modal.classList.add("show");
}

function closeModal() {
  editingUserId = null;
  form.reset();
  modal.classList.remove("show");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!editingUserId) return;

  const displayName =
    document.getElementById("edit-user-name").value.trim();

  const phone =
    document.getElementById("edit-user-phone").value.trim();

  const avatarUrl =
    document.getElementById("edit-user-avatar").value.trim();

  const accountStatus =
    document.getElementById("edit-user-status").value;

  if (!displayName) {
    toast("Tên người dùng không được để trống.", "error");
    return;
  }

  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;

  try {
    await updateDoc(
      doc(db, "users", editingUserId),
      {
        displayName,
        phone,
        avatarUrl,
        accountStatus,
        updatedAt: serverTimestamp()
      }
    );

    const user =
      users.find((item) => item.id === editingUserId);

    if (user) {
      Object.assign(user, {
        displayName,
        phone,
        avatarUrl,
        accountStatus
      });
    }

    render();
    closeModal();

    toast("Đã cập nhật thông tin user.", "success");

  } catch (error) {
    console.error(error);

    toast(
      `Không sửa được user: ${
        error.code ||
        error.message ||
        "lỗi Firebase"
      }.`,
      "error"
    );

  } finally {
    submit.disabled = false;
  }
});

search.addEventListener("input", render);

body.addEventListener("click", async (event) => {
  const button =
    event.target.closest("button[data-act]");

  if (!button) return;

  const user =
    users.find((item) => item.id === button.dataset.id);

  if (!user) return;

  if (button.dataset.act === "edit") {
    openEdit(user);
    return;
  }

  if (button.dataset.act === "toggle") {
    const next =
      statusOf(user) === "blocked"
        ? "active"
        : "blocked";

    if (
      !confirmAction(
        `${next === "blocked" ? "Khóa" : "Mở khóa"} tài khoản “${fullName(user)}”?`
      )
    ) return;

    button.disabled = true;

    try {
      await updateDoc(
        doc(db, "users", user.id),
        {
          accountStatus: next,
          updatedAt: serverTimestamp()
        }
      );

      user.accountStatus = next;

      render();

      toast(
        next === "blocked"
          ? "Đã khóa tài khoản."
          : "Đã mở khóa tài khoản.",
        "success"
      );

    } catch (error) {
      console.error(error);

      button.disabled = false;

      toast(
        "Không đổi được trạng thái tài khoản.",
        "error"
      );
    }

    return;
  }

  if (button.dataset.act === "delete") {
    if (
      !confirmAction(
        `Xóa hồ sơ “${fullName(user)}” khỏi hệ thống? User sẽ không đăng nhập vào website được nữa.`
      )
    ) return;

    button.disabled = true;

    try {
      await deleteDoc(
        doc(db, "users", user.id)
      );

      users =
        users.filter((item) => item.id !== user.id);

      render();

      toast(
        "Đã xóa hồ sơ user khỏi Firestore.",
        "success"
      );

    } catch (error) {
      console.error(error);

      button.disabled = false;

      toast(
        "Không xóa được user. Kiểm tra Firestore Rules.",
        "error"
      );
    }
  }
});

document
  .querySelectorAll(".modal-close,.modal-close-btn")
  .forEach((button) =>
    button.addEventListener("click", closeModal)
  );

modal.addEventListener("click", (event) => {
  if (event.target === modal) {
    closeModal();
  }
});

load();
