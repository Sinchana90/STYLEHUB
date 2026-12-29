const AUTH_API = "https://stylehub-backend-fg8b.onrender.com/api/auth";

const authGuard = document.getElementById("account-auth-guard");
const accountLayout = document.getElementById("account-layout");

let currentUser = null;
let savedAddresses = [];

function getToken() {
    return localStorage.getItem("stylehubToken") || "";
}

function setFeedback(id, message, type) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = message;
    el.className = `account-feedback ${type || ""}`;
}

function switchTab(tabName) {
    document.querySelectorAll(".account-tab-btn[data-tab]").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.tab === tabName);
    });
    ["profile", "addresses", "password"].forEach(name => {
        const panel = document.getElementById(`tab-${name}`);
        if (panel) panel.hidden = name !== tabName;
    });
}

async function loadAccountData() {
    const token = getToken();
    if (!token) {
        authGuard.hidden = false;
        accountLayout.hidden = true;
        return;
    }

    try {
        const res = await fetch(`${AUTH_API}/me`, {
            headers: { Authorization: `Bearer ${token}` }
        });

        if (res.status === 401) {
            localStorage.removeItem("stylehubToken");
            localStorage.removeItem("stylehubUser");
            authGuard.hidden = false;
            accountLayout.hidden = true;
            return;
        }

        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Could not load account");

        currentUser = data.user;
        savedAddresses = Array.isArray(currentUser.addresses) ? currentUser.addresses : [];

        authGuard.hidden = true;
        accountLayout.hidden = false;

        document.getElementById("account-avatar").textContent = (currentUser.name || "U").charAt(0).toUpperCase();
        document.getElementById("sidebar-user-name").textContent = currentUser.name;
        document.getElementById("sidebar-user-email").textContent = currentUser.email;

        const adminLink = document.getElementById("sidebar-admin-link");
        if (adminLink) adminLink.hidden = currentUser.role !== "admin";

        document.getElementById("profile-name").value = currentUser.name || "";
        document.getElementById("profile-email").value = currentUser.email || "";
        document.getElementById("profile-phone").value = currentUser.phone || "";

        renderAddresses();
    } catch (err) {
        console.error("Account load error:", err);
        window.StyleHub.showToast(err.message || "Unable to load account details", "error");
    }
}

function renderAddresses() {
    const container = document.getElementById("addresses-list");
    const esc = window.StyleHub.escapeHTML;

    if (!savedAddresses.length) {
        container.innerHTML = `<p style="grid-column:1/-1; color:#887783; font-size:14px;">No saved addresses yet. Add your first delivery address below.</p>`;
        return;
    }

    container.innerHTML = savedAddresses.map(addr => `
        <div class="address-card">
            <div class="address-card-top">
                <span class="address-label-badge">${esc(addr.label || "Home")}</span>
                ${addr.isDefault ? `<span class="address-default-badge">Default</span>` : ""}
            </div>
            <p><strong>${esc(addr.fullName)}</strong></p>
            <p>${esc(addr.address)}</p>
            <p>${esc(addr.city)}, ${esc(addr.state)} - ${esc(addr.pincode)}</p>
            ${addr.landmark ? `<p>Landmark: ${esc(addr.landmark)}</p>` : ""}
            <p>Phone: ${esc(addr.phone)}</p>
            <div class="address-card-actions">
                <button type="button" class="account-secondary-btn edit-addr-btn" data-id="${esc(addr._id)}">Edit</button>
                <button type="button" class="account-danger-btn delete-addr-btn" data-id="${esc(addr._id)}">Delete</button>
            </div>
        </div>
    `).join("");

    container.querySelectorAll(".edit-addr-btn").forEach(btn => {
        btn.addEventListener("click", () => startEditAddress(btn.dataset.id));
    });

    container.querySelectorAll(".delete-addr-btn").forEach(btn => {
        btn.addEventListener("click", () => deleteAddress(btn.dataset.id));
    });
}

function startEditAddress(addressId) {
    const addr = savedAddresses.find(a => a._id === addressId);
    if (!addr) return;

    document.getElementById("editing-address-id").value = addr._id;
    document.getElementById("address-form-title").textContent = "Edit Saved Address";
    document.getElementById("addr-label").value = addr.label || "Home";
    document.getElementById("addr-fullname").value = addr.fullName || "";
    document.getElementById("addr-phone").value = addr.phone || "";
    document.getElementById("addr-pincode").value = addr.pincode || "";
    document.getElementById("addr-street").value = addr.address || "";
    document.getElementById("addr-city").value = addr.city || "";
    document.getElementById("addr-state").value = addr.state || "";
    document.getElementById("addr-landmark").value = addr.landmark || "";
    document.getElementById("addr-default").checked = Boolean(addr.isDefault);
    document.getElementById("cancel-edit-address-btn").hidden = false;
    document.getElementById("save-address-btn").textContent = "Update Address";
}

function resetAddressForm() {
    document.getElementById("address-form").reset();
    document.getElementById("editing-address-id").value = "";
    document.getElementById("address-form-title").textContent = "Add New Address";
    document.getElementById("cancel-edit-address-btn").hidden = true;
    document.getElementById("save-address-btn").textContent = "Save Address";
}

async function deleteAddress(addressId) {
    if (!confirm("Delete this saved address?")) return;
    try {
        const res = await fetch(`${AUTH_API}/addresses/${addressId}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${getToken()}` }
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Could not delete address");

        savedAddresses = data.addresses || [];
        renderAddresses();
        window.StyleHub.showToast("Address deleted.", "info");
    } catch (err) {
        window.StyleHub.showToast(err.message, "error");
    }
}

document.querySelectorAll(".account-tab-btn[data-tab]").forEach(btn => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

document.getElementById("account-logout-btn").addEventListener("click", () => {
    window.StyleHub.logout("index.html");
});

document.getElementById("cancel-edit-address-btn").addEventListener("click", resetAddressForm);

document.getElementById("profile-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    setFeedback("profile-feedback", "", "");

    const name = document.getElementById("profile-name").value.trim();
    const email = document.getElementById("profile-email").value.trim();
    const phone = document.getElementById("profile-phone").value.trim();

    if (phone && !/^[0-9]{10}$/.test(phone)) {
        setFeedback("profile-feedback", "Phone number must be 10 digits.", "error");
        return;
    }

    const btn = document.getElementById("save-profile-btn");
    btn.disabled = true;

    try {
        const res = await fetch(`${AUTH_API}/profile`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${getToken()}`
            },
            body: JSON.stringify({ name, email, phone })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Update failed");

        window.StyleHub.setUser(data.user);
        window.StyleHub.initAuthNav();
        document.getElementById("sidebar-user-name").textContent = data.user.name;
        document.getElementById("sidebar-user-email").textContent = data.user.email;
        document.getElementById("account-avatar").textContent = data.user.name.charAt(0).toUpperCase();

        setFeedback("profile-feedback", data.message, "success");
        window.StyleHub.showToast("Profile updated!", "success");
    } catch (err) {
        setFeedback("profile-feedback", err.message, "error");
    } finally {
        btn.disabled = false;
    }
});

document.getElementById("address-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    setFeedback("address-feedback", "", "");

    const editingId = document.getElementById("editing-address-id").value;
    const payload = {
        label: document.getElementById("addr-label").value,
        fullName: document.getElementById("addr-fullname").value.trim(),
        phone: document.getElementById("addr-phone").value.trim(),
        pincode: document.getElementById("addr-pincode").value.trim(),
        address: document.getElementById("addr-street").value.trim(),
        city: document.getElementById("addr-city").value.trim(),
        state: document.getElementById("addr-state").value.trim(),
        landmark: document.getElementById("addr-landmark").value.trim(),
        isDefault: document.getElementById("addr-default").checked
    };

    const url = editingId ? `${AUTH_API}/addresses/${editingId}` : `${AUTH_API}/addresses`;
    const method = editingId ? "PUT" : "POST";

    try {
        const res = await fetch(url, {
            method,
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${getToken()}`
            },
            body: JSON.stringify(payload)
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Failed to save address");

        savedAddresses = data.addresses || [];
        renderAddresses();
        resetAddressForm();
        setFeedback("address-feedback", data.message, "success");
        window.StyleHub.showToast(data.message, "success");
    } catch (err) {
        setFeedback("address-feedback", err.message, "error");
    }
});

document.getElementById("password-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    setFeedback("password-feedback", "", "");

    const currentPassword = document.getElementById("current-password").value;
    const newPassword = document.getElementById("new-password").value;
    const confirmNew = document.getElementById("confirm-new-password").value;

    if (newPassword !== confirmNew) {
        setFeedback("password-feedback", "New passwords do not match.", "error");
        return;
    }

    const btn = document.getElementById("change-password-btn");
    btn.disabled = true;

    try {
        const res = await fetch(`${AUTH_API}/change-password`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${getToken()}`
            },
            body: JSON.stringify({ currentPassword, newPassword })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Failed to update password");

        document.getElementById("password-form").reset();
        setFeedback("password-feedback", data.message, "success");
        window.StyleHub.showToast("Password changed successfully!", "success");
    } catch (err) {
        setFeedback("password-feedback", err.message, "error");
    } finally {
        btn.disabled = false;
    }
});

document.addEventListener("DOMContentLoaded", loadAccountData);
