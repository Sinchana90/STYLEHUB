(function (window) {
    const hostname = window.location.hostname;
    const isLocalNetworkHost =
        hostname === "localhost" ||
        hostname === "127.0.0.1" ||
        hostname.endsWith(".local") ||
        !hostname.includes(".") ||
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.)/.test(hostname);
    const API_ORIGIN = isLocalNetworkHost
        ? `http://${hostname}:5000`
        : "https://stylehub-backend-fg8b.onrender.com";
    window.STYLEHUB_API_ORIGIN = API_ORIGIN;
    const API_BASE = `${API_ORIGIN}/api`;

    function getToken() {
        return localStorage.getItem("stylehubToken") || "";
    }

    function getUser() {
        try {
            const raw = localStorage.getItem("stylehubUser");
            return raw ? JSON.parse(raw) : null;
        } catch (err) {
            return null;
        }
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (char) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            }[char];
        });
    }

    function formatCurrency(amount) {
        return Number(amount || 0).toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 2
        });
    }

    function logout() {
        localStorage.removeItem("stylehubToken");
        localStorage.removeItem("stylehubUser");
        window.location.href = "login.html";
    }

    function showToast(message, type = "info") {
        let container = document.getElementById("admin-toast-container");
        if (!container) {
            container = document.createElement("div");
            container.id = "admin-toast-container";
            container.className = "admin-toast-container";
            document.body.appendChild(container);
        }
        const toast = document.createElement("div");
        toast.className = `admin-toast admin-toast-${type}`;
        toast.textContent = message;
        container.appendChild(toast);
        requestAnimationFrame(() => toast.classList.add("show"));
        setTimeout(() => {
            toast.classList.remove("show");
            setTimeout(() => toast.remove(), 250);
        }, 3200);
    }

    async function ensureAdminAuth() {
        const token = getToken();
        if (!token) {
            window.location.href = "login.html?redirect=" + encodeURIComponent(window.location.pathname.split("/").pop() || "admin-dashboard.html");
            return null;
        }

        try {
            const res = await fetch(`${API_BASE}/auth/me`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (!res.ok) {
                logout();
                return null;
            }
            const data = await res.json();
            if (!data.user || data.user.role !== "admin") {
                alert("Admin access required.");
                window.location.href = "index.html";
                return null;
            }
            localStorage.setItem("stylehubUser", JSON.stringify(data.user));
            return data.user;
        } catch (err) {
            return getUser();
        }
    }

    function renderAdminHeader() {
        const mount = document.getElementById("admin-header-mount");
        if (!mount) return;
        const active = mount.dataset.active || "";

        const links = [
            { key: "dashboard", href: "admin-dashboard.html", label: "Dashboard" },
            { key: "orders", href: "admin-orders.html", label: "Orders" },
            { key: "products", href: "admin-products.html", label: "Products & Inventory" },
            { key: "marketing", href: "admin-marketing.html", label: "Coupons & Banners" },
            { key: "customers", href: "admin-customers.html", label: "Customers" },
            { key: "reports", href: "admin-reports.html", label: "Reports & Reviews" }
        ];

        mount.innerHTML = `
            <header class="admin-header admin-header-nav">
                <div class="admin-brand-wrap">
                    <a href="admin-dashboard.html" style="text-decoration:none;">
                        <h1>STYLEHUB <span>ADMIN</span></h1>
                    </a>
                </div>
                <nav class="admin-top-nav" aria-label="Admin navigation">
                    ${links.map(l => `
                        <a href="${l.href}" class="${active === l.key ? "active" : ""}">${l.label}</a>
                    `).join("")}
                </nav>
                <div class="admin-header-actions">
                    <a href="index.html" class="admin-store-link">View Store</a>
                    <button type="button" id="admin-logout-btn" class="admin-logout-btn">Logout</button>
                </div>
            </header>
        `;

        const logoutBtn = document.getElementById("admin-logout-btn");
        if (logoutBtn) logoutBtn.addEventListener("click", logout);
    }

    async function adminFetch(endpoint, options = {}) {
        const token = getToken();
        const headers = {
            ...(options.headers || {}),
            Authorization: `Bearer ${token}`
        };
        if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
            headers["Content-Type"] = "application/json";
        }
        const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
        const data = await res.json().catch(() => ({}));
        if (res.status === 401 || res.status === 403) {
            showToast(data.message || "Admin authorization required.", "error");
            throw new Error(data.message || "Unauthorized");
        }
        if (!res.ok) {
            throw new Error(data.message || "Request failed");
        }
        return data;
    }

    document.addEventListener("DOMContentLoaded", () => {
        renderAdminHeader();
        ensureAdminAuth();
    });

    window.AdminCommon = {
        API_BASE,
        getToken,
        getUser,
        escapeHTML,
        formatCurrency,
        logout,
        showToast,
        ensureAdminAuth,
        adminFetch
    };
})(window);
