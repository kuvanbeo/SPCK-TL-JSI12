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
    setDoc,
    deleteDoc,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.15.0/firebase-firestore.js";

const DEFAULT_ROOM_IMAGE =
    "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=80";

let allRooms = [];
let currentRooms = [];
let currentUser = null;

function showUIMessage(message, type = "info") {
    if (window.AppUI) {
        window.AppUI.toast(message, type);
    }
}

function getElement(id) {
    return document.getElementById(id);
}

function escapeHTML(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function removeVietnameseText(value) {
    return String(value ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/Đ/g, "D")
        .toLowerCase();
}

function getSafeImageUrl(imageUrl) {
    if (typeof imageUrl !== "string") {
        return DEFAULT_ROOM_IMAGE;
    }

    const cleanUrl = imageUrl.trim();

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
    const numberPrice = Number(price);

    if (!Number.isFinite(numberPrice)) {
        return "Chưa cập nhật";
    }

    return new Intl.NumberFormat("vi-VN")
        .format(numberPrice) + "đ";
}

function formatDeposit(deposit) {
    const numberDeposit = Number(deposit);

    if (!Number.isFinite(numberDeposit)) {
        return "Chưa cập nhật";
    }

    return numberDeposit + " tháng";
}

function getDistrictName(district) {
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

    return (
        districtNames[district] ||
        district ||
        "Chưa rõ khu vực"
    );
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

function getRoomTimestamp(room) {
    if (
        room.createdAt &&
        typeof room.createdAt.seconds === "number"
    ) {
        return room.createdAt.seconds;
    }

    return 0;
}

function createRoomCard(room) {
    const imageUrl = escapeHTML(
        getSafeImageUrl(room.imageUrl)
    );

    const title = escapeHTML(
        room.title ||
        "Phòng trọ chưa có tên"
    );

    const address = escapeHTML(
        room.address ||
        getDistrictName(room.district)
    );

    const roomId =
        encodeURIComponent(room.id);

    return `
        <div class="col-md-6 room-item">

            <article class="room-card">

                <div class="room-image">

                    <img
                        src="${imageUrl}"
                        alt="${title}"
                        loading="lazy">

                    <span class="room-badge">
                        ${
                            room.status === "rented"
                                ? "Đã cho thuê"
                                : "Đang cho thuê"
                        }
                    </span>

                    <button
                        type="button"
                        class="favorite-button"
                        data-room-id="${roomId}"
                        aria-label="Lưu phòng">

                        <i class="bi bi-heart"></i>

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

                    <a
                        href="room-detail.html?id=${roomId}"
                        class="btn-room-detail btn-view-room">

                        <i class="bi bi-eye me-1"></i>
                        Xem phòng

                    </a>

                </div>

            </article>

        </div>
    `;
}

function displayRooms(rooms) {
    const roomList =
        getElement("room-list");

    const resultText =
        getElement("result-text");

    const emptyResult =
        getElement("empty-result");

    if (!roomList) {
        return;
    }

    currentRooms = [...rooms];

    if (resultText) {
        resultText.innerText =
            "Tìm thấy " +
            rooms.length +
            " phòng phù hợp";
    }

    if (rooms.length === 0) {
        roomList.innerHTML = "";
        roomList.style.display = "none";

        if (emptyResult) {
            emptyResult.style.display = "block";
        }

        return;
    }

    if (emptyResult) {
        emptyResult.style.display = "none";
    }

    roomList.style.display = "flex";

    roomList.innerHTML = rooms
        .map(createRoomCard)
        .join("");

    addFavoriteEvents();
}

function getSelectedAmenities() {
    const selectedAmenities = [];

    document
        .querySelectorAll(".amenity-filter")
        .forEach(function (checkbox) {
            if (checkbox.checked) {
                selectedAmenities.push(
                    checkbox.value
                );
            }
        });

    return selectedAmenities;
}

function roomMatchesPrice(
    room,
    selectedPrice
) {
    const price =
        Number(room.price);

    if (selectedPrice === "all") {
        return true;
    }

    if (!Number.isFinite(price)) {
        return false;
    }

    if (selectedPrice === "under-3") {
        return price < 3000000;
    }

    if (selectedPrice === "3-5") {
        return (
            price >= 3000000 &&
            price <= 5000000
        );
    }

    if (selectedPrice === "5-8") {
        return (
            price > 5000000 &&
            price <= 8000000
        );
    }

    if (selectedPrice === "over-8") {
        return price > 8000000;
    }

    return true;
}

function roomMatchesArea(
    room,
    selectedArea
) {
    const area =
        Number(room.area);

    if (selectedArea === "all") {
        return true;
    }

    if (!Number.isFinite(area)) {
        return false;
    }

    if (selectedArea === "under-20") {
        return area < 20;
    }

    if (selectedArea === "20-30") {
        return (
            area >= 20 &&
            area <= 30
        );
    }

    if (selectedArea === "30-40") {
        return (
            area > 30 &&
            area <= 40
        );
    }

    if (selectedArea === "over-40") {
        return area > 40;
    }

    return true;
}

function showActiveFilters() {
    const activeFilterList =
        getElement("active-filter-list");

    if (!activeFilterList) {
        return;
    }

    const filterNames = [];

    const keywordInput =
        getElement("filter-keyword");

    const districtSelect =
        getElement("filter-district");

    const priceSelect =
        getElement("filter-price");

    const typeSelect =
        getElement("filter-type");

    const areaSelect =
        getElement("filter-area");

    const nearSchoolCheckbox =
        getElement("filter-near-school");

    const freeHoursCheckbox =
        getElement("filter-free-hours");

    const lowDepositCheckbox =
        getElement("filter-low-deposit");

    if (
        keywordInput &&
        keywordInput.value.trim() !== ""
    ) {
        filterNames.push(
            'Từ khóa: "' +
            keywordInput.value.trim() +
            '"'
        );
    }

    [
        districtSelect,
        priceSelect,
        typeSelect,
        areaSelect
    ].forEach(function (select) {
        if (
            select &&
            select.value !== "all"
        ) {
            filterNames.push(
                select.options[
                    select.selectedIndex
                ].text
            );
        }
    });

    if (
        nearSchoolCheckbox &&
        nearSchoolCheckbox.checked
    ) {
        filterNames.push("Gần trường");
    }

    if (
        freeHoursCheckbox &&
        freeHoursCheckbox.checked
    ) {
        filterNames.push(
            "Giờ giấc tự do"
        );
    }

    if (
        lowDepositCheckbox &&
        lowDepositCheckbox.checked
    ) {
        filterNames.push(
            "Cọc tối đa 1 tháng"
        );
    }

    document
        .querySelectorAll(".amenity-filter")
        .forEach(function (checkbox) {
            if (checkbox.checked) {
                filterNames.push(
                    checkbox.parentElement
                        .innerText
                        .trim()
                );
            }
        });

    if (filterNames.length === 0) {
        activeFilterList.innerHTML = `
            <span class="filter-chip">

                <i class="bi bi-house-door"></i>

                Tất cả phòng

            </span>
        `;

        return;
    }

    activeFilterList.innerHTML =
        filterNames
            .map(function (name) {
                return `
                    <span class="filter-chip">

                        <i class="bi bi-check-circle"></i>

                        ${escapeHTML(name)}

                    </span>
                `;
            })
            .join("");
}

function applyFilter() {
    const keywordInput =
        getElement("filter-keyword");

    const districtSelect =
        getElement("filter-district");

    const priceSelect =
        getElement("filter-price");

    const typeSelect =
        getElement("filter-type");

    const areaSelect =
        getElement("filter-area");

    const nearSchoolCheckbox =
        getElement("filter-near-school");

    const freeHoursCheckbox =
        getElement("filter-free-hours");

    const lowDepositCheckbox =
        getElement("filter-low-deposit");

    const keyword =
        removeVietnameseText(
            keywordInput
                ? keywordInput.value.trim()
                : ""
        );

    const selectedDistrict =
        districtSelect
            ? districtSelect.value
            : "all";

    const selectedPrice =
        priceSelect
            ? priceSelect.value
            : "all";

    const selectedType =
        typeSelect
            ? typeSelect.value
            : "all";

    const selectedArea =
        areaSelect
            ? areaSelect.value
            : "all";

    const selectedAmenities =
        getSelectedAmenities();

    let filteredRooms =
        allRooms.filter(function (room) {
            const searchableText =
                removeVietnameseText(
                    [
                        room.title,
                        room.address,
                        getDistrictName(
                            room.district
                        ),
                        room.description
                    ].join(" ")
                );

            const roomAmenities =
                Array.isArray(room.amenities)
                    ? room.amenities
                    : [];

            const keywordMatch =
                keyword === "" ||
                searchableText.includes(
                    keyword
                );

            const districtMatch =
                selectedDistrict === "all" ||
                room.district ===
                selectedDistrict;

            const typeMatch =
                selectedType === "all" ||
                room.type ===
                selectedType;

            const nearSchoolMatch =
                !nearSchoolCheckbox ||
                !nearSchoolCheckbox.checked ||
                room.nearSchool === true;

            const freeHoursMatch =
                !freeHoursCheckbox ||
                !freeHoursCheckbox.checked ||
                room.freeHours === true ||
                roomAmenities.includes(
                    "free-hours"
                );

            const lowDepositMatch =
                !lowDepositCheckbox ||
                !lowDepositCheckbox.checked ||
                Number(room.deposit) <= 1;

            const amenityMatch =
                selectedAmenities.every(
                    function (amenity) {
                        return roomAmenities
                            .includes(amenity);
                    }
                );

            return (
                keywordMatch &&
                districtMatch &&
                roomMatchesPrice(
                    room,
                    selectedPrice
                ) &&
                typeMatch &&
                roomMatchesArea(
                    room,
                    selectedArea
                ) &&
                nearSchoolMatch &&
                freeHoursMatch &&
                lowDepositMatch &&
                amenityMatch
            );
        });

    filteredRooms =
        sortRooms(filteredRooms);

    displayRooms(filteredRooms);
    showActiveFilters();
}

function sortRooms(rooms) {
    const sortRoom =
        getElement("sort-room");

    const sortValue =
        sortRoom
            ? sortRoom.value
            : "default";

    const sortedRooms =
        [...rooms];

    if (sortValue === "price-low") {
        sortedRooms.sort(
            function (roomA, roomB) {
                return (
                    Number(roomA.price) -
                    Number(roomB.price)
                );
            }
        );
    } else if (
        sortValue === "price-high"
    ) {
        sortedRooms.sort(
            function (roomA, roomB) {
                return (
                    Number(roomB.price) -
                    Number(roomA.price)
                );
            }
        );
    } else if (
        sortValue === "area-high"
    ) {
        sortedRooms.sort(
            function (roomA, roomB) {
                return (
                    Number(roomB.area) -
                    Number(roomA.area)
                );
            }
        );
    } else {
        sortedRooms.sort(
            function (roomA, roomB) {
                return (
                    getRoomTimestamp(roomB) -
                    getRoomTimestamp(roomA)
                );
            }
        );
    }

    return sortedRooms;
}

function resetFilter() {
    const keywordInput =
        getElement("filter-keyword");

    const districtSelect =
        getElement("filter-district");

    const priceSelect =
        getElement("filter-price");

    const typeSelect =
        getElement("filter-type");

    const areaSelect =
        getElement("filter-area");

    if (keywordInput) {
        keywordInput.value = "";
    }

    [
        districtSelect,
        priceSelect,
        typeSelect,
        areaSelect
    ].forEach(function (select) {
        if (select) {
            select.value = "all";
        }
    });

    [
        getElement("filter-near-school"),
        getElement("filter-free-hours"),
        getElement("filter-low-deposit")
    ].forEach(function (checkbox) {
        if (checkbox) {
            checkbox.checked = false;
        }
    });

    document
        .querySelectorAll(".amenity-filter")
        .forEach(function (checkbox) {
            checkbox.checked = false;
        });

    const sortRoom =
        getElement("sort-room");

    if (sortRoom) {
        sortRoom.value = "default";
    }

    applyFilter();
}

function getFavoriteReference(
    userId,
    roomId
) {
    return doc(
        db,
        "users",
        userId,
        "favorites",
        roomId
    );
}

async function checkFavoriteRoom(
    userId,
    roomId
) {
    const favoriteSnapshot =
        await getDoc(
            getFavoriteReference(
                userId,
                roomId
            )
        );

    return favoriteSnapshot.exists();
}

async function saveFavoriteRoom(
    userId,
    roomId
) {
    await setDoc(
        getFavoriteReference(
            userId,
            roomId
        ),
        {
            roomId: roomId,
            savedAt: serverTimestamp()
        }
    );
}

async function removeFavoriteRoom(
    userId,
    roomId
) {
    await deleteDoc(
        getFavoriteReference(
            userId,
            roomId
        )
    );
}

function updateFavoriteButton(
    button,
    isFavorite
) {
    const icon =
        button.querySelector("i");

    if (!icon) {
        return;
    }

    if (isFavorite) {
        button.classList.add("active");
        icon.className =
            "bi bi-heart-fill";
        button.setAttribute(
            "aria-label",
            "Bỏ lưu phòng"
        );
    } else {
        button.classList.remove("active");
        icon.className =
            "bi bi-heart";
        button.setAttribute(
            "aria-label",
            "Lưu phòng"
        );
    }
}

async function loadFavoriteButtonState(
    button,
    user
) {
    if (!user) {
        updateFavoriteButton(
            button,
            false
        );

        return;
    }

    const roomId =
        decodeURIComponent(
            button.dataset.roomId || ""
        );

    if (roomId === "") {
        return;
    }

    try {
        const isFavorite =
            await checkFavoriteRoom(
                user.uid,
                roomId
            );

        updateFavoriteButton(
            button,
            isFavorite
        );
    } catch (error) {
        console.error(
            "Không kiểm tra được phòng đã lưu:",
            error
        );
    }
}

function refreshFavoriteButtons() {
    document
        .querySelectorAll(
            ".favorite-button"
        )
        .forEach(function (button) {
            loadFavoriteButtonState(
                button,
                currentUser
            );
        });
}

function addFavoriteEvents() {
    document
        .querySelectorAll(
            ".favorite-button"
        )
        .forEach(function (button) {
            const roomId =
                decodeURIComponent(
                    button.dataset.roomId || ""
                );

            if (roomId === "") {
                return;
            }

            loadFavoriteButtonState(
                button,
                currentUser
            );

            button.addEventListener(
                "click",
                async function () {
                    const user =
                        auth.currentUser ||
                        currentUser;

                    if (!user) {
                        if (window.AppUI) {
                            window.AppUI.redirectToLogin(
                                "Bạn cần đăng nhập để lưu phòng."
                            );
                        } else {
                            window.location.replace("../../login.html");
                        }

                        return;
                    }

                    try {
                        button.disabled = true;

                        const isFavorite =
                            button.classList
                                .contains("active");

                        if (isFavorite) {
                            await removeFavoriteRoom(
                                user.uid,
                                roomId
                            );

                            updateFavoriteButton(
                                button,
                                false
                            );
                        } else {
                            await saveFavoriteRoom(
                                user.uid,
                                roomId
                            );

                            updateFavoriteButton(
                                button,
                                true
                            );
                        }
                    } catch (error) {
                        console.error(error);

                        showUIMessage(
                            "Không thể cập nhật phòng đã lưu. Hãy kiểm tra Firestore Rules.",
                            "error"
                        );
                    } finally {
                        button.disabled = false;
                    }
                }
            );
        });
}

onAuthStateChanged(
    auth,
    function (user) {
        currentUser = user;
        refreshFavoriteButtons();
    }
);

function readDistrictFromUrl() {
    const districtSelect =
        getElement("filter-district");

    if (!districtSelect) {
        return;
    }

    const urlParameters =
        new URLSearchParams(
            window.location.search
        );

    const district =
        urlParameters.get("district");

    if (
        district &&
        Array.from(
            districtSelect.options
        ).some(function (option) {
            return (
                option.value === district
            );
        })
    ) {
        districtSelect.value =
            district;
    }
}

function addFilterEvents() {
    const btnApplyFilter =
        getElement("btn-apply-filter");

    const btnReset =
        getElement("btn-reset");

    const sortRoom =
        getElement("sort-room");

    const keywordInput =
        getElement("filter-keyword");

    if (btnApplyFilter) {
        btnApplyFilter.addEventListener(
            "click",
            applyFilter
        );
    }

    if (btnReset) {
        btnReset.addEventListener(
            "click",
            resetFilter
        );
    }

    if (sortRoom) {
        sortRoom.addEventListener(
            "change",
            applyFilter
        );
    }

    if (keywordInput) {
        keywordInput.addEventListener(
            "keydown",
            function (event) {
                if (event.key === "Enter") {
                    applyFilter();
                }
            }
        );
    }
}

export async function loadRooms() {
    const roomList =
        getElement("room-list");

    if (!roomList) {
        return [];
    }

    try {
        roomList.innerHTML = `
            <div class="col-12 text-center py-5">

                <div
                    class="spinner-border text-secondary mb-3"
                    role="status">
                </div>

                <p class="mb-0 text-secondary">
                    Đang tải danh sách phòng từ Firebase...
                </p>

            </div>
        `;

        const snapshot =
            await getDocs(
                collection(db, "rooms")
            );

        allRooms = [];

        snapshot.forEach(
            function (documentSnapshot) {
                const room =
                    documentSnapshot.data();

                const isApproved =
                    !room.approvalStatus ||
                    room.approvalStatus === "approved";

                const isVisibleStatus =
                    !room.status ||
                    room.status === "active" ||
                    room.status === "available" ||
                    room.status === "rented";

                // Phòng mới pending/rejected không được xuất hiện công khai.
                if (isApproved && isVisibleStatus) {
                    allRooms.push({
                        id: documentSnapshot.id,
                        ...room
                    });
                }
            }
        );

        readDistrictFromUrl();
        applyFilter();

        return allRooms;
    } catch (error) {
        console.error(error);

        roomList.innerHTML = `
            <div class="col-12 text-center text-danger py-5">

                <h3>
                    Không lấy được dữ liệu Firestore
                </h3>

                <p>
                    ${escapeHTML(error.message)}
                </p>

            </div>
        `;

        const resultText =
            getElement("result-text");

        if (resultText) {
            resultText.innerText =
                "Không tải được danh sách phòng";
        }

        return [];
    }
}

export function getLoadedRooms() {
    return [...allRooms];
}

export function getCurrentRooms() {
    return [...currentRooms];
}

addFilterEvents();

if (getElement("room-list")) {
    loadRooms();
}
