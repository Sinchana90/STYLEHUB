const API_URL = "https://stylehub-backend-fg8b.onrender.com/api/orders";

const ordersContainer = document.getElementById("orders-container");
const refreshBtn = document.getElementById("refresh-orders-btn");

function formatPrice(price) {
    return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

function formatDate(date) {
    return new Date(date).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}

function escapeHTML(value) {
    return window.StyleHub ? window.StyleHub.escapeHTML(value) : String(value ?? "");
}

async function loadMyOrders() {
    const token = localStorage.getItem("stylehubToken");

    if (!token) {
        ordersContainer.innerHTML = `
            <div class="orders-empty">
                <h3>Please login to view your orders</h3>
                <p>Your order history and live tracking are available after you sign in.</p>
                <a href="login.html?redirect=my-orders.html">Login Now</a>
            </div>
        `;
        return;
    }

    ordersContainer.innerHTML = `<div class="orders-loading">Loading your orders...</div>`;

    try {
        const response = await fetch(API_URL, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const orders = await response.json();

        if (!response.ok) {
            throw new Error(orders.message || "Failed to load orders");
        }

        if (!orders || orders.length === 0) {
            ordersContainer.innerHTML = `
                <div class="orders-empty">
                    <h3>No orders yet</h3>
                    <p>You haven't placed any orders yet. Explore our latest collection!</p>
                    <a href="shop.html">Start Shopping</a>
                </div>
            `;
            return;
        }

        renderOrders(orders);
    } catch (error) {
        console.error("Load orders error:", error);
        ordersContainer.innerHTML = `
            <div class="orders-empty">
                <h3>Unable to load orders</h3>
                <p>${escapeHTML(error.message || "Please check your connection and try again.")}</p>
                <button type="button" onclick="loadMyOrders()">Try Again</button>
            </div>
        `;
    }
}

async function cancelOrder(orderId) {
    if (!confirm("Are you sure you want to cancel this order?")) return;
    const token = localStorage.getItem("stylehubToken");
    if (!token) return;

    try {
        const res = await fetch(`${API_URL}/${orderId}/cancel`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify({ reason: "Cancelled by customer" })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Unable to cancel order");

        if (window.StyleHub) window.StyleHub.showToast("Order cancelled successfully.", "info");
        await loadMyOrders();
    } catch (err) {
        if (window.StyleHub) window.StyleHub.showToast(err.message, "error");
        else alert(err.message);
    }
}

function renderOrders(orders) {
    ordersContainer.innerHTML = orders.map(order => {
        const status = order.orderStatus || "Pending";
        const canCancel = status === "Pending" || status === "Confirmed";

        const itemsHTML = (order.items || []).map(item => `
            <div class="my-order-item">
                <div class="my-order-image">
                    <img src="${escapeHTML(item.image || "")}" alt="${escapeHTML(item.name || "Product")}">
                </div>

                <div class="my-order-item-details">
                    <h4>${escapeHTML(item.name || "Product")}</h4>
                    <p>Size: ${escapeHTML(item.size || "M")}</p>
                    <p>Quantity: ${Number(item.quantity) || 1}</p>
                </div>

                <div class="my-order-item-price">
                    ${formatPrice((Number(item.price) || 0) * (Number(item.quantity) || 1))}
                </div>
            </div>
        `).join("");

        return `
            <div class="my-order-card">
                <div class="my-order-header">
                    <div>
                        <p class="my-order-label">ORDER ID</p>
                        <p class="my-order-id">#${escapeHTML(order._id || "")}</p>
                    </div>

                    <div class="my-order-date">
                        <p class="my-order-label">ORDER DATE</p>
                        <p>${order.createdAt ? formatDate(order.createdAt) : "N/A"}</p>
                    </div>
                </div>

                <div class="my-order-status">
                    <span class="status-label">Order Status</span>
                    <span class="status-badge status-${escapeHTML(status.toLowerCase())}">
                        ${escapeHTML(status)}
                    </span>
                </div>

                <div class="my-order-items">
                    ${itemsHTML}
                </div>

                <div class="my-order-footer">
                    <div>
                        <p class="my-order-label">PAYMENT</p>
                        <p>${escapeHTML(order.paymentMethod || "COD")} (${escapeHTML(order.paymentStatus || "Pending")})</p>
                    </div>

                    <div class="my-order-total">
                        <p class="my-order-label">TOTAL</p>
                        <h3>${formatPrice(order.totalAmount)}</h3>
                    </div>
                </div>

                <div class="my-order-actions">
                    <a href="order-details.html?id=${encodeURIComponent(order._id)}" class="view-order-detail-btn">
                        View Details &amp; Tracking
                    </a>
                    ${canCancel ? `
                        <button type="button" class="cancel-order-btn" data-order-id="${escapeHTML(order._id)}">
                            Cancel Order
                        </button>
                    ` : ""}
                </div>
            </div>
        `;
    }).join("");

    document.querySelectorAll(".my-order-image img").forEach(img => {
        img.addEventListener("error", function () {
            this.style.display = "none";
        });
    });

    document.querySelectorAll(".cancel-order-btn").forEach(btn => {
        btn.addEventListener("click", () => cancelOrder(btn.dataset.orderId));
    });
}

if (refreshBtn) {
    refreshBtn.addEventListener("click", loadMyOrders);
}

loadMyOrders();
