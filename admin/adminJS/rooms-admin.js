import { db, requireAdmin, initAdminUI, escapeHTML, money, toast, confirmAction } from "./admin-common.js";
import {
  collection, getDocs, doc, updateDoc, deleteDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";

await requireAdmin();
initAdminUI("rooms");

let rooms = [];
let editingRoomId = null;
const body = document.getElementById("room-body");
const search = document.getElementById("search");
const statusFilter = document.getElementById("filter-status");
const approvalFilter = document.getElementById("filter-approval");
const modal = document.getElementById("room-edit-modal");
const form = document.getElementById("room-edit-form");

function approval(room) { return room.approvalStatus || "approved"; }
function rentalStatus(room) { return room.status === "rented" ? "rented" : "available"; }
function safeImage(value) { const v = String(value || "").trim(); return /^https?:\/\//i.test(v) ? v : ""; }
function badge(value) {
  const map = { available:["Đang cho thuê","green"], rented:["Đã cho thuê","gray"], approved:["Đã duyệt","blue"], pending:["Chờ duyệt","yellow"], rejected:["Từ chối","red"] };
  const item = map[value] || [String(value || "—"), "gray"];
  return `<span class="badge badge-${item[1]}">${escapeHTML(item[0])}</span>`;
}

async function load() {
  try {
    const snap = await getDocs(collection(db, "rooms"));
    rooms = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    render();

    const editId = new URLSearchParams(location.search).get("edit");
    if (editId) {
      const room = rooms.find((item) => item.id === editId);
      if (room) openEdit(room);
      history.replaceState({}, "", location.pathname);
    }
  } catch (error) {
    console.error(error);
    body.innerHTML = '<tr><td colspan="6" class="empty">Không tải được rooms. Kiểm tra Firestore Rules.</td></tr>';
  }
}

function render() {
  const q = search.value.trim().toLowerCase();
  const list = rooms.filter((room) =>
    (statusFilter.value === "all" || rentalStatus(room) === statusFilter.value) &&
    (approvalFilter.value === "all" || approval(room) === approvalFilter.value) &&
    `${room.title || ""} ${room.address || ""} ${room.ownerName || ""} ${room.ownerEmail || ""}`.toLowerCase().includes(q)
  );

  if (!list.length) {
    body.innerHTML = '<tr><td colspan="6" class="empty">Không tìm thấy phòng phù hợp.</td></tr>';
    return;
  }

  body.innerHTML = list.map((room) => {
    const img = safeImage(room.imageUrl || room.images?.[0]);
    return `<tr>
      <td><div class="room-cell">${img ? `<img class="thumb" src="${escapeHTML(img)}" alt="">` : '<div class="thumb"></div>'}<div><strong>${escapeHTML(room.title || "Chưa đặt tên")}</strong><small>${escapeHTML(room.address || "Chưa có địa chỉ")}</small></div></div></td>
      <td><strong>${money(room.price)}</strong></td>
      <td>${badge(rentalStatus(room))}</td>
      <td>${badge(approval(room))}</td>
      <td>${escapeHTML(room.ownerName || room.fullname || "—")}<br><small class="muted">${escapeHTML(room.ownerEmail || "")}</small></td>
      <td><div class="row-actions">
        <button class="btn btn-sm btn-primary" data-act="edit" data-id="${room.id}">Sửa</button>
        <button class="btn btn-sm btn-light" data-act="view" data-id="${room.id}">Chi tiết</button>
        ${approval(room) !== "approved" ? `<button class="btn btn-sm btn-success" data-act="approve" data-id="${room.id}">Duyệt</button>` : ""}
        <button class="btn btn-sm btn-danger" data-act="delete" data-id="${room.id}">Xóa</button>
      </div></td>
    </tr>`;
  }).join("");
}

function openEdit(room) {
  editingRoomId = room.id;
  document.getElementById("edit-room-id").value = room.id;
  document.getElementById("edit-room-title").value = room.title || "";
  document.getElementById("edit-room-type").value = room.type || "phong-tro";
  document.getElementById("edit-room-district").value = room.district || "";
  document.getElementById("edit-room-address").value = room.address || "";
  document.getElementById("edit-room-price").value = room.price ?? "";
  document.getElementById("edit-room-area").value = room.area ?? "";
  document.getElementById("edit-room-people").value = room.maximumPeople ?? "";
  document.getElementById("edit-room-image").value = room.imageUrl || room.images?.[0] || "";
  document.getElementById("edit-room-owner-name").value = room.ownerName || "";
  document.getElementById("edit-room-phone").value = room.phone || room.contact || "";
  document.getElementById("edit-room-status").value = rentalStatus(room);
  document.getElementById("edit-room-amenities").value = Array.isArray(room.amenities) ? room.amenities.join(", ") : "";
  document.getElementById("edit-room-description").value = room.description || "";
  modal.classList.add("show");
}

function closeEdit() {
  editingRoomId = null;
  form.reset();
  modal.classList.remove("show");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!editingRoomId) return;

  const data = {
    title: document.getElementById("edit-room-title").value.trim(),
    type: document.getElementById("edit-room-type").value,
    district: document.getElementById("edit-room-district").value.trim(),
    address: document.getElementById("edit-room-address").value.trim(),
    price: Number(document.getElementById("edit-room-price").value),
    area: Number(document.getElementById("edit-room-area").value),
    maximumPeople: Number(document.getElementById("edit-room-people").value),
    imageUrl: document.getElementById("edit-room-image").value.trim(),
    ownerName: document.getElementById("edit-room-owner-name").value.trim(),
    phone: document.getElementById("edit-room-phone").value.trim(),
    status: document.getElementById("edit-room-status").value,
    amenities: document.getElementById("edit-room-amenities").value.split(",").map((v) => v.trim()).filter(Boolean),
    description: document.getElementById("edit-room-description").value.trim(),
    updatedAt: serverTimestamp()
  };

  if (!data.title || !data.address || !data.ownerName || !data.phone || !data.description) {
    toast("Vui lòng nhập đầy đủ các thông tin chính.", "error");
    return;
  }
  if (!Number.isFinite(data.price) || data.price <= 0 || !Number.isFinite(data.area) || data.area <= 0) {
    toast("Giá và diện tích phải là số lớn hơn 0.", "error");
    return;
  }

  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = true;
  try {
    await updateDoc(doc(db, "rooms", editingRoomId), data);
    const room = rooms.find((item) => item.id === editingRoomId);
    if (room) Object.assign(room, data);
    render();
    closeEdit();
    toast("Đã cập nhật thông tin phòng.", "success");
  } catch (error) {
    console.error(error);
    toast(`Không sửa được phòng: ${error.code || error.message || "lỗi Firebase"}.`, "error");
  } finally {
    submit.disabled = false;
  }
});

search.addEventListener("input", render);
statusFilter.addEventListener("change", render);
approvalFilter.addEventListener("change", render);

body.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-act]");
  if (!button) return;
  const room = rooms.find((item) => item.id === button.dataset.id);
  if (!room) return;

  if (button.dataset.act === "edit") { openEdit(room); return; }
  if (button.dataset.act === "view") {
    location.href = `room-detail.html?id=${encodeURIComponent(room.id)}&from=rooms`;
    return;
  }

  try {
    if (button.dataset.act === "approve") {
      await updateDoc(doc(db, "rooms", room.id), { approvalStatus:"approved", reviewedAt:serverTimestamp(), updatedAt:serverTimestamp() });
      room.approvalStatus = "approved";
      toast("Đã duyệt phòng.", "success");
    }
    if (button.dataset.act === "delete") {
      if (!confirmAction(`Xóa phòng “${room.title || "này"}”?`)) return;
      await deleteDoc(doc(db, "rooms", room.id));
      rooms = rooms.filter((item) => item.id !== room.id);
      toast("Đã xóa phòng.", "success");
    }
    render();
  } catch (error) {
    console.error(error);
    toast(`Không thể thực hiện: ${error.code || error.message || "lỗi Firebase"}.`, "error");
  }
});

document.querySelectorAll(".room-modal-close").forEach((button) => button.addEventListener("click", closeEdit));
modal.addEventListener("click", (event) => { if (event.target === modal) closeEdit(); });
load();
