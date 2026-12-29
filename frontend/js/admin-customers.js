let allCustomers = [];
const esc = (v) => window.AdminCommon.escapeHTML(v);

async function loadCustomers() {
    try {
        const data = await window.AdminCommon.adminFetch("/admin/customers");
        allCustomers = Array.isArray(data) ? data : [];
        document.getElementById("customers-count-badge").textContent = `${allCustomers.length} customer${allCustomers.length !== 1 ? "s" : ""}`;
        renderCustomers();
    } catch (err) {
        window.AdminCommon.showToast(err.message || "Failed to load customers", "error");
    }
}

function renderCustomers() {
    const tbody = document.getElementById("admin-customers-tbody");
    const q = document.getElementById("customer-search-input").value.trim().toLowerCase();

    const filtered = allCustomers.filter(c =>
        !q ||
        (c.name || "").toLowerCase().includes(q) ||
        (c.email || "").toLowerCase().includes(q) ||
        (c.phone || "").toLowerCase().includes(q)
    );

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="dashboard-loading">No matching customers found.</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(c => `
        <tr>
            <td><strong>${esc(c.name)}</strong></td>
            <td>${esc(c.email)}</td>
            <td>${esc(c.phone || "—")}</td>
            <td>${c.orderCount || 0}</td>
            <td>${window.AdminCommon.formatCurrency(c.totalSpent)}</td>
            <td>${c.createdAt ? new Date(c.createdAt).toLocaleDateString("en-IN") : "—"}</td>
            <td>
                <button type="button" class="admin-btn-secondary view-customer-btn" data-id="${esc(c._id)}">View Details</button>
            </td>
        </tr>
    `).join("");

    tbody.querySelectorAll(".view-customer-btn").forEach(btn => {
        btn.addEventListener("click", () => openCustomerDetail(btn.dataset.id));
    });
}

async function openCustomerDetail(customerId) {
    const panel = document.getElementById("customer-detail-panel");
    const body = document.getElementById("customer-detail-body");
    panel.hidden = false;
    body.innerHTML = `<p class="dashboard-loading">Loading customer details...</p>`;

    try {
        const data = await window.AdminCommon.adminFetch(`/admin/customers/${customerId}`);
        const c = data.customer;
        const orders = Array.isArray(data.orders) ? data.orders : [];

        document.getElementById("detail-customer-name").textContent = `${c.name} — Profile & Orders`;

        const addressesHTML = (c.addresses || []).length
            ? c.addresses.map(a => `
                <div style="background:#fffaf8; border:1px solid #ead6d2; border-radius:10px; padding:12px;">
                    <strong>${esc(a.label || "Home")} ${a.isDefault ? "(Default)" : ""}</strong>
                    <p style="font-size:13px; color:#6c4b51; margin-top:4px;">${esc(a.fullName)} — ${esc(a.phone)}</p>
                    <p style="font-size:13px; color:#8b6c72;">${esc(a.address)}, ${esc(a.city)}, ${esc(a.state)} - ${esc(a.pincode)}</p>
                </div>
            `).join("")
            : `<p style="color:#8b6c72; font-size:13px;">No saved addresses.</p>`;

        const ordersHTML = orders.length
            ? `<div class="recent-orders-table-wrapper">
                    <table class="recent-orders-table">
                        <thead>
                            <tr>
                                <th>Order ID</th>
                                <th>Date</th>
                                <th>Items</th>
                                <th>Total</th>
                                <th>Payment</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${orders.map(o => `
                                <tr>
                                    <td><a href="admin-orders.html" class="recent-order-id">#${esc(o._id)}</a></td>
                                    <td>${o.createdAt ? new Date(o.createdAt).toLocaleDateString("en-IN") : "—"}</td>
                                    <td>${(o.items || []).map(i => `${esc(i.name)} ×${i.quantity}`).join(", ")}</td>
                                    <td>${window.AdminCommon.formatCurrency(o.totalAmount)}</td>
                                    <td>${esc(o.paymentMethod || "COD")} (${esc(o.paymentStatus || "Pending")})</td>
                                    <td><span class="recent-order-status status-${esc((o.orderStatus || "Pending").toLowerCase())}">${esc(o.orderStatus)}</span></td>
                                </tr>
                            `).join("")}
                        </tbody>
                    </table>
               </div>`
            : `<p style="color:#8b6c72; font-size:13px;">This customer has not placed any orders yet.</p>`;

        body.innerHTML = `
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:16px; margin-bottom:20px;">
                <div style="background:#fffaf8; border:1px solid #ead6d2; border-radius:10px; padding:14px;">
                    <p style="font-size:12px; color:#8b6c72;">EMAIL</p>
                    <strong>${esc(c.email)}</strong>
                </div>
                <div style="background:#fffaf8; border:1px solid #ead6d2; border-radius:10px; padding:14px;">
                    <p style="font-size:12px; color:#8b6c72;">PHONE</p>
                    <strong>${esc(c.phone || "Not provided")}</strong>
                </div>
                <div style="background:#fffaf8; border:1px solid #ead6d2; border-radius:10px; padding:14px;">
                    <p style="font-size:12px; color:#8b6c72;">MEMBER SINCE</p>
                    <strong>${c.createdAt ? new Date(c.createdAt).toLocaleDateString("en-IN") : "—"}</strong>
                </div>
            </div>

            <h4 style="color:#5c3c43; margin-bottom:10px;">Saved Addresses</h4>
            <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(240px, 1fr)); gap:12px; margin-bottom:24px;">
                ${addressesHTML}
            </div>

            <h4 style="color:#5c3c43; margin-bottom:10px;">Order History (${orders.length})</h4>
            ${ordersHTML}
        `;

        panel.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
        body.innerHTML = `<p class="dashboard-loading">${esc(err.message)}</p>`;
    }
}

document.getElementById("close-customer-detail-btn").addEventListener("click", () => {
    document.getElementById("customer-detail-panel").hidden = true;
});

document.getElementById("customer-search-input").addEventListener("input", renderCustomers);

document.addEventListener("DOMContentLoaded", loadCustomers);
