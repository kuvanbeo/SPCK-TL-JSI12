import { CLOUDINARY_CLOUD_NAME, CLOUDINARY_UPLOAD_PRESET } from "./cloudinary-config.js";

function assertCloudinaryConfigured() {
    if (!CLOUDINARY_CLOUD_NAME || CLOUDINARY_CLOUD_NAME.startsWith("DIEN_")) {
        throw new Error("CLOUDINARY_NOT_CONFIGURED: Chua dien CLOUDINARY_CLOUD_NAME trong cloudinary-config.js");
    }
    if (!CLOUDINARY_UPLOAD_PRESET || CLOUDINARY_UPLOAD_PRESET.startsWith("DIEN_")) {
        throw new Error("CLOUDINARY_NOT_CONFIGURED: Chua dien CLOUDINARY_UPLOAD_PRESET trong cloudinary-config.js");
    }
}

export async function uploadImageToCloudinary(file, options = {}) {
    assertCloudinaryConfigured();
    if (!file || !file.type?.startsWith("image/")) {
        throw new Error("CLOUDINARY_INVALID_FILE: File khong phai anh.");
    }

    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

    if (options.tags?.length) {
        formData.append("tags", options.tags.join(","));
    }

    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(CLOUDINARY_CLOUD_NAME)}/image/upload`;
    const response = await fetch(endpoint, { method: "POST", body: formData });
    const data = await response.json().catch(() => ({}));

    if (!response.ok || !data.secure_url) {
        const message = data?.error?.message || `HTTP ${response.status}`;
        throw new Error(`CLOUDINARY_UPLOAD_FAILED: ${message}`);
    }

    return {
        url: data.secure_url,
        publicId: data.public_id || "",
        width: data.width || 0,
        height: data.height || 0,
        format: data.format || ""
    };
}
