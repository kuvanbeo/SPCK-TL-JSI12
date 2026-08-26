import {
    auth,
    db
} from "../../firebase-config.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-auth.js";

import {
    collection,
    getDocs,
    doc,
    getDoc,
    deleteDoc
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";


const DEFAULT_ROOM_IMAGE =
    "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=80";

const favoriteRoomList =
    document.getElementById(
        "favorite-room-list"
    );

const favoriteEmpty =
    document.getElementById(
        "favorite-empty"
    );

const favoriteCount =
    document.getElementById(
        "favorite-count"
    );

let currentUser = null;

function showUIMessage(message, type = "info") {
    if (window.AppUI) {
        window.AppUI.toast(message, type);
    }
}
let favoriteRooms = [];


function escapeHTML(value) {

    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");

}


function getSafeImageUrl(imageUrl) {

    if (typeof imageUrl !== "string") {
        return DEFAULT_ROOM_IMAGE;
    }

    const cleanUrl =
        imageUrl.trim();

    if (
        cleanUrl.startsWith("https://") ||
        cleanUrl.startsWith("http://")
    ) {
        return cleanUrl;
    }

    return DEFAULT_ROOM_IMAGE;

}


function getSafePhone(phone) {

    return String(phone ?? "")
        .replace(/[^\d+]/g, "");

}


function formatPrice(price) {

    const numberPrice =
        Number(price);

    if (!Number.isFinite(numberPrice)) {
        return "Chưa cập nhật";
    }

    return new Intl.NumberFormat(
        "vi-VN"
    ).format(numberPrice) + "đ";

}


function getAmenityInformation(amenity) {

    const amenityInformation = {

        wifi: {
            name: "Wifi",
            icon: "bi-wifi"
        },

        aircon: {
            name: "Máy lạnh",
            icon: "bi-snow"
        },

        parking: {
            name: "Giữ xe",
            icon: "bi-bicycle"
        },

        "private-toilet": {
            name: "WC riêng",
            icon: "bi-door-closed"
        },

        furniture: {
            name: "Nội thất",
            icon: "bi-lamp"
        },

        "free-hours": {
            name: "Giờ tự do",
            icon: "bi-clock"
        }

    };

    return amenityInformation[amenity] || {
        name: amenity,
        icon: "bi-check-circle"
    };

}


function createAmenities(amenities) {

    if (
        !Array.isArray(amenities) ||
        amenities.length === 0
    ) {
        return `
            <span class="amenity-item">

                <i class="bi bi-info-circle"></i>

                Chưa cập nhật tiện nghi

            </span>
        `;
    }

    return amenities
        .map(function (amenity) {

            const information =
                getAmenityInformation(amenity);

            return `
                <span class="amenity-item">

                    <i class="bi ${information.icon}"></i>

                    ${escapeHTML(information.name)}

                </span>
            `;

        })
        .join("");

}


function createFavoriteCard(room) {

    const roomId =
        encodeURIComponent(room.id);

    const imageUrl =
        escapeHTML(
            getSafeImageUrl(room.imageUrl)
        );

    const title =
        escapeHTML(
            room.title ||
            "Phòng trọ chưa có tên"
        );

    const address =
        escapeHTML(
            room.address ||
            "Chưa cập nhật địa chỉ"
        );

    const phone =
        getSafePhone(room.phone);

    const contactHref =
        phone !== ""
            ? "tel:" + phone
            : "#";

    const contactText =
        phone !== ""
            ? "Liên hệ"
            : "Chưa có SĐT";

    return `
        <div
            class="col-lg-4 col-md-6"
            data-favorite-room-id="${roomId}">

            <article class="room-card">

                <div class="room-image">

                    <img
                        src="${imageUrl}"
                        alt="${title}"
                        loading="lazy">

                    <span class="room-badge">
                        Đã lưu
                    </span>

                    <button
                        type="button"
                        class="remove-favorite-button"
                        data-room-id="${roomId}"
                        aria-label="Bỏ lưu">

                        <i class="bi bi-heart-fill"></i>

                    </button>

                </div>

                <div class="room-content">

                    <div class="room-price-row">

                        <div class="room-price">

                            ${formatPrice(room.price)}

                            <span>
                                / tháng
                            </span>

                        </div>

                        <span class="room-area">
                            ${escapeHTML(room.area || 0)}m²
                        </span>

                    </div>

                    <h3 class="room-title">
                        ${title}
                    </h3>

                    <div class="room-address">

                        <i class="bi bi-geo-alt-fill"></i>

                        <span>
                            ${address}
                        </span>

                    </div>

                    <div class="amenity-list">
                        ${createAmenities(room.amenities)}
                    </div>

                    <div class="room-footer">

                        <a
                            href="room-detail.html?id=${roomId}"
                            class="btn-view-room">

                            Xem chi tiết

                        </a>

                        <a
                            href="${contactHref}"
                            class="btn-contact-room">

                            ${contactText}

                        </a>

                    </div>

                </div>

            </article>

        </div>
    `;

}


function displayFavoriteRooms() {

    if (
        !favoriteRoomList ||
        !favoriteEmpty ||
        !favoriteCount
    ) {
        return;
    }

    favoriteCount.innerText =
        "Bạn đã lưu " +
        favoriteRooms.length +
        " phòng";

    if (favoriteRooms.length === 0) {

        favoriteRoomList.innerHTML = "";
        favoriteRoomList.style.display =
            "none";

        favoriteEmpty.style.display =
            "block";

        return;
    }

    favoriteEmpty.style.display =
        "none";

    favoriteRoomList.style.display =
        "flex";

    favoriteRoomList.innerHTML =
        favoriteRooms
            .map(createFavoriteCard)
            .join("");

    addRemoveFavoriteEvents();

}


async function removeFavorite(roomId) {

    if (!currentUser) {
        return;
    }

    const favoriteReference =
        doc(
            db,
            "users",
            currentUser.uid,
            "favorites",
            roomId
        );

    await deleteDoc(favoriteReference);

    favoriteRooms =
        favoriteRooms.filter(
            function (room) {
                return room.id !== roomId;
            }
        );

    displayFavoriteRooms();

}


function addRemoveFavoriteEvents() {

    const removeButtons =
        document.querySelectorAll(
            ".remove-favorite-button"
        );

    removeButtons.forEach(
        function (button) {

            button.addEventListener(
                "click",
                async function () {

                    const roomId =
                        decodeURIComponent(
                            button.dataset.roomId ||
                            ""
                        );

                    const confirmRemove = window.AppUI
                        ? await window.AppUI.confirm({
                            title: "Bỏ lưu phòng?",
                            message: "Phòng này sẽ được xóa khỏi danh sách yêu thích của bạn.",
                            confirmText: "Bỏ lưu",
                            cancelText: "Giữ lại",
                            danger: true
                        })
                        : false;

                    if (!confirmRemove) {
                        return;
                    }

                    try {

                        button.disabled = true;

                        await removeFavorite(
                            roomId
                        );

                    } catch (error) {

                        console.log(error);

                        showUIMessage(
                            "Không thể bỏ lưu phòng.",
                            "error"
                        );

                        button.disabled = false;

                    }

                }
            );

        }
    );

}


async function loadFavoriteRooms(user) {

    if (
        !favoriteRoomList ||
        !favoriteEmpty ||
        !favoriteCount
    ) {
        return;
    }

    try {

        favoriteRoomList.innerHTML = `
            <div class="col-12 text-center py-5">

                <div
                    class="spinner-border text-secondary mb-3">
                </div>

                <p class="text-secondary">
                    Đang tải phòng đã lưu...
                </p>

            </div>
        `;

        const favoritesReference =
            collection(
                db,
                "users",
                user.uid,
                "favorites"
            );

        const favoritesSnapshot =
            await getDocs(
                favoritesReference
            );

        favoriteRooms = [];

        const favoriteRoomPromises = [];

        favoritesSnapshot.forEach(
            function (favoriteDocument) {

                const favoriteData =
                    favoriteDocument.data();

                const roomId =
                    favoriteData.roomId ||
                    favoriteDocument.id;

                const roomPromise =
                    getDoc(
                        doc(
                            db,
                            "rooms",
                            roomId
                        )
                    );

                favoriteRoomPromises.push(
                    roomPromise
                );

            }
        );

        const roomSnapshots =
            await Promise.all(
                favoriteRoomPromises
            );

        roomSnapshots.forEach(
            function (roomSnapshot) {

                if (roomSnapshot.exists()) {
                    const roomData = roomSnapshot.data();
                    const isApproved =
                        !roomData.approvalStatus ||
                        roomData.approvalStatus === "approved";

                    if (isApproved) {
                        favoriteRooms.push({
                            id: roomSnapshot.id,
                            ...roomData
                        });
                    }
                }

            }
        );

        displayFavoriteRooms();

    } catch (error) {

        console.log(error);

        favoriteRoomList.innerHTML = `
            <div class="col-12 text-center text-danger py-5">

                <h3>
                    Không tải được phòng đã lưu
                </h3>

                <p>
                    ${escapeHTML(error.message)}
                </p>

            </div>
        `;

        favoriteCount.innerText =
            "Không tải được danh sách";

    }

}


onAuthStateChanged(
    auth,
    function (user) {

        if (!user) {

            if (window.AppUI) {
                window.AppUI.redirectToLogin(
                    "Bạn cần đăng nhập để xem phòng đã lưu."
                );
            } else {
                window.location.replace("../../login.html");
            }

            return;
        }

        currentUser = user;

        loadFavoriteRooms(user);

    }
);
