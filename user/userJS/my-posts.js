import { auth, db } from "../../firebase-config.js";

import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";
import {
  collection,
  query,
  where,
  getDocs,
  doc,
  deleteDoc,
  updateDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";

const roomList = document.getElementById("my-room-list");
const postCount = document.getElementById("post-count");
const statusFilter = document.getElementById("status-filter");
const DEFAULT_ROOM_IMAGE = "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=80";

let currentUser = null;
let myRooms = [];

function showUIMessage(message, type = "info") {
  if (window.AppUI) window.AppUI.toast(message, type);
  else alert(message);
}

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function getSafeImageUrl(value) {
  const url = String(value ?? "").trim();
  return url.startsWith("https://") || url.startsWith("http://") ? url : DEFAULT_ROOM_IMAGE;
}

function formatPrice(value) {
  const price = Number(value);
  return Number.isFinite(price)
    ? new Intl.NumberFormat("vi-VN").format(price) + "đ"
    : "Chưa cập nhật";
}

function getTimestamp(room) {
  return room.createdAt?.seconds || 0;
}

function formatDate(room) {
  return room.createdAt?.seconds
    ? new Intl.DateTimeFormat("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric"
      }).format(new Date(room.createdAt.seconds * 1000))
    : "Vừa đăng";
}

function approvalStatus(room) {
  return room.approvalStatus || "approved";
}

function rentalStatus(room) {
  return room.status === "rented" ? "rented" : "available";
}

function getStatusInfo(room) {
  const approval = approvalStatus(room);
  if (approval === "pending") return { text: "Chờ Admin duyệt", className: "pending" };
  if (approval === "rejected") return { text: "Bị từ chối", className: "rejected" };
  if (rentalStatus(room) === "rented") return { text: "Đã duyệt · Đã cho thuê", className: "rented" };
  return { text: "Đã duyệt · Đang cho thuê", className: "active" };
}

function showLoading() {
  roomList.innerHTML = '<div class="col-12"><div class="state-box"><div class="spinner-border text-secondary mb-3" role="status"></div><p>Đang tải tin bạn đã đăng...</p></div></div>';
}

function showError(message) {
  roomList.innerHTML = `<div class="col-12"><div class="state-box error-state"><i class="bi bi-exclamation-triangle"></i><h2>Không tải được tin đăng</h2><p>${escapeHTML(message)}</p><button type="button" class="btn-retry" id="btn-retry"><i class="bi bi-arrow-clockwise"></i> Thử lại</button></div></div>`;
  document.getElementById("btn-retry")?.addEventListener("click", loadMyRooms);
}

function showEmpty() {
  roomList.innerHTML = '<div class="col-12"><div class="state-box empty-state"><div class="empty-icon"><i class="bi bi-house-add"></i></div><h2>Bạn chưa đăng phòng nào</h2><p>Đăng phòng mới; bài sẽ chờ Admin duyệt trước khi xuất hiện công khai.</p><a href="post-room.html" class="btn-create-post"><i class="bi bi-plus-circle"></i> Đăng phòng ngay</a></div></div>';
}

function matchesFilter(room, value) {
  if (value === "all") return true;
  const approval = approvalStatus(room);
  if (["pending", "approved", "rejected"].includes(value)) return approval === value;
  if (value === "rented") return approval === "approved" && rentalStatus(room) === "rented";
  if (value === "available") return approval === "approved" && rentalStatus(room) === "available";
  return true;
}

function createRentalButton(room, roomId) {
  // Chỉ bài đã được Admin duyệt mới cho chủ phòng cập nhật tình trạng thuê.
  if (approvalStatus(room) !== "approved") return "";

  const rented = rentalStatus(room) === "rented";
  return `
    <button
      type="button"
      class="btn-rental-status ${rented ? "rented" : ""}"
      data-room-id="${roomId}"
      data-action="toggle-rental">
      <i class="bi ${rented ? "bi-arrow-counterclockwise" : "bi-check-circle"}"></i>
      ${rented ? "Cho thuê lại" : "Đã cho thuê"}
    </button>`;
}

function createRoomCard(room) {
  const status = getStatusInfo(room);
  const roomId = encodeURIComponent(room.id);
  const imageUrl = escapeHTML(getSafeImageUrl(room.imageUrl));
  const title = escapeHTML(room.title || "Phòng chưa có tên");
  const address = escapeHTML(room.address || "Chưa cập nhật địa chỉ");

  return `
    <div class="col-lg-4 col-md-6">
      <article class="post-card">
        <div class="post-image">
          <img src="${imageUrl}" alt="${title}" loading="lazy" onerror="this.src='${DEFAULT_ROOM_IMAGE}'">
          <span class="status-badge ${status.className}">${status.text}</span>
        </div>
        <div class="post-content">
          <div class="post-meta">
            <span><i class="bi bi-calendar3"></i> ${formatDate(room)}</span>
            <span><i class="bi bi-aspect-ratio"></i> ${escapeHTML(room.area || 0)}m²</span>
          </div>
          <div class="post-price">${formatPrice(room.price)} <span>/ tháng</span></div>
          <h2 class="post-title">${title}</h2>
          <p class="post-address"><i class="bi bi-geo-alt-fill"></i>${address}</p>
          <div class="post-actions">
            <a href="room-detail.html?id=${roomId}" class="btn-view-room"><i class="bi bi-eye"></i> Xem phòng</a>
            ${createRentalButton(room, roomId)}
            <button type="button" class="btn-delete-room" data-room-id="${roomId}" data-room-title="${title}"><i class="bi bi-trash3"></i> Xóa tin</button>
          </div>
        </div>
      </article>
    </div>`;
}

function renderRooms() {
  const selected = statusFilter.value;
  const filtered = myRooms.filter((room) => matchesFilter(room, selected));
  postCount.textContent = `${myRooms.length} tin đã đăng`;

  if (!myRooms.length) {
    showEmpty();
    return;
  }

  if (!filtered.length) {
    roomList.innerHTML = '<div class="col-12"><div class="state-box empty-state"><div class="empty-icon"><i class="bi bi-funnel"></i></div><h2>Không có tin phù hợp</h2><p>Hãy chọn trạng thái khác.</p></div></div>';
    return;
  }

  roomList.innerHTML = filtered.map(createRoomCard).join("");

  document.querySelectorAll(".btn-delete-room").forEach((button) => {
    button.addEventListener("click", handleDeleteRoom);
  });

  document.querySelectorAll('[data-action="toggle-rental"]').forEach((button) => {
    button.addEventListener("click", handleToggleRental);
  });
}

async function handleToggleRental(event) {
  const button = event.currentTarget;
  const roomId = decodeURIComponent(button.dataset.roomId || "");
  const room = myRooms.find((item) => item.id === roomId);

  if (!room || !currentUser || room.ownerId !== currentUser.uid) {
    showUIMessage("Bạn không có quyền cập nhật phòng này.", "error");
    return;
  }

  if (approvalStatus(room) !== "approved") {
    showUIMessage("Phòng phải được Admin duyệt trước.", "warning");
    return;
  }

  const nextStatus = rentalStatus(room) === "rented" ? "available" : "rented";
  const actionText = nextStatus === "rented" ? "đánh dấu phòng đã cho thuê" : "mở cho thuê lại";

  const confirmed = window.AppUI
    ? await window.AppUI.confirm({
        title: nextStatus === "rented" ? "Đã cho thuê phòng?" : "Cho thuê lại phòng?",
        message: `Bạn có chắc muốn ${actionText}?`,
        confirmText: nextStatus === "rented" ? "Đã cho thuê" : "Cho thuê lại",
        cancelText: "Hủy"
      })
    : window.confirm(`Bạn có chắc muốn ${actionText}?`);

  if (!confirmed) return;

  try {
    button.disabled = true;
    await updateDoc(doc(db, "rooms", room.id), {
      status: nextStatus,
      updatedAt: serverTimestamp()
    });

    room.status = nextStatus;
    renderRooms();

    showUIMessage(
      nextStatus === "rented"
        ? "Đã cập nhật: phòng đã cho thuê."
        : "Đã cập nhật: phòng đang cho thuê lại.",
      "success"
    );
  } catch (error) {
    console.error("Không cập nhật được trạng thái phòng:", error);
    button.disabled = false;
    showUIMessage(
      `Không cập nhật được trạng thái: ${error.code || error.message || "lỗi Firebase"}. Hãy kiểm tra Firestore Rules.`,
      "error"
    );
  }
}

async function handleDeleteRoom(event) {
  const button = event.currentTarget;
  const roomId = decodeURIComponent(button.dataset.roomId || "");
  const roomTitle = button.dataset.roomTitle || "phòng này";

  if (!roomId || !currentUser) return;

  const confirmed = window.AppUI
    ? await window.AppUI.confirm({
        title: "Xóa tin đã đăng?",
        message: `Bạn có chắc muốn xóa tin “${roomTitle}”?\nTin đã xóa sẽ không thể khôi phục.`,
        confirmText: "Xóa tin",
        cancelText: "Hủy",
        danger: true
      })
    : window.confirm(`Xóa tin “${roomTitle}”?`);

  if (!confirmed) return;

  try {
    button.disabled = true;
    button.innerHTML = '<span class="spinner-border spinner-border-sm"></span> Đang xóa';

    const room = myRooms.find((item) => item.id === roomId);
    if (!room || room.ownerId !== currentUser.uid) {
      throw new Error("Bạn không có quyền xóa tin này.");
    }

    await deleteDoc(doc(db, "rooms", roomId));
    myRooms = myRooms.filter((item) => item.id !== roomId);
    renderRooms();
    showUIMessage("Đã xóa tin.", "success");
  } catch (error) {
    console.error(error);
    showUIMessage(error.message || "Không thể xóa tin. Hãy kiểm tra Firestore Rules.", "error");
    button.disabled = false;
    button.innerHTML = '<i class="bi bi-trash3"></i> Xóa tin';
  }
}

async function loadMyRooms() {
  if (!currentUser) return;
  showLoading();

  try {
    const roomQuery = query(
      collection(db, "rooms"),
      where("ownerId", "==", currentUser.uid)
    );

    const snapshot = await getDocs(roomQuery);
    myRooms = snapshot.docs
      .map((item) => ({ id: item.id, ...item.data() }))
      .sort((a, b) => getTimestamp(b) - getTimestamp(a));

    renderRooms();
  } catch (error) {
    console.error(error);
    showError(error.message || "Hãy kiểm tra kết nối mạng và Firestore Rules.");
  }
}

statusFilter.addEventListener("change", renderRooms);

onAuthStateChanged(auth, (user) => {
  if (!user) {
    if (window.AppUI) {
      window.AppUI.redirectToLogin("Bạn cần đăng nhập để xem tin đã đăng.");
    } else {
      window.location.replace("../../login.html");
    }
    return;
  }

  currentUser = user;
  loadMyRooms();
});
