let couponsList = [];
let bannersList = [];
const esc = (v) => window.AdminCommon.escapeHTML(v);

document.querySelectorAll(".admin-tab-btn[data-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        document.querySelectorAll(".admin-tab-btn").forEach(b => b.classList.toggle("active", b === btn));
        ["coupons", "banners"].forEach(name => {
            document.getElementById(`tab-${name}`).hidden = name !== target;
        });
    });
});

async function loadMarketingData() {
    try {
        const [coupons, banners] = await Promise.all([
            window.AdminCommon.adminFetch("/admin/coupons"),
            window.AdminCommon.adminFetch("/admin/banners")
        ]);
        couponsList = Array.isArray(coupons) ? coupons : [];
        bannersList = Array.isArray(banners) ? banners : [];
        renderCoupons();
        renderBanners();
    } catch (err) {
        window.AdminCommon.showToast(err.message || "Failed to load marketing data", "error");
    }
}

// ==============================
// COUPONS
// ==============================
function renderCoupons() {
    const tbody = document.getElementById("admin-coupons-tbody");
    if (!couponsList.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="dashboard-loading">No coupons created yet.</td></tr>`;
        return;
    }

    tbody.innerHTML = couponsList.map(c => {
        const isExpired = new Date(c.expiryDate) < new Date();
        let statusBadge = `<span class="admin-badge-ok">Active</span>`;
        if (!c.isActive) statusBadge = `<span class="admin-badge-bad">Inactive</span>`;
        else if (isExpired) statusBadge = `<span class="admin-badge-warn">Expired</span>`;

        const discountLabel = c.discountType === "percentage"
            ? `${c.discountValue}%${c.maxDiscount ? ` (max ₹${c.maxDiscount})` : ""}`
            : `₹${c.discountValue}`;

        return `
            <tr>
                <td><strong>${esc(c.code)}</strong>${c.description ? `<br><small style="color:#8b6c72;">${esc(c.description)}</small>` : ""}</td>
                <td>${esc(discountLabel)}</td>
                <td>₹${Number(c.minOrderValue || 0).toLocaleString("en-IN")}</td>
                <td>${new Date(c.expiryDate).toLocaleDateString("en-IN")}</td>
                <td>${c.usageCount || 0}${c.usageLimit ? ` / ${c.usageLimit}` : ""}</td>
                <td>${statusBadge}</td>
                <td>
                    <button type="button" class="admin-btn-secondary edit-coupon-btn" data-id="${esc(c._id)}">Edit</button>
                    <button type="button" class="admin-btn-danger delete-coupon-btn" data-id="${esc(c._id)}">Delete</button>
                </td>
            </tr>
        `;
    }).join("");

    tbody.querySelectorAll(".edit-coupon-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const c = couponsList.find(item => item._id === btn.dataset.id);
            if (!c) return;
            document.getElementById("coupon-id").value = c._id;
            document.getElementById("coupon-code").value = c.code;
            document.getElementById("coupon-type").value = c.discountType;
            document.getElementById("coupon-value").value = c.discountValue;
            document.getElementById("coupon-min-order").value = c.minOrderValue || 0;
            document.getElementById("coupon-max-discount").value = c.maxDiscount || "";
            document.getElementById("coupon-expiry").value = new Date(c.expiryDate).toISOString().split("T")[0];
            document.getElementById("coupon-limit").value = c.usageLimit || "";
            document.getElementById("coupon-active").checked = Boolean(c.isActive);
            document.getElementById("coupon-desc").value = c.description || "";
            document.getElementById("coupon-form-heading").textContent = `Edit Coupon: ${c.code}`;
            document.getElementById("cancel-edit-coupon-btn").hidden = false;
        });
    });

    tbody.querySelectorAll(".delete-coupon-btn").forEach(btn => {
        btn.addEventListener("click", async () => {
            if (!confirm("Delete this coupon?")) return;
            try {
                await window.AdminCommon.adminFetch(`/admin/coupons/${btn.dataset.id}`, { method: "DELETE" });
                window.AdminCommon.showToast("Coupon deleted!", "info");
                loadMarketingData();
            } catch (err) {
                window.AdminCommon.showToast(err.message, "error");
            }
        });
    });
}

function resetCouponForm() {
    document.getElementById("admin-coupon-form").reset();
    document.getElementById("coupon-id").value = "";
    document.getElementById("coupon-active").checked = true;
    document.getElementById("coupon-form-heading").textContent = "Create Coupon Code";
    document.getElementById("cancel-edit-coupon-btn").hidden = true;
}

document.getElementById("cancel-edit-coupon-btn").addEventListener("click", resetCouponForm);

document.getElementById("admin-coupon-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("coupon-id").value;
    const payload = {
        code: document.getElementById("coupon-code").value.trim().toUpperCase(),
        discountType: document.getElementById("coupon-type").value,
        discountValue: Number(document.getElementById("coupon-value").value),
        minOrderValue: Number(document.getElementById("coupon-min-order").value) || 0,
        maxDiscount: document.getElementById("coupon-max-discount").value ? Number(document.getElementById("coupon-max-discount").value) : null,
        expiryDate: document.getElementById("coupon-expiry").value,
        usageLimit: document.getElementById("coupon-limit").value ? Number(document.getElementById("coupon-limit").value) : null,
        isActive: document.getElementById("coupon-active").checked,
        description: document.getElementById("coupon-desc").value.trim()
    };

    try {
        const res = await window.AdminCommon.adminFetch(
            id ? `/admin/coupons/${id}` : "/admin/coupons",
            { method: id ? "PUT" : "POST", body: JSON.stringify(payload) }
        );
        window.AdminCommon.showToast(res.message || "Coupon saved!", "success");
        resetCouponForm();
        loadMarketingData();
    } catch (err) {
        window.AdminCommon.showToast(err.message, "error");
    }
});

// ==============================
// BANNERS
// ==============================
function renderBanners() {
    const tbody = document.getElementById("admin-banners-tbody");
    if (!bannersList.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="dashboard-loading">No promotional banners created yet.</td></tr>`;
        return;
    }

    tbody.innerHTML = bannersList.map(b => `
        <tr>
            <td>
                <div style="display:flex; align-items:center; gap:10px;">
                    ${b.image ? `<img src="${esc(b.image)}" alt="${esc(b.heading)}" class="admin-thumb" onerror="this.style.display='none'">` : ""}
                    <div>
                        <strong>${esc(b.heading)}</strong><br>
                        <small style="color:#8b6c72;">${esc(b.description || "")}</small>
                    </div>
                </div>
            </td>
            <td>${esc(b.placement)}</td>
            <td>${esc(b.buttonText)} → ${esc(b.buttonLink)}</td>
            <td>${b.isActive ? `<span class="admin-badge-ok">Active</span>` : `<span class="admin-badge-bad">Inactive</span>`}</td>
            <td>
                <button type="button" class="admin-btn-secondary edit-banner-btn" data-id="${esc(b._id)}">Edit</button>
                <button type="button" class="admin-btn-danger delete-banner-btn" data-id="${esc(b._id)}">Delete</button>
            </td>
        </tr>
    `).join("");

    tbody.querySelectorAll(".edit-banner-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const b = bannersList.find(item => item._id === btn.dataset.id);
            if (!b) return;
            document.getElementById("banner-id").value = b._id;
            document.getElementById("banner-heading").value = b.heading;
            document.getElementById("banner-placement").value = b.placement || "promo";
            document.getElementById("banner-btn-text").value = b.buttonText || "Shop Now";
            document.getElementById("banner-btn-link").value = b.buttonLink || "shop.html";
            document.getElementById("banner-image").value = b.image || "";
            document.getElementById("banner-desc").value = b.description || "";
            document.getElementById("banner-active").checked = Boolean(b.isActive);
            document.getElementById("banner-form-heading").textContent = `Edit Banner: ${b.heading}`;
            document.getElementById("cancel-edit-banner-btn").hidden = false;
        });
    });

    tbody.querySelectorAll(".delete-banner-btn").forEach(btn => {
        btn.addEventListener("click", async () => {
            if (!confirm("Delete this banner?")) return;
            try {
                await window.AdminCommon.adminFetch(`/admin/banners/${btn.dataset.id}`, { method: "DELETE" });
                window.AdminCommon.showToast("Banner deleted!", "info");
                loadMarketingData();
            } catch (err) {
                window.AdminCommon.showToast(err.message, "error");
            }
        });
    });
}

function resetBannerForm() {
    document.getElementById("admin-banner-form").reset();
    document.getElementById("banner-id").value = "";
    document.getElementById("banner-btn-text").value = "Shop Now";
    document.getElementById("banner-btn-link").value = "shop.html";
    document.getElementById("banner-active").checked = true;
    document.getElementById("banner-form-heading").textContent = "Add Promotional Banner";
    document.getElementById("cancel-edit-banner-btn").hidden = true;
}

document.getElementById("cancel-edit-banner-btn").addEventListener("click", resetBannerForm);

document.getElementById("admin-banner-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("banner-id").value;
    const payload = {
        heading: document.getElementById("banner-heading").value.trim(),
        placement: document.getElementById("banner-placement").value,
        buttonText: document.getElementById("banner-btn-text").value.trim() || "Shop Now",
        buttonLink: document.getElementById("banner-btn-link").value.trim() || "shop.html",
        image: document.getElementById("banner-image").value.trim(),
        description: document.getElementById("banner-desc").value.trim(),
        isActive: document.getElementById("banner-active").checked
    };

    try {
        const res = await window.AdminCommon.adminFetch(
            id ? `/admin/banners/${id}` : "/admin/banners",
            { method: id ? "PUT" : "POST", body: JSON.stringify(payload) }
        );
        window.AdminCommon.showToast(res.message || "Banner saved!", "success");
        resetBannerForm();
        loadMarketingData();
    } catch (err) {
        window.AdminCommon.showToast(err.message, "error");
    }
});

document.addEventListener("DOMContentLoaded", loadMarketingData);
