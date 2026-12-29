const ORDER_KEY = "stylehubLastOrder";
const ORDER_API = "https://stylehub-backend-fg8b.onrender.com/api/orders";

const orderIdElement = document.getElementById("success-order-id");
const orderDetailsContainer = document.getElementById("success-order-details");

function formatPrice(price) {
    return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

async function loadOrderDetails() {
    const params = new URLSearchParams(window.location.search);
    const urlOrderId = params.get("id");
    let order = null;

    const savedOrder = localStorage.getItem(ORDER_KEY);
    if (savedOrder) {
        try {
            const parsed = JSON.parse(savedOrder);
            if (!urlOrderId || parsed._id === urlOrderId) {
                order = parsed;
            }
        } catch (err) {
            // Fall through to server fetch
        }
    }

    if (!order && urlOrderId) {
        const token = localStorage.getItem("stylehubToken");
        if (token) {
            try {
                const res = await fetch(`${ORDER_API}/${encodeURIComponent(urlOrderId)}`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (res.ok) {
                    order = await res.json();
                }
            } catch (err) {
                // Handled below
            }
        }
    }

    if (!order) {
        orderIdElement.textContent = "Order details unavailable";
        orderDetailsContainer.innerHTML = `
            <div class="success-detail-section">
                <p>We couldn't find your recent order details. Please check My Orders for your order history.</p>
                <a href="my-orders.html">Go to My Orders</a>
            </div>
        `;
        return;
    }

    const esc = window.StyleHub ? window.StyleHub.escapeHTML : (v => String(v ?? ""));
    orderIdElement.textContent = order._id || "N/A";

    const customer = order.customer || {};
    const address = order.shippingAddress || {};

    const itemsHTML = (order.items || []).map(item => {
        const price = Number(item.price) || 0;
        const quantity = Number(item.quantity) || 1;
        const itemTotal = price * quantity;

        return `
            <div class="success-product">
                <img src="${esc(item.image || "")}" alt="${esc(item.name || "Product")}">
                <div class="success-product-info">
                    <h4>${esc(item.name || "Product")}</h4>
                    <p>Size: ${esc(item.size || "M")}</p>
                    <p>Quantity: ${quantity}</p>
                    <p>${formatPrice(price)} each</p>
                </div>
                <div class="success-product-price">
                    ${formatPrice(itemTotal)}
                </div>
            </div>
        `;
    }).join("");

    const subtotal = Number(order.subtotal) || 0;
    const shipping = Number(order.shippingCharge) || 0;
    const discount = Number(order.discount) || 0;
    const total = Number(order.totalAmount) || 0;

    orderDetailsContainer.innerHTML = `
        <div class="success-detail-section">
            <h3>Contact Information</h3>
            <p>${esc(customer.name || "")}</p>
            <p>${esc(customer.email || "")}</p>
            <p>${esc(customer.phone || "")}</p>
        </div>

        <div class="success-detail-section">
            <h3>Delivery Address</h3>
            <p>${esc(address.address || "")}</p>
            <p>${esc(address.city || "")}, ${esc(address.state || "")}</p>
            <p>PIN: ${esc(address.pincode || "")}</p>
            ${address.landmark ? `<p>Landmark: ${esc(address.landmark)}</p>` : ""}
        </div>

        <div class="success-detail-section">
            <h3>Ordered Products</h3>
            ${itemsHTML}
        </div>

        <div class="success-detail-section">
            <h3>Payment &amp; Delivery</h3>
            <p>Payment Method: ${esc(order.paymentMethod || "COD")}</p>
            <p>Payment Status: ${esc(order.paymentStatus || "Pending")}</p>
            <p>Order Status: ${esc(order.orderStatus || "Pending")}</p>
        </div>

        <div class="success-total-box">
            <div class="success-total-row">
                <span>Subtotal</span>
                <span>${formatPrice(subtotal)}</span>
            </div>

            <div class="success-total-row">
                <span>Shipping</span>
                <span>${shipping === 0 ? "FREE" : formatPrice(shipping)}</span>
            </div>

            <div class="success-total-row">
                <span>Discount ${order.couponCode ? `(${esc(order.couponCode)})` : ""}</span>
                <span>${discount > 0 ? `-${formatPrice(discount)}` : formatPrice(0)}</span>
            </div>

            <div class="success-total-row final-total">
                <span>Total Amount</span>
                <span>${formatPrice(total)}</span>
            </div>
        </div>
    `;

    document.querySelectorAll(".success-product img").forEach(img => {
        img.addEventListener("error", function () {
            this.style.display = "none";
        });
    });
}

loadOrderDetails();
