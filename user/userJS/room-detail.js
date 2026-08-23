import { db } from "../../firebase-config.js";

import {
    doc,
    getDoc
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";

const detailContainer = document.getElementById("detail-container");

const DEFAULT_ROOM_IMAGE =
    "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=1200&q=85";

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

    if (url.startsWith("https://") || url.startsWith("http://")) {
        return url;
    }

    return DEFAULT_ROOM_IMAGE;
}

function getSafePhone(value) {
    return String(value ?? "").replace(/[^\d+]/g, "");
}

function formatPrice(value) {
    const price = Number(value);

    if (!Number.isFinite(price)) {
        return "Chưa cập nhật";
    }

    return new Intl.NumberFormat("vi-VN").format(price) + "đ";
}

function getDistrictName(value) {
    const districtNames = {
        "binh-tan": "Bình Tân",
        "tan-phu": "Tân Phú",
        "go-vap": "Gò Vấp",
        "thu-duc": "Thủ Đức",
        "binh-thanh": "Bình Thạnh",
        "quan-7": "Quận 7",
        "quan-10": "Quận 10",
        "quan-3": "Quận 3",
        "quan-12": "Quận 12",
        "tan-binh": "Tân Bình",
        "phu-nhuan": "Phú Nhuận",
        "binh-chanh": "Bình Chánh"
    };

    return districtNames[value] || value || "Chưa cập nhật";
}

function getRoomTypeName(value) {
    const typeNames = {
        "phong-tro": "Phòng trọ",
        "studio": "Căn hộ Studio",
        "can-ho": "Căn hộ dịch vụ",
        "o-ghep": "Phòng ở ghép"
    };

    return typeNames[value] || value || "Chưa cập nhật";
}

function getAmenityInformation(value) {
    const amenities = {
        wifi: { name: "Wifi", icon: "bi-wifi" },
        aircon: { name: "Máy lạnh", icon: "bi-snow" },
        parking: { name: "Giữ xe", icon: "bi-bicycle" },
        "private-toilet": { name: "WC riêng", icon: "bi-door-closed" },
        furniture: { name: "Nội thất", icon: "bi-lamp" },
        "free-hours": { name: "Giờ tự do", icon: "bi-clock" }
    };

    return amenities[value] || {
        name: value || "Tiện nghi",
        icon: "bi-check-circle"
    };
}

function createAmenities(amenities) {
    if (!Array.isArray(amenities) || amenities.length === 0) {
        return `
            <span class="amenity-item">
                <i class="bi bi-info-circle"></i>
                Chưa cập nhật tiện nghi
            </span>
        `;
    }

    return amenities.map(function (amenity) {
        const information = getAmenityInformation(amenity);

        return `
            <span class="amenity-item">
                <i class="bi ${information.icon}"></i>
                ${escapeHTML(information.name)}
            </span>
        `;
    }).join("");
}

function showError(title, message) {
    detailContainer.innerHTML = `
        <div class="error-box">
            <i class="bi bi-exclamation-triangle fs-1"></i>
            <h2 class="mt-3">${escapeHTML(title)}</h2>
            <p class="text-secondary">${escapeHTML(message)}</p>
            <a href="homeMain.html" class="btn-back mt-2">
                <i class="bi bi-house-door"></i>
                Về trang chủ
            </a>
        </div>
    `;
}

function renderRoom(room) {
    const storedImages = Array.isArray(room.imageUrls) && room.imageUrls.length
        ? room.imageUrls
        : Array.isArray(room.images) ? room.images : [];
    const rawImages = [room.imageUrl, ...storedImages]
        .filter(Boolean)
        .filter((url, index, array) => array.indexOf(url) === index);
    const imageUrls = (rawImages.length ? rawImages : [DEFAULT_ROOM_IMAGE]).map(getSafeImageUrl);
    const imageUrl = escapeHTML(imageUrls[0] || DEFAULT_ROOM_IMAGE);
    const galleryHtml = imageUrls.length > 1
        ? `<div class="room-gallery-thumbs">${imageUrls.map((url, index) => `
            <button class="room-gallery-thumb ${index === 0 ? "active" : ""}" type="button" data-gallery-image="${escapeHTML(url)}">
                <img src="${escapeHTML(url)}" alt="Ảnh phòng ${index + 1}" onerror="this.src='${DEFAULT_ROOM_IMAGE}'">
            </button>`).join("")}</div>`
        : "";
    const title = escapeHTML(room.title || "Phòng chưa có tên");
    const address = escapeHTML(room.address || getDistrictName(room.district));
    const ownerName = escapeHTML(room.ownerName || "Chưa cập nhật");
    const ownerEmail = escapeHTML(room.ownerEmail || "Chưa cập nhật");
    const phoneText = escapeHTML(room.phone || "Chưa cập nhật");
    const safePhone = getSafePhone(room.phone);
    const statusText = room.status === "rented" ? "Đã cho thuê" : "Đang cho thuê";
    const approvalText = room.approvalStatus === "pending"
        ? "Chờ Admin duyệt"
        : room.approvalStatus === "rejected"
            ? "Bài đăng bị từ chối"
            : "Đã được duyệt";
    const callButton = safePhone
        ? `<a class="btn-call" href="tel:${escapeHTML(safePhone)}">
                <i class="bi bi-telephone-fill"></i>
                Gọi ${phoneText}
           </a>`
        : `<div class="btn-call" style="opacity: .55; cursor: not-allowed;">
                <i class="bi bi-telephone-x"></i>
                Chưa có số điện thoại
           </div>`;

    detailContainer.innerHTML = `
        <div class="row g-4">
            <div class="col-lg-8">
                <article class="detail-card">
                    <img
                        class="room-main-image"
                        src="${imageUrl}"
                        alt="${title}"
                        id="room-main-image"
                        onerror="this.src='${DEFAULT_ROOM_IMAGE}'">
                    ${galleryHtml}

                    <div class="detail-content">
                        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
                            <span class="room-status">
                                <i class="bi bi-check-circle-fill"></i>
                                ${statusText}
                            </span>
                            <span class="room-status" style="background:${room.approvalStatus === "pending" ? "#fff3cd" : room.approvalStatus === "rejected" ? "#fee2e2" : "#e8f5ee"};color:${room.approvalStatus === "pending" ? "#996000" : room.approvalStatus === "rejected" ? "#b91c1c" : "#166534"}">
                                ${approvalText}
                            </span>
                        </div>

                        <h1 class="room-title">${title}</h1>

                        <div class="room-address">
                            <i class="bi bi-geo-alt-fill"></i>
                            <span>${address}</span>
                        </div>

                        <div class="room-price">
                            ${formatPrice(room.price)}
                            <span>/ tháng</span>
                        </div>

                        <div class="information-grid">
                            <div class="information-item">
                                <i class="bi bi-aspect-ratio"></i>
                                <span>Diện tích</span>
                                <strong>${escapeHTML(room.area || 0)}m²</strong>
                            </div>

                            <div class="information-item">
                                <i class="bi bi-house-door"></i>
                                <span>Loại phòng</span>
                                <strong>${escapeHTML(getRoomTypeName(room.type))}</strong>
                            </div>

                            <div class="information-item">
                                <i class="bi bi-people"></i>
                                <span>Số người tối đa</span>
                                <strong>${escapeHTML(room.maximumPeople || "Chưa cập nhật")}</strong>
                            </div>
                        </div>

                        <section class="section-box">
                            <h2>Mô tả phòng</h2>
                            <p class="room-description">${escapeHTML(room.description || "Chủ phòng chưa thêm mô tả.")}</p>
                        </section>

                        <section class="section-box">
                            <h2>Tiện nghi</h2>
                            <div class="amenity-list">
                                ${createAmenities(room.amenities)}
                            </div>
                        </section>
                    </div>
                </article>
            </div>

            <div class="col-lg-4">
                <aside class="contact-card">
                    <h2>Thông tin chủ phòng</h2>

                    <div class="contact-row">
                        <span>Họ và tên</span>
                        <strong>${ownerName}</strong>
                    </div>

                    <div class="contact-row">
                        <span>Số điện thoại</span>
                        <strong>${phoneText}</strong>
                    </div>

                    <div class="contact-row">
                        <span>Email</span>
                        <strong>${ownerEmail}</strong>
                    </div>

                    ${callButton}
                </aside>
            </div>
        </div>
    `;

    const mainImage = document.getElementById("room-main-image");
    document.querySelectorAll("[data-gallery-image]").forEach(button => {
        button.addEventListener("click", () => {
            mainImage.src = button.dataset.galleryImage;
            document.querySelectorAll(".room-gallery-thumb").forEach(item => item.classList.remove("active"));
            button.classList.add("active");
        });
    });

    document.title = `${room.title || "Chi tiết phòng"} - Trọ Đê`;
}

async function loadRoomDetail() {
    const params = new URLSearchParams(window.location.search);
    const roomId = params.get("id");

    if (!roomId) {
        showError(
            "Thiếu mã phòng",
            "Đường dẫn này không chứa ID của phòng. Hãy quay lại và bấm nút Xem phòng."
        );
        return;
    }

    try {
        const roomReference = doc(db, "rooms", roomId);
        const roomSnapshot = await getDoc(roomReference);

        if (!roomSnapshot.exists()) {
            showError(
                "Không tìm thấy phòng",
                "Phòng này có thể đã bị xóa hoặc đường dẫn không còn đúng."
            );
            return;
        }

        renderRoom({
            id: roomSnapshot.id,
            ...roomSnapshot.data()
        });
    } catch (error) {
        console.error("Không tải được chi tiết phòng:", error);

        showError(
            "Không tải được dữ liệu",
            error.message || "Hãy kiểm tra kết nối mạng và quyền đọc Firestore."
        );
    }
}

loadRoomDetail();
