// =========================================================
// ĐĂNG PHÒNG + KÉO THẢ NHIỀU ẢNH LÊN CLOUDINARY
// =========================================================

import { auth, db } from "../../firebase-config.js";
import { uploadImageToCloudinary } from "../../cloudinary-upload.js";

import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";
import { collection, doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";

const DEFAULT_ROOM_IMAGE =
    "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=80";
const MAX_IMAGES = 6;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

const postRoomForm = document.getElementById("post-room-form");
const roomTitleInput = document.getElementById("room-title");
const roomTypeSelect = document.getElementById("room-type");
const roomDistrictSelect = document.getElementById("room-district");
const roomAddressInput = document.getElementById("room-address");
const roomPriceInput = document.getElementById("room-price");
const roomAreaInput = document.getElementById("room-area");
const roomMaximumPeopleInput = document.getElementById("room-maximum-people");
const roomImageDropZone = document.getElementById("room-image-drop-zone");
const roomImageFilesInput = document.getElementById("room-image-files");
const roomImageList = document.getElementById("room-image-list");
const ownerNameInput = document.getElementById("owner-name");
const ownerPhoneInput = document.getElementById("owner-phone");
const roomDescriptionInput = document.getElementById("room-description");
const amenityCheckboxes = document.querySelectorAll(".amenity-checkbox");
const formStatus = document.getElementById("form-status");
const btnSubmitRoom = document.getElementById("btn-submit-room");
const previewImage = document.getElementById("preview-image");
const previewPrice = document.getElementById("preview-price");
const previewTitle = document.getElementById("preview-title");
const previewAddress = document.getElementById("preview-address");
const previewArea = document.getElementById("preview-area");
const previewType = document.getElementById("preview-type");
const previewPeople = document.getElementById("preview-people");

let currentUser = null;
let selectedRoomImages = [];
let previewObjectUrls = [];

function showStatus(message, type = "") {
    formStatus.innerText = message;
    formStatus.className = "form-status";
    if (type) formStatus.classList.add(type);
}

function formatPrice(price) {
    const numberPrice = Number(price);
    if (!Number.isFinite(numberPrice) || numberPrice <= 0) return "Chưa nhập giá";
    return new Intl.NumberFormat("vi-VN").format(numberPrice) + "đ";
}

function getRoomTypeName(type) {
    return ({
        "phong-tro": "Phòng trọ",
        studio: "Căn hộ Studio",
        "can-ho": "Căn hộ dịch vụ",
        "o-ghep": "Phòng ở ghép"
    })[type] || "Loại phòng";
}

function getSelectedAmenities() {
    return Array.from(amenityCheckboxes).filter(item => item.checked).map(item => item.value);
}

function updatePreview() {
    previewPrice.innerText = formatPrice(roomPriceInput.value);
    previewTitle.innerText = roomTitleInput.value.trim() || "Tiêu đề phòng";
    previewAddress.innerText = roomAddressInput.value.trim() || "Địa chỉ phòng";
    previewArea.innerText = (roomAreaInput.value || "0") + "m²";
    previewType.innerText = getRoomTypeName(roomTypeSelect.value);
    previewPeople.innerText = (roomMaximumPeopleInput.value || "0") + " người";
}

function clearObjectUrls() {
    previewObjectUrls.forEach(url => URL.revokeObjectURL(url));
    previewObjectUrls = [];
}

function renderSelectedImages() {
    clearObjectUrls();
    roomImageList.innerHTML = "";

    selectedRoomImages.forEach((file, index) => {
        const objectUrl = URL.createObjectURL(file);
        previewObjectUrls.push(objectUrl);

        const item = document.createElement("div");
        item.className = "room-image-item";
        item.innerHTML = `
            <img src="${objectUrl}" alt="Ảnh phòng ${index + 1}">
            ${index === 0 ? '<span class="cover-label">Ảnh đại diện</span>' : ""}
            <button type="button" data-remove-image="${index}" aria-label="Xóa ảnh"><i class="bi bi-x-lg"></i></button>
        `;
        roomImageList.appendChild(item);
    });

    previewImage.src = selectedRoomImages.length ? previewObjectUrls[0] : DEFAULT_ROOM_IMAGE;
}

function addImageFiles(fileList) {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;

    for (const file of incoming) {
        if (selectedRoomImages.length >= MAX_IMAGES) {
            showStatus(`Chỉ được chọn tối đa ${MAX_IMAGES} ảnh.`, "error");
            break;
        }
        if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
            showStatus(`Bỏ qua ${file.name}: chỉ nhận JPG, PNG hoặc WEBP.`, "error");
            continue;
        }
        if (file.size > MAX_IMAGE_SIZE) {
            showStatus(`Bỏ qua ${file.name}: ảnh lớn hơn 5MB.`, "error");
            continue;
        }
        selectedRoomImages.push(file);
    }

    roomImageFilesInput.value = "";
    renderSelectedImages();
    if (selectedRoomImages.length) showStatus(`Đã chọn ${selectedRoomImages.length}/${MAX_IMAGES} ảnh.`);
}

roomImageDropZone.addEventListener("click", () => roomImageFilesInput.click());
roomImageDropZone.addEventListener("keydown", event => {
    if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        roomImageFilesInput.click();
    }
});
roomImageFilesInput.addEventListener("change", () => addImageFiles(roomImageFilesInput.files));
["dragenter", "dragover"].forEach(name => roomImageDropZone.addEventListener(name, event => {
    event.preventDefault();
    roomImageDropZone.classList.add("drag-over");
}));
["dragleave", "drop"].forEach(name => roomImageDropZone.addEventListener(name, event => {
    event.preventDefault();
    roomImageDropZone.classList.remove("drag-over");
}));
roomImageDropZone.addEventListener("drop", event => addImageFiles(event.dataTransfer.files));

roomImageList.addEventListener("click", event => {
    const button = event.target.closest("[data-remove-image]");
    if (!button) return;
    const index = Number(button.dataset.removeImage);
    selectedRoomImages.splice(index, 1);
    renderSelectedImages();
    showStatus(selectedRoomImages.length ? `Còn ${selectedRoomImages.length} ảnh đã chọn.` : "Bạn chưa chọn ảnh phòng.");
});

function validateForm() {
    const requiredValues = [
        roomTitleInput.value.trim(), roomTypeSelect.value, roomDistrictSelect.value,
        roomAddressInput.value.trim(), roomPriceInput.value, roomAreaInput.value,
        roomMaximumPeopleInput.value, ownerNameInput.value.trim(), ownerPhoneInput.value.trim(),
        roomDescriptionInput.value.trim()
    ];
    if (requiredValues.some(value => value === "")) {
        showStatus("Vui lòng nhập đầy đủ các ô có dấu *.", "error");
        return false;
    }
    if (!selectedRoomImages.length) {
        showStatus("Bạn cần chọn ít nhất 1 ảnh phòng.", "error");
        return false;
    }
    if (Number(roomPriceInput.value) < 100000) {
        showStatus("Giá thuê không hợp lệ.", "error");
        return false;
    }
    if (Number(roomAreaInput.value) < 5 || Number(roomAreaInput.value) > 500) {
        showStatus("Diện tích phải từ 5m² đến 500m².", "error");
        return false;
    }
    if (Number(roomMaximumPeopleInput.value) < 1 || Number(roomMaximumPeopleInput.value) > 20) {
        showStatus("Số người tối đa phải từ 1 đến 20.", "error");
        return false;
    }
    const phone = ownerPhoneInput.value.replace(/\s/g, "");
    if (!/^(0|\+84)[0-9]{9,10}$/.test(phone)) {
        showStatus("Số điện thoại không hợp lệ.", "error");
        return false;
    }
    if (roomDescriptionInput.value.trim().length < 20) {
        showStatus("Mô tả cần có ít nhất 20 ký tự.", "error");
        return false;
    }
    return true;
}

function safeFileName(name) {
    return name.normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9._-]/g, "-")
        .replace(/-+/g, "-")
        .slice(-80);
}

async function uploadRoomImages(uid, roomId) {
    const urls = [];
    for (let index = 0; index < selectedRoomImages.length; index++) {
        const file = selectedRoomImages[index];
        showStatus(`Đang tải ảnh ${index + 1}/${selectedRoomImages.length} lên Cloudinary...`);
        const result = await uploadImageToCloudinary(file, {
            tags: ["tro-de", "room", `uid-${uid}`, `room-${roomId}`]
        });
        urls.push(result.url);
    }
    return urls;
}

function createRoomData(imageUrls) {
    return {
        title: roomTitleInput.value.trim(),
        type: roomTypeSelect.value,
        district: roomDistrictSelect.value,
        address: roomAddressInput.value.trim(),
        price: Number(roomPriceInput.value),
        area: Number(roomAreaInput.value),
        maximumPeople: Number(roomMaximumPeopleInput.value),
        imageUrl: imageUrls[0] || "",
        imageUrls,
        images: imageUrls,
        ownerName: ownerNameInput.value.trim(),
        phone: ownerPhoneInput.value.replace(/\s/g, ""),
        description: roomDescriptionInput.value.trim(),
        amenities: getSelectedAmenities(),
        status: "available",
        approvalStatus: "pending",
        ownerId: currentUser.uid,
        ownerEmail: currentUser.email || "",
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
    };
}

postRoomForm.addEventListener("submit", async event => {
    event.preventDefault();
    if (!currentUser) {
        if (window.AppUI) window.AppUI.redirectToLogin("Bạn cần đăng nhập để đăng phòng.");
        return;
    }
    if (!validateForm()) return;

    try {
        btnSubmitRoom.disabled = true;
        btnSubmitRoom.innerText = "Đang tải ảnh...";

        const roomReference = doc(collection(db, "rooms"));
        const imageUrls = await uploadRoomImages(currentUser.uid, roomReference.id);

        btnSubmitRoom.innerText = "Đang lưu phòng...";
        showStatus("Đang lưu thông tin phòng lên Firestore...");
        await setDoc(roomReference, createRoomData(imageUrls));

        showStatus("Đăng phòng thành công. Bài đang chờ Admin duyệt.", "success");
        if (window.AppUI) window.AppUI.setFlash("Đăng phòng thành công. Bài của bạn đang chờ Admin duyệt.", "success");
        setTimeout(() => { window.location.href = "my-posts.html"; }, 1200);
    } catch (error) {
        console.error(error);
        const message = String(error?.message || "");
        showStatus(message.includes("CLOUDINARY_NOT_CONFIGURED")
            ? "Chưa cấu hình Cloudinary. Mở cloudinary-config.js và điền Cloud name + unsigned upload preset."
            : message.includes("CLOUDINARY_UPLOAD_FAILED")
                ? "Không tải được ảnh lên Cloudinary. Kiểm tra Cloud name, upload preset và preset phải là Unsigned."
                : "Không thể đăng phòng. Hãy kiểm tra Firestore Rules.", "error");
    } finally {
        btnSubmitRoom.disabled = false;
        btnSubmitRoom.innerHTML = '<i class="bi bi-cloud-arrow-up me-1"></i>Đăng phòng lên Firebase';
    }
});

[roomTitleInput, roomTypeSelect, roomAddressInput, roomPriceInput, roomAreaInput, roomMaximumPeopleInput]
    .forEach(input => {
        input.addEventListener("input", updatePreview);
        input.addEventListener("change", updatePreview);
    });

previewImage.addEventListener("error", function () { this.src = DEFAULT_ROOM_IMAGE; });

onAuthStateChanged(auth, user => {
    if (!user) {
        if (window.AppUI) window.AppUI.redirectToLogin("Bạn cần đăng nhập để đăng phòng.");
        else window.location.replace(new URL("../../login.html", import.meta.url).href);
        return;
    }
    currentUser = user;
    if (!ownerNameInput.value.trim()) {
        ownerNameInput.value = user.displayName || (user.email ? user.email.split("@")[0] : "");
    }
});

updatePreview();
renderSelectedImages();
