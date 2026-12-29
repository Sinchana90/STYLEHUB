const API_URL = "https://stylehub-backend-fg8b.onrender.com/api/orders";
const container = document.getElementById("order-details-container");

const params = new URLSearchParams(window.location.search);
const orderId = params.get("id");

function formatPrice(price) {
    return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

async function loadOrderDetail() {
    const token = localStorage.getItem("stylehubToken");
    const esc = window.StyleHub.escapeHTML;

    if (!token) {
        container.innerHTML = `
            <div class="orders-empty">
                <h3>Please login to view order details</h3>
                <p>Sign in to view your order summary and live status timeline.</p>
                <a href="login.html?redirect=${encodeURIComponent("order-details.html?id=" + (orderId || ""))}">Login Now</a>
            </div>
        `;
        return;
    }

    if (!orderId) {
        container.innerHTML = `
            <div class="orders-empty">
                <h3>Order ID missing</h3>
                <p>Select an order from My Orders to view its details.</p>
                <a href="my-orders.html">Back to My Orders</a>
            </div>
        `;
        return;
    }

    try {
        const res = await fetch(`${API_URL}/${encodeURIComponent(orderId)}`, {
            headers: { Authorization: `Bearer ${token}` }
        });
        const order = await res.json();
        if (!res.ok) throw new Error(order.message || "Order not found");

        renderOrderDetail(order);
    } catch (err) {
        container.innerHTML = `
            <div class="orders-empty">
                <h3>Unable to load order</h3>
                <p>${esc(err.message)}</p>
                <a href="my-orders.html">Back to My Orders</a>
            </div>
        `;
    }
}

function renderOrderDetail(order) {
    const esc = window.StyleHub.escapeHTML;
    const status = order.orderStatus || "Pending";
    const steps = ["Pending", "Confirmed", "Shipped", "Delivered"];
    const currentStepIdx = steps.indexOf(status);
    const canCancel = status === "Pending" || status === "Confirmed";

    const timelineHTML = status === "Cancelled"
        ? `<div class="detail-info-box" style="background:#F5DEDD; border-color:#E5B7B6; margin:20px 0;">
                <h4 style="color:#A34F50;">Order Cancelled</h4>
                <p style="color:#7C3839;">This order was cancelled${order.cancelledAt ? " on " + new Date(order.cancelledAt).toLocaleString("en-IN") : ""}.</p>
           </div>`
        : `<div class="order-timeline">
                ${steps.map((step, idx) => `
                    <div class="timeline-step ${idx <= currentStepIdx ? "completed" : ""}">
                        <strong>${step}</strong>
                        <span>${idx <= currentStepIdx ? "Completed" : "Upcoming"}</span>
                    </div>
                `).join("")}
           </div>`;

    const customer = order.customer || {};
    const address = order.shippingAddress || {};

    container.innerHTML = `
        <div class="my-order-card">
            <div class="my-order-header">
                <div>
                    <p class="my-order-label">ORDER ID</p>
                    <h2 style="font-family:'Playfair Display', serif; color:#7D556F; font-size:22px;">#${esc(order._id)}</h2>
                    <p style="color:#887783; font-size:13px; margin-top:4px;">Placed on ${order.createdAt ? new Date(order.createdAt).toLocaleString("en-IN") : "N/A"}</p>
                </div>
                <div style="text-align:right;">
                    <span class="status-badge status-${esc(status.toLowerCase())}">${esc(status)}</span>
                    <div style="margin-top:10px;">
                        <button type="button" id="refresh-detail-btn" class="refresh-orders-btn">Refresh Status</button>
                    </div>
                </div>
            </div>

            ${timelineHTML}

            <div class="detail-grid-2">
                <div class="detail-info-box">
                    <h4>Customer &amp; Payment</h4>
                    <p><strong>${esc(customer.name || "")}</strong></p>
                    <p>${esc(customer.email || "")}</p>
                    <p>${esc(customer.phone || "")}</p>
                    <p style="margin-top:8px;">Payment: <strong>${esc(order.paymentMethod || "COD")}</strong> (${esc(order.paymentStatus || "Pending")})</p>
                </div>

                <div class="detail-info-box">
                    <h4>Shipping Address</h4>
                    <p>${esc(address.address || "")}</p>
                    <p>${esc(address.city || "")}, ${esc(address.state || "")}</p>
                    <p>PIN: ${esc(address.pincode || "")}</p>
                    ${address.landmark ? `<p>Landmark: ${esc(address.landmark)}</p>` : ""}
                </div>
            </div>

            <div class="my-order-items">
                ${(order.items || []).map(item => `
                    <div class="my-order-item">
                        <div class="my-order-image">
                            <img src="${esc(item.image || "")}" alt="${esc(item.name || "Product")}" onerror="this.style.display='none'">
                        </div>
                        <div class="my-order-item-details">
                            <h4>
                                ${item.productId ? `<a href="product.html?id=${encodeURIComponent(item.productId)}" style="color:inherit; text-decoration:none;">${esc(item.name)}</a>` : esc(item.name)}
                            </h4>
                            <p>Size: ${esc(item.size || "M")}</p>
                            <p>Quantity: ${Number(item.quantity) || 1} &times; ${formatPrice(item.price)}</p>
                        </div>
                        <div class="my-order-item-price">
                            ${formatPrice((Number(item.price) || 0) * (Number(item.quantity) || 1))}
                        </div>
                    </div>
                `).join("")}
            </div>

            <div class="my-order-footer" style="align-items:flex-end;">
                <div>
                    <p>Subtotal: ${formatPrice(order.subtotal)}</p>
                    <p>Shipping: ${Number(order.shippingCharge) === 0 ? "FREE" : formatPrice(order.shippingCharge)}</p>
                    ${Number(order.discount) > 0 ? `<p>Discount ${order.couponCode ? `(${esc(order.couponCode)})` : ""}: -${formatPrice(order.discount)}</p>` : ""}
                </div>
                <div class="my-order-total">
                    <p class="my-order-label">TOTAL AMOUNT</p>
                    <h3>${formatPrice(order.totalAmount)}</h3>
                </div>
            </div>

            <div class="my-order-actions">
                <a href="my-orders.html" class="account-back-link">← Back to My Orders</a>
                ${canCancel ? `<button type="button" id="cancel-detail-btn" class="cancel-order-btn">Cancel Order</button>` : ""}
            </div>
        </div>
    `;

    document.getElementById("refresh-detail-btn").addEventListener("click", loadOrderDetail);

    const cancelBtn = document.getElementById("cancel-detail-btn");
    if (cancelBtn) {
        cancelBtn.addEventListener("click", async () => {
            if (!confirm("Are you sure you want to cancel this order?")) return;
            const token = localStorage.getItem("stylehubToken");
            try {
                const res = await fetch(`${API_URL}/${encodeURIComponent(order._id)}/cancel`, {
                    method: "PATCH",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ reason: "Cancelled by customer" })
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.message || "Could not cancel order");
                window.StyleHub.showToast("Order cancelled successfully.", "info");
                loadOrderDetail();
            } catch (err) {
                window.StyleHub.showToast(err.message, "error");
            }
        });
    }
}

loadOrderDetail();
