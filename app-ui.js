(function () {
    "use strict";

    const currentScriptUrl =
        document.currentScript && document.currentScript.src
            ? document.currentScript.src
            : window.location.href;

    const projectRootUrl = new URL(".", currentScriptUrl);
    const loginPageUrl = new URL("login.html", projectRootUrl);
    const flashStorageKey = "trode-ui-flash";

    function ensureStyles() {
        if (document.getElementById("trode-ui-styles")) return;

        const style = document.createElement("style");
        style.id = "trode-ui-styles";
        style.textContent = `
            .trode-toast-host {
                position: fixed;
                top: 18px;
                right: 18px;
                z-index: 20000;
                width: min(390px, calc(100vw - 28px));
                display: grid;
                gap: 10px;
                pointer-events: none;
            }

            .trode-toast {
                display: grid;
                grid-template-columns: 38px 1fr auto;
                gap: 11px;
                align-items: center;
                padding: 13px 14px;
                border: 1px solid #e4e8eb;
                border-left: 4px solid #14566d;
                border-radius: 12px;
                background: #ffffff;
                color: #20262d;
                box-shadow: 0 16px 45px rgba(12, 59, 77, 0.18);
                font-family: "Be Vietnam Pro", Arial, sans-serif;
                transform: translateY(-12px);
                opacity: 0;
                transition: opacity .2s ease, transform .2s ease;
                pointer-events: auto;
            }

            .trode-toast.show {
                transform: translateY(0);
                opacity: 1;
            }

            .trode-toast.success { border-left-color: #198754; }
            .trode-toast.error { border-left-color: #dc3545; }
            .trode-toast.warning { border-left-color: #ff7849; }

            .trode-toast-icon {
                width: 38px;
                height: 38px;
                display: grid;
                place-items: center;
                border-radius: 10px;
                background: rgba(20, 86, 109, .09);
                color: #14566d;
                font-size: 18px;
                font-weight: 800;
            }

            .trode-toast.success .trode-toast-icon {
                background: rgba(25, 135, 84, .1);
                color: #198754;
            }

            .trode-toast.error .trode-toast-icon {
                background: rgba(220, 53, 69, .1);
                color: #dc3545;
            }

            .trode-toast.warning .trode-toast-icon {
                background: rgba(255, 120, 73, .12);
                color: #ed6537;
            }

            .trode-toast-message {
                font-size: 12px;
                line-height: 1.65;
                font-weight: 600;
                overflow-wrap: anywhere;
            }

            .trode-toast-close {
                width: 30px;
                height: 30px;
                border: 0;
                border-radius: 8px;
                background: transparent;
                color: #6b7280;
                cursor: pointer;
                font-size: 18px;
            }

            .trode-toast-close:hover { background: #f2f5f6; }

            .trode-modal-backdrop {
                position: fixed;
                inset: 0;
                z-index: 21000;
                display: grid;
                place-items: center;
                padding: 18px;
                background: rgba(8, 43, 56, .58);
                backdrop-filter: blur(5px);
                opacity: 0;
                transition: opacity .18s ease;
            }

            .trode-modal-backdrop.show { opacity: 1; }

            .trode-confirm-box {
                width: min(450px, 100%);
                padding: 24px;
                border-radius: 16px;
                background: #ffffff;
                box-shadow: 0 24px 70px rgba(0, 0, 0, .24);
                font-family: "Be Vietnam Pro", Arial, sans-serif;
                transform: scale(.96) translateY(8px);
                transition: transform .18s ease;
            }

            .trode-modal-backdrop.show .trode-confirm-box {
                transform: scale(1) translateY(0);
            }

            .trode-confirm-icon {
                width: 52px;
                height: 52px;
                display: grid;
                place-items: center;
                margin-bottom: 15px;
                border-radius: 14px;
                background: rgba(255, 120, 73, .12);
                color: #ed6537;
                font-size: 24px;
                font-weight: 800;
            }

            .trode-confirm-box.danger .trode-confirm-icon {
                background: rgba(220, 53, 69, .1);
                color: #dc3545;
            }

            .trode-confirm-title {
                margin: 0 0 9px;
                color: #20262d;
                font-size: 20px;
                line-height: 1.4;
                font-weight: 800;
            }

            .trode-confirm-message {
                margin: 0;
                color: #6b7280;
                font-size: 12px;
                line-height: 1.75;
                white-space: pre-line;
            }

            .trode-confirm-actions {
                display: flex;
                justify-content: flex-end;
                gap: 9px;
                margin-top: 22px;
            }

            .trode-confirm-button {
                min-width: 105px;
                padding: 10px 15px;
                border-radius: 9px;
                font: 700 12px "Be Vietnam Pro", Arial, sans-serif;
                cursor: pointer;
                transition: transform .18s ease, background .18s ease;
            }

            .trode-confirm-button:hover { transform: translateY(-2px); }

            .trode-confirm-cancel {
                border: 1px solid #dce3e6;
                background: #ffffff;
                color: #4b5563;
            }

            .trode-confirm-accept {
                border: 1px solid #14566d;
                background: #14566d;
                color: #ffffff;
            }

            .trode-confirm-box.danger .trode-confirm-accept {
                border-color: #dc3545;
                background: #dc3545;
            }

            @media (max-width: 520px) {
                .trode-toast-host {
                    top: 12px;
                    right: 12px;
                    left: 12px;
                    width: auto;
                }

                .trode-confirm-actions { flex-direction: column-reverse; }
                .trode-confirm-button { width: 100%; }
            }
        `;
        document.head.appendChild(style);
    }

    function ensureToastHost() {
        ensureStyles();

        let host = document.getElementById("trode-toast-host");
        if (!host) {
            host = document.createElement("div");
            host.id = "trode-toast-host";
            host.className = "trode-toast-host";
            host.setAttribute("aria-live", "polite");
            host.setAttribute("aria-atomic", "true");
            document.body.appendChild(host);
        }
        return host;
    }

    function getToastIcon(type) {
        if (type === "success") return "✓";
        if (type === "error") return "!";
        if (type === "warning") return "!";
        return "i";
    }

    function toast(message, type = "info", duration = 3600) {
        const safeMessage = String(message || "").trim();
        if (!safeMessage) return;

        const show = function () {
            const host = ensureToastHost();
            const item = document.createElement("div");
            item.className = `trode-toast ${type}`;
            item.setAttribute("role", type === "error" ? "alert" : "status");

            const icon = document.createElement("div");
            icon.className = "trode-toast-icon";
            icon.textContent = getToastIcon(type);

            const text = document.createElement("div");
            text.className = "trode-toast-message";
            text.textContent = safeMessage;

            const closeButton = document.createElement("button");
            closeButton.type = "button";
            closeButton.className = "trode-toast-close";
            closeButton.setAttribute("aria-label", "Đóng thông báo");
            closeButton.textContent = "×";

            item.append(icon, text, closeButton);
            host.appendChild(item);

            const remove = function () {
                item.classList.remove("show");
                setTimeout(() => item.remove(), 220);
            };

            closeButton.addEventListener("click", remove);
            requestAnimationFrame(() => item.classList.add("show"));

            if (duration > 0) {
                setTimeout(remove, duration);
            }
        };

        if (document.body) show();
        else document.addEventListener("DOMContentLoaded", show, { once: true });
    }

    function confirmAction(options = {}) {
        const settings = {
            title: options.title || "Xác nhận thao tác",
            message: options.message || "Bạn có chắc muốn tiếp tục?",
            confirmText: options.confirmText || "Đồng ý",
            cancelText: options.cancelText || "Hủy",
            danger: Boolean(options.danger)
        };

        return new Promise(function (resolve) {
            const render = function () {
                ensureStyles();

                const backdrop = document.createElement("div");
                backdrop.className = "trode-modal-backdrop";
                backdrop.setAttribute("role", "presentation");

                const box = document.createElement("section");
                box.className = `trode-confirm-box${settings.danger ? " danger" : ""}`;
                box.setAttribute("role", "dialog");
                box.setAttribute("aria-modal", "true");
                box.setAttribute("aria-labelledby", "trode-confirm-title");

                const icon = document.createElement("div");
                icon.className = "trode-confirm-icon";
                icon.textContent = settings.danger ? "!" : "?";

                const title = document.createElement("h2");
                title.id = "trode-confirm-title";
                title.className = "trode-confirm-title";
                title.textContent = settings.title;

                const message = document.createElement("p");
                message.className = "trode-confirm-message";
                message.textContent = settings.message;

                const actions = document.createElement("div");
                actions.className = "trode-confirm-actions";

                const cancelButton = document.createElement("button");
                cancelButton.type = "button";
                cancelButton.className = "trode-confirm-button trode-confirm-cancel";
                cancelButton.textContent = settings.cancelText;

                const acceptButton = document.createElement("button");
                acceptButton.type = "button";
                acceptButton.className = "trode-confirm-button trode-confirm-accept";
                acceptButton.textContent = settings.confirmText;

                actions.append(cancelButton, acceptButton);
                box.append(icon, title, message, actions);
                backdrop.appendChild(box);
                document.body.appendChild(backdrop);

                const finish = function (value) {
                    document.removeEventListener("keydown", onKeyDown);
                    backdrop.classList.remove("show");
                    setTimeout(() => backdrop.remove(), 190);
                    resolve(value);
                };

                const onKeyDown = function (event) {
                    if (event.key === "Escape") finish(false);
                };

                cancelButton.addEventListener("click", () => finish(false));
                acceptButton.addEventListener("click", () => finish(true));
                backdrop.addEventListener("click", function (event) {
                    if (event.target === backdrop) finish(false);
                });
                document.addEventListener("keydown", onKeyDown);

                requestAnimationFrame(() => backdrop.classList.add("show"));
                acceptButton.focus();
            };

            if (document.body) render();
            else document.addEventListener("DOMContentLoaded", render, { once: true });
        });
    }

    function setFlash(message, type = "info") {
        sessionStorage.setItem(
            flashStorageKey,
            JSON.stringify({ message: String(message || ""), type })
        );
    }

    function showStoredFlash() {
        const raw = sessionStorage.getItem(flashStorageKey);
        if (!raw) return;

        sessionStorage.removeItem(flashStorageKey);

        try {
            const data = JSON.parse(raw);
            toast(data.message, data.type || "info", 4600);
        } catch (error) {
            console.warn("Không đọc được thông báo UI:", error);
        }
    }

    function redirectToLogin(message = "Bạn cần đăng nhập để tiếp tục.") {
        setFlash(message, "warning");

        const target = new URL(loginPageUrl.href);
        target.searchParams.set("redirect", window.location.href);
        window.location.replace(target.href);
    }

    window.AppUI = Object.freeze({
        toast,
        confirm: confirmAction,
        setFlash,
        redirectToLogin,
        projectRootUrl: projectRootUrl.href,
        loginPageUrl: loginPageUrl.href
    });

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", showStoredFlash, { once: true });
    } else {
        showStoredFlash();
    }
})();
