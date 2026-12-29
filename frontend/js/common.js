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
    const CART_KEY = "stylehubCart";
    const WISHLIST_KEY = "stylehubWishlist";
    const TOKEN_KEY = "stylehubToken";
    const USER_KEY = "stylehubUser";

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

    function formatPrice(price) {
        return `₹${Number(price || 0).toLocaleString("en-IN")}`;
    }

    function getToken() {
        return localStorage.getItem(TOKEN_KEY) || "";
    }

    function getUser() {
        try {
            const raw = localStorage.getItem(USER_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (err) {
            return null;
        }
    }

    function setUser(user) {
        if (user) {
            localStorage.setItem(USER_KEY, JSON.stringify(user));
        }
    }

    function isAdmin() {
        const user = getUser();
        return Boolean(user && user.role === "admin");
    }

    function logout(redirectUrl = "index.html") {
        localStorage.removeItem(USER_KEY);
        localStorage.removeItem(TOKEN_KEY);
        window.location.href = redirectUrl;
    }

    // ==============================
    // TOAST NOTIFICATIONS
    // ==============================
    function ensureToastContainer() {
        let container = document.getElementById("sh-toast-container");
        if (!container) {
            container = document.createElement("div");
            container.id = "sh-toast-container";
            container.className = "sh-toast-container";
            document.body.appendChild(container);
        }
        return container;
    }

    function showToast(message, type = "info") {
        const container = ensureToastContainer();
        const toast = document.createElement("div");
        toast.className = `sh-toast sh-toast-${type}`;
        toast.setAttribute("role", "status");
        toast.textContent = message;
        container.appendChild(toast);

        requestAnimationFrame(() => toast.classList.add("show"));

        setTimeout(() => {
            toast.classList.remove("show");
            setTimeout(() => toast.remove(), 250);
        }, 3200);
    }

    // ==============================
    // CART HELPERS
    // ==============================
    function getCart() {
        try {
            const parsed = JSON.parse(localStorage.getItem(CART_KEY));
            return Array.isArray(parsed) ? parsed : [];
        } catch (err) {
            return [];
        }
    }

    function saveCart(cart) {
        localStorage.setItem(CART_KEY, JSON.stringify(cart));
        updateCartBadge();
    }

    function getCartCount() {
        return getCart().reduce((sum, item) => sum + (Number(item.quantity) || 1), 0);
    }

    function updateCartBadge() {
        const count = getCartCount();
        document.querySelectorAll(".cart-badge").forEach(badge => {
            badge.textContent = count;
            badge.style.display = count > 0 ? "inline-flex" : "none";
        });
    }

    function addToCart(product, size, quantity = 1) {
        const cart = getCart();
        const pid = product._id || product.productId;
        const chosenSize = size || "M";
        const qty = Math.max(1, Math.min(10, Number(quantity) || 1));

        const existing = cart.find(
            item => item.productId === pid && item.size === chosenSize
        );

        if (existing) {
            existing.quantity = Math.min(10, (Number(existing.quantity) || 1) + qty);
        } else {
            cart.push({
                productId: pid,
                name: product.name,
                price: Number(product.price) || 0,
                image: product.image || "",
                category: product.category || "",
                collection: product.productCollection || product.collection || "",
                size: chosenSize,
                quantity: qty
            });
        }

        saveCart(cart);
        return cart;
    }

    // ==============================
    // WISHLIST HELPERS
    // ==============================
    function getWishlist() {
        try {
            const parsed = JSON.parse(localStorage.getItem(WISHLIST_KEY));
            return Array.isArray(parsed) ? parsed : [];
        } catch (err) {
            return [];
        }
    }

    function saveWishlist(items) {
        localStorage.setItem(WISHLIST_KEY, JSON.stringify(items));
        updateWishlistBadge();
    }

    function isInWishlist(productId) {
        return getWishlist().some(item => (item._id || item.productId || item.id) === productId);
    }

    function updateWishlistBadge() {
        const count = getWishlist().length;
        document.querySelectorAll(".wishlist-badge").forEach(badge => {
            badge.textContent = count;
            badge.style.display = count > 0 ? "inline-flex" : "none";
        });
    }

    async function syncWishlistFromServer() {
        const token = getToken();
        if (!token) return getWishlist();
        try {
            const res = await fetch(`${API_BASE}/auth/wishlist`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (!res.ok) return getWishlist();
            const serverItems = await res.json();
            if (Array.isArray(serverItems)) {
                saveWishlist(serverItems);
                return serverItems;
            }
        } catch (err) {
            // Fall back to localStorage silently
        }
        return getWishlist();
    }

    async function toggleWishlist(product) {
        const pid = product._id || product.productId || product.id;
        if (!pid) return false;

        let list = getWishlist();
        const exists = list.some(item => (item._id || item.productId || item.id) === pid);
        const token = getToken();

        if (exists) {
            list = list.filter(item => (item._id || item.productId || item.id) !== pid);
            saveWishlist(list);
            if (token) {
                fetch(`${API_BASE}/auth/wishlist/${pid}`, {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${token}` }
                }).catch(() => {});
            }
            showToast("Removed from wishlist", "info");
            return false;
        } else {
            const normalized = {
                _id: pid,
                name: product.name,
                price: Number(product.price) || 0,
                image: product.image || "",
                category: product.category || "",
                productCollection: product.productCollection || product.collection || ""
            };
            list.push(normalized);
            saveWishlist(list);
            if (token) {
                fetch(`${API_BASE}/auth/wishlist/${pid}`, {
                    method: "POST",
                    headers: { Authorization: `Bearer ${token}` }
                }).catch(() => {});
            }
            showToast("Added to wishlist!", "success");
            return true;
        }
    }

    // ==============================
    // SHARED HEADER & FOOTER CHROME
    // ==============================
    function renderSharedHeader() {
        const mount = document.getElementById("sh-header");
        if (!mount) return;

        const active = mount.dataset.active || "";
        const params = new URLSearchParams(window.location.search);
        const col = params.get("collection") || "";

        const isActive = (key) => {
            if (active === "shop") {
                if (key === "men" && col === "Men") return "active";
                if (key === "women" && col === "Women") return "active";
                if (key === "shop" && !col) return "active";
                return "";
            }
            return active === key ? "active" : "";
        };

        mount.innerHTML = `
            <div class="top-bar">
                <div class="announcement">
                    <span>Free Shipping on Orders Above ₹2,000 &nbsp;|&nbsp; New Season Arrivals Now Live</span>
                </div>
                <div class="top-socials">
                    <a href="about.html" aria-label="About STYLEHUB" title="About STYLEHUB">About</a>
                    <a href="faq.html" aria-label="Help and FAQ" title="Help &amp; FAQ">Help</a>
                </div>
            </div>
            <header class="site-header">
                <div class="logo">
                    <a href="index.html">
                        <svg width="34" height="24" viewBox="0 0 36 24" fill="none" stroke="#8c5a74" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M18 6a3 3 0 1 0-3-3"/>
                            <path d="M18 6v2l14 10a2 2 0 0 1-1.2 3.5H5.2A2 2 0 0 1 4 18L18 8z"/>
                        </svg>
                        <span>STYLEHUB</span>
                    </a>
                </div>
                <nav aria-label="Main navigation">
                    <a href="index.html" class="${isActive("home")}">Home</a>
                    <a href="shop.html" class="${isActive("shop")}">Shop</a>
                    <a href="shop.html?collection=Men" class="${isActive("men")}">Men</a>
                    <a href="shop.html?collection=Women" class="${isActive("women")}">Women</a>
                    <a href="index.html#collections" class="${isActive("collections")}">Collections</a>
                    <a href="about.html" class="${isActive("about")}">About</a>
                    <a href="contact.html" class="${isActive("contact")}">Contact</a>
                </nav>
                <div class="nav-icons">
                    <button type="button" class="nav-search-toggle" aria-label="Search products" title="Search">🔍</button>
                    <a href="wishlist.html" title="Wishlist" aria-label="Wishlist" class="nav-icon-link">
                        ♡
                        <span class="wishlist-badge" style="display:none;">0</span>
                    </a>
                    <a href="cart.html" title="Shopping Cart" aria-label="Shopping Cart" class="cart-icon nav-icon-link">
                        🛒
                        <span class="cart-badge" style="display:none;">0</span>
                    </a>
                    <div class="auth-links">
                        <a href="login.html" class="nav-login">Login</a>
                        <a href="signup.html" class="nav-signup">Sign Up</a>
                    </div>
                </div>
            </header>
            <div class="sh-search-bar" id="sh-search-bar" hidden>
                <form id="sh-global-search-form" class="sh-search-form">
                    <input type="text" id="sh-global-search-input" placeholder="Search shirts, dresses, jackets..." aria-label="Search products">
                    <button type="submit">Search</button>
                    <button type="button" class="sh-search-close" aria-label="Close search">✕</button>
                </form>
            </div>
        `;
    }

    function renderSharedFooter() {
        const mount = document.getElementById("sh-footer");
        if (!mount) return;

        mount.innerHTML = `
            <footer class="site-footer">
                <div class="footer-col brand">
                    <div class="footer-logo">
                        <svg width="32" height="22" viewBox="0 0 36 24" fill="none" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                            <path d="M18 6a3 3 0 1 0-3-3"/>
                            <path d="M18 6v2l14 10a2 2 0 0 1-1.2 3.5H5.2A2 2 0 0 1 4 18L18 8z"/>
                        </svg>
                        <span>STYLEHUB</span>
                    </div>
                    <p>Fashion is about expressing yourself with confidence and grace.</p>
                    <p>Support: <a href="mailto:support@stylehub.com">support@stylehub.com</a></p>
                </div>

                <div class="footer-col links">
                    <h4>Shop</h4>
                    <p><a href="index.html">Home</a></p>
                    <p><a href="shop.html">All Products</a></p>
                    <p><a href="shop.html?collection=Men">Men's Collection</a></p>
                    <p><a href="shop.html?collection=Women">Women's Collection</a></p>
                </div>

                <div class="footer-col links">
                    <h4>Customer Care</h4>
                    <p><a href="account.html">My Account</a></p>
                    <p><a href="my-orders.html">My Orders</a></p>
                    <p><a href="wishlist.html">Wishlist</a></p>
                    <p><a href="cart.html">Shopping Cart</a></p>
                    <p><a href="faq.html">FAQ</a></p>
                    <p><a href="contact.html">Contact Us</a></p>
                </div>

                <div class="footer-col links">
                    <h4>Policies</h4>
                    <p><a href="about.html">About Us</a></p>
                    <p><a href="shipping-policy.html">Shipping Policy</a></p>
                    <p><a href="returns-policy.html">Returns &amp; Refunds</a></p>
                    <p><a href="privacy-policy.html">Privacy Policy</a></p>
                    <p><a href="terms.html">Terms &amp; Conditions</a></p>
                </div>

                <div class="footer-col newsletter-col">
                    <h4>Stay Updated</h4>
                    <p>Get new arrivals &amp; exclusive offers.</p>
                    <form class="footer-newsletter-form" data-newsletter-form>
                        <input type="email" placeholder="Your email address" aria-label="Email for newsletter" required>
                        <button type="submit">Join</button>
                    </form>
                    <p class="newsletter-feedback" aria-live="polite"></p>
                    <p class="footer-copy">© 2026 STYLEHUB. All Rights Reserved.</p>
                </div>
            </footer>
        `;
    }

    function initAuthNav() {
        const authLinks = document.querySelector(".auth-links");
        if (!authLinks) return;

        const user = getUser();
        const token = getToken();

        if (!user || !token) {
            authLinks.innerHTML = `
                <a href="login.html" class="nav-login">Login</a>
                <a href="signup.html" class="nav-signup">Sign Up</a>
            `;
            return;
        }

        const firstLetter = (user.name || "U").charAt(0).toUpperCase();
        const safeName = escapeHTML(user.name || "Account");
        const safeEmail = escapeHTML(user.email || "");

        authLinks.innerHTML = `
            <div class="user-menu-wrapper">
                <button type="button" class="nav-user-trigger" aria-expanded="false" aria-haspopup="true" title="${safeName}">
                    <span class="nav-user-circle">${escapeHTML(firstLetter)}</span>
                    <span class="nav-user-name">${safeName.split(" ")[0]}</span>
                    <span class="nav-caret">▾</span>
                </button>
                <div class="user-dropdown" hidden>
                    <div class="user-dropdown-header">
                        <strong>${safeName}</strong>
                        <small>${safeEmail}</small>
                    </div>
                    <a href="account.html">My Account</a>
                    <a href="my-orders.html">My Orders</a>
                    <a href="wishlist.html">Wishlist</a>
                    ${user.role === "admin" ? `<a href="admin-dashboard.html" class="dropdown-admin-link">Admin Dashboard</a>` : ""}
                    <button type="button" class="dropdown-logout-btn">Logout</button>
                </div>
            </div>
        `;

        const trigger = authLinks.querySelector(".nav-user-trigger");
        const dropdown = authLinks.querySelector(".user-dropdown");
        const logoutBtn = authLinks.querySelector(".dropdown-logout-btn");

        trigger.addEventListener("click", (e) => {
            e.stopPropagation();
            const isOpen = !dropdown.hidden;
            dropdown.hidden = isOpen;
            trigger.setAttribute("aria-expanded", String(!isOpen));
        });

        document.addEventListener("click", (e) => {
            if (!authLinks.contains(e.target)) {
                dropdown.hidden = true;
                trigger.setAttribute("aria-expanded", "false");
            }
        });

        logoutBtn.addEventListener("click", () => logout("index.html"));
    }

    function initSearchBar() {
        const toggle = document.querySelector(".nav-search-toggle");
        const bar = document.getElementById("sh-search-bar");
        const closeBtn = document.querySelector(".sh-search-close");
        const form = document.getElementById("sh-global-search-form");
        const input = document.getElementById("sh-global-search-input");

        if (toggle && bar) {
            toggle.addEventListener("click", () => {
                bar.hidden = !bar.hidden;
                if (!bar.hidden && input) input.focus();
            });
        }
        if (closeBtn && bar) {
            closeBtn.addEventListener("click", () => {
                bar.hidden = true;
            });
        }
        if (form && input) {
            form.addEventListener("submit", (e) => {
                e.preventDefault();
                const query = input.value.trim();
                if (!query) {
                    window.location.href = "shop.html";
                    return;
                }
                window.location.href = `shop.html?search=${encodeURIComponent(query)}`;
            });
        }
    }

    function initNewsletterForms() {
        document.querySelectorAll("[data-newsletter-form]").forEach(form => {
            form.addEventListener("submit", async (e) => {
                e.preventDefault();
                const input = form.querySelector("input[type='email']");
                const feedback = form.parentElement.querySelector(".newsletter-feedback");
                const btn = form.querySelector("button[type='submit']");
                const email = input ? input.value.trim() : "";

                if (!email) return;

                if (btn) btn.disabled = true;
                try {
                    const res = await fetch(`${API_BASE}/newsletter`, {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ email })
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.message || "Could not subscribe");
                    if (feedback) {
                        feedback.textContent = data.message || "Subscribed!";
                        feedback.style.color = "#F4DCE6";
                    }
                    showToast(data.message || "Subscribed to newsletter!", "success");
                    form.reset();
                } catch (err) {
                    if (feedback) {
                        feedback.textContent = err.message;
                        feedback.style.color = "#FFD8DC";
                    }
                } finally {
                    if (btn) btn.disabled = false;
                }
            });
        });
    }

    async function refreshUserSessionIfNeeded() {
        const token = getToken();
        if (!token) return;
        try {
            const res = await fetch(`${API_BASE}/auth/me`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            if (res.status === 401) {
                localStorage.removeItem(TOKEN_KEY);
                localStorage.removeItem(USER_KEY);
                initAuthNav();
                return;
            }
            if (res.ok) {
                const data = await res.json();
                if (data.user) {
                    setUser({
                        id: data.user.id,
                        name: data.user.name,
                        email: data.user.email,
                        phone: data.user.phone || "",
                        role: data.user.role
                    });
                    if (Array.isArray(data.user.wishlist)) {
                        saveWishlist(data.user.wishlist);
                    }
                    initAuthNav();
                }
            }
        } catch (err) {
            // Backend might be momentarily unreachable
        }
    }

    document.addEventListener("DOMContentLoaded", () => {
        renderSharedHeader();
        renderSharedFooter();
        initAuthNav();
        initSearchBar();
        initNewsletterForms();
        updateCartBadge();
        updateWishlistBadge();
        refreshUserSessionIfNeeded();
    });

    window.StyleHub = {
        API_BASE,
        CART_KEY,
        WISHLIST_KEY,
        TOKEN_KEY,
        USER_KEY,
        escapeHTML,
        formatPrice,
        getToken,
        getUser,
        setUser,
        isAdmin,
        logout,
        showToast,
        getCart,
        saveCart,
        getCartCount,
        addToCart,
        updateCartBadge,
        getWishlist,
        saveWishlist,
        isInWishlist,
        syncWishlistFromServer,
        toggleWishlist,
        updateWishlistBadge,
        initAuthNav
    };
})(window);
