const esc = (v) => window.AdminCommon.escapeHTML(v);

document.querySelectorAll(".admin-tab-btn[data-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        document.querySelectorAll(".admin-tab-btn").forEach(b => b.classList.toggle("active", b === btn));
        ["sales", "reviews"].forEach(name => {
            document.getElementById(`tab-${name}`).hidden = name !== target;
        });
    });
});

async function loadSalesReport() {
    const startDate = document.getElementById("report-start-date").value;
    const endDate = document.getElementById("report-end-date").value;
    const query = new URLSearchParams();
    if (startDate) query.set("startDate", startDate);
    if (endDate) query.set("endDate", endDate);

    try {
        const data = await window.AdminCommon.adminFetch(`/admin/reports/sales?${query.toString()}`);
        const s = data.summary || {};

        document.getElementById("rep-total-orders").textContent = s.totalOrders ?? 0;
        document.getElementById("rep-total-revenue").textContent = window.AdminCommon.formatCurrency(s.totalRevenue ?? 0);
        document.getElementById("rep-pending-orders").textContent = (s.pendingOrders ?? 0) + (s.confirmedOrders ?? 0) + (s.shippedOrders ?? 0);
        document.getElementById("rep-cancelled-orders").textContent = s.cancelledOrders ?? 0;

        const bestTbody = document.getElementById("best-sellers-tbody");
        const best = Array.isArray(data.bestSellingProducts) ? data.bestSellingProducts : [];
        bestTbody.innerHTML = best.length
            ? best.map(b => `
                <tr>
                    <td><strong>${esc(b.name)}</strong></td>
                    <td>${esc(b.category || "—")}</td>
                    <td>${b.unitsSold}</td>
                    <td>${window.AdminCommon.formatCurrency(b.revenue)}</td>
                </tr>
            `).join("")
            : `<tr><td colspan="4" class="dashboard-loading">No product sales recorded in this range.</td></tr>`;

        const trendsTbody = document.getElementById("daily-trends-tbody");
        const trends = Array.isArray(data.dailyTrends) ? data.dailyTrends : [];
        trendsTbody.innerHTML = trends.length
            ? trends.map(t => `
                <tr>
                    <td>${esc(t.date)}</td>
                    <td>${t.orders}</td>
                    <td>${window.AdminCommon.formatCurrency(t.revenue)}</td>
                </tr>
            `).join("")
            : `<tr><td colspan="3" class="dashboard-loading">No daily order data in this range.</td></tr>`;
    } catch (err) {
        window.AdminCommon.showToast(err.message || "Failed to load sales report", "error");
    }
}

async function loadAdminReviews() {
    const tbody = document.getElementById("admin-reviews-tbody");
    try {
        const reviews = await window.AdminCommon.adminFetch("/reviews/admin");
        if (!Array.isArray(reviews) || reviews.length === 0) {
            tbody.innerHTML = `<tr><td colspan="6" class="dashboard-loading">No customer reviews submitted yet.</td></tr>`;
            return;
        }

        tbody.innerHTML = reviews.map(r => `
            <tr>
                <td><strong>${esc(r.product ? r.product.name : "Deleted Product")}</strong></td>
                <td>${esc(r.userName || "Customer")}</td>
                <td>${"★".repeat(r.rating || 5)}${"☆".repeat(5 - (r.rating || 5))}</td>
                <td style="white-space:normal; max-width:300px;">${esc(r.comment)}</td>
                <td>${r.createdAt ? new Date(r.createdAt).toLocaleDateString("en-IN") : "—"}</td>
                <td>
                    <button type="button" class="admin-btn-danger delete-review-btn" data-id="${esc(r._id)}">Delete</button>
                </td>
            </tr>
        `).join("");

        tbody.querySelectorAll(".delete-review-btn").forEach(btn => {
            btn.addEventListener("click", async () => {
                if (!confirm("Delete this review permanently?")) return;
                try {
                    await window.AdminCommon.adminFetch(`/reviews/admin/${btn.dataset.id}`, { method: "DELETE" });
                    window.AdminCommon.showToast("Review removed.", "info");
                    loadAdminReviews();
                } catch (err) {
                    window.AdminCommon.showToast(err.message, "error");
                }
            });
        });
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="6" class="dashboard-loading">${esc(err.message || "Unable to load reviews")}</td></tr>`;
    }
}

document.getElementById("report-filter-form").addEventListener("submit", (e) => {
    e.preventDefault();
    loadSalesReport();
});

document.getElementById("reset-report-btn").addEventListener("click", () => {
    document.getElementById("report-start-date").value = "";
    document.getElementById("report-end-date").value = "";
    loadSalesReport();
});

document.addEventListener("DOMContentLoaded", () => {
    loadSalesReport();
    loadAdminReviews();
});
