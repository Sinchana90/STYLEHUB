
const API_URL = "https://stylehub-backend-fg8b.onrender.com/api/admin/orders";

const ordersContainer = document.getElementById("orders-container");
const totalOrdersElement = document.getElementById("total-orders");
const pendingOrdersElement = document.getElementById("pending-orders");
const deliveredOrdersElement = document.getElementById("delivered-orders");

const orderSearchInput = document.getElementById("order-search");
const orderStatusFilter = document.getElementById("order-status-filter");

let allOrders = [];

// ESCAPE HTML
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

// FETCH ORDERS
async function fetchOrders() {
    try {
        const token = localStorage.getItem("stylehubToken");

        if (!token) {
            alert("Please login as admin.");
            window.location.href = "login.html";
            return;
        }

        const response = await fetch(API_URL, {
            headers: {
                Authorization: `Bearer ${token}`
            }
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Failed to fetch orders");
        }

        allOrders = Array.isArray(data) ? data : [];

        displaySummary(allOrders);
        applyOrderFilters();

    } catch (error) {
        console.error("Fetch orders error:", error);
        ordersContainer.innerHTML =
            `<p class="no-orders-message">Unable to load orders. Please check your server.</p>`;
    }
}

// SUMMARY
function displaySummary(orders) {
    totalOrdersElement.textContent = orders.length;

    pendingOrdersElement.textContent = orders.filter(
        order => order.orderStatus?.toLowerCase() === "pending"
    ).length;

    deliveredOrdersElement.textContent = orders.filter(
        order => order.orderStatus?.toLowerCase() === "delivered"
    ).length;
}

// SEARCH + FILTER
function applyOrderFilters() {
    const searchText = orderSearchInput.value.trim().toLowerCase();
    const selectedStatus = orderStatusFilter.value.toLowerCase();

    const filteredOrders = allOrders.filter(order => {
        // Customer details are stored in order.customer
        const customerName = order.customer?.name || "";
        const orderId = order._id || order.id || "";

        const matchesSearch =
            customerName.toLowerCase().includes(searchText) ||
            orderId.toLowerCase().includes(searchText);

        const matchesStatus =
            selectedStatus === "all" ||
            order.orderStatus?.toLowerCase() === selectedStatus;

        return matchesSearch && matchesStatus;
    });

    displayOrders(filteredOrders);
}

// DISPLAY ORDERS
function displayOrders(orders) {
    if (!orders.length) {
        ordersContainer.innerHTML =
            `<p class="no-orders-message">No orders found matching your search.</p>`;
        return;
    }

    ordersContainer.innerHTML = orders.map(order => {
        // FIXED: Read customer details from order.customer
        const customer = order.customer || {};

        const customerName = customer.name || "Customer";
        const customerEmail = customer.email || "N/A";
        const customerPhone = customer.phone || "N/A";

        const shipping = order.shippingAddress || {};

        const address = shipping.address || "N/A";
        const city = shipping.city || "";
        const state = shipping.state || "";
        const pincode = shipping.pincode || "";
        const landmark = shipping.landmark || "";

        const items = order.items || [];

        const subtotal = Number(order.subtotal || 0);
        const shippingCharge = Number(order.shippingCharge || 0);
        const discount = Number(order.discount || 0);
        const total = Number(order.totalAmount || 0);

        const paymentMethod = order.paymentMethod || "N/A";
        const paymentStatus = order.paymentStatus || "Pending";
        const orderStatus = order.orderStatus || "Pending";

        const orderDate = order.createdAt
            ? new Date(order.createdAt).toLocaleString()
            : "Date unavailable";

        return `
        <div class="admin-order-card">

            <div class="admin-order-top">
                <div>
                    <h4>Order #${escapeHTML(order._id || order.id || "N/A")}</h4>
                    <p class="admin-order-date">${escapeHTML(orderDate)}</p>
                </div>

                <span class="order-status status-${escapeHTML(orderStatus.toLowerCase())}">
                    ${escapeHTML(orderStatus)}
                </span>
            </div>

            <div class="admin-order-customer">
                <h4>Customer Details</h4>
                <p><strong>Name:</strong> ${escapeHTML(customerName)}</p>
                <p><strong>Email:</strong> ${escapeHTML(customerEmail)}</p>
                <p><strong>Phone:</strong> ${escapeHTML(customerPhone)}</p>
            </div>

            <div class="admin-order-shipping">
                <h4>Shipping Address</h4>
                <p>
                    ${escapeHTML(address)}<br>
                    ${escapeHTML(city)} ${escapeHTML(state)} ${escapeHTML(pincode)}
                    ${landmark ? `<br>Landmark: ${escapeHTML(landmark)}` : ""}
                </p>
            </div>

            <div class="admin-order-items">
                ${items.map(item => {
                    const itemName = item.name || "Product";
                    const itemImage = item.image || "";
                    const itemSize = item.size || "N/A";
                    const itemQuantity = Number(item.quantity || 1);
                    const itemPrice = Number(item.price || 0);

                    return `
                    <div class="admin-order-item">
                        <img src="${escapeHTML(itemImage)}"
                            alt="${escapeHTML(itemName)}"
                            onerror="this.style.display='none'">

                        <div class="admin-order-item-details">
                            <h4>${escapeHTML(itemName)}</h4>
                            <p>Size: ${escapeHTML(itemSize)}</p>
                            <p>Quantity: ${itemQuantity}</p>
                            <p>Price: ₹${itemPrice.toFixed(2)}</p>
                        </div>
                    </div>
                    `;
                }).join("")}
            </div>

            <div class="admin-order-total">
                <p>Subtotal: ₹${subtotal.toFixed(2)}</p>
                <p>Shipping: ₹${shippingCharge.toFixed(2)}</p>
                ${discount ? `<p>Discount: -₹${discount.toFixed(2)}</p>` : ""}
                <h3>Total: ₹${total.toFixed(2)}</h3>
            </div>

            <div class="admin-order-payment">
                <p><strong>Payment Method:</strong> ${escapeHTML(paymentMethod)}</p>
                <p><strong>Payment Status:</strong> ${escapeHTML(paymentStatus)}</p>
            </div>

            <div class="admin-order-controls">

                <div class="order-control-group">
                    <label>Update Order Status</label>
                    <select class="status-select"
                        data-order-id="${escapeHTML(order._id || order.id)}">
                        ${["Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"].map(status => `
                            <option value="${status}" ${orderStatus === status ? "selected" : ""}>
                                ${status}
                            </option>
                        `).join("")}
                    </select>
                </div>

                <div class="order-control-group">
                    <label>Update Payment Status</label>
                    <select class="payment-select"
                        data-order-id="${escapeHTML(order._id || order.id)}">
                        ${["Pending", "Paid"].map(status => `
                            <option value="${status}" ${paymentStatus === status ? "selected" : ""}>
                                ${status}
                            </option>
                        `).join("")}
                    </select>
                </div>

            </div>

        </div>
        `;
    }).join("");
}

// UPDATE ORDER STATUS
async function updateOrderStatus(orderId, orderStatus) {
    try {
        const token = localStorage.getItem("stylehubToken");

        const response = await fetch(`${API_URL}/${orderId}/status`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ orderStatus })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Failed to update order status");
        }

        alert("Order status updated successfully!");
        await fetchOrders();

    } catch (error) {
        console.error("Update order status error:", error);
        alert(error.message || "Unable to update order status.");
        await fetchOrders();
    }
}

// UPDATE PAYMENT STATUS
async function updatePaymentStatus(orderId, paymentStatus) {
    try {
        const token = localStorage.getItem("stylehubToken");

        const response = await fetch(`${API_URL}/${orderId}/payment`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ paymentStatus })
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Failed to update payment status");
        }

        alert("Payment status updated successfully!");
        await fetchOrders();

    } catch (error) {
        console.error("Update payment status error:", error);
        alert(error.message || "Unable to update payment status.");
        await fetchOrders();
    }
}

// EVENT LISTENER - ORDER STATUS & PAYMENT
ordersContainer.addEventListener("change", async (event) => {
    const target = event.target;

    if (target.classList.contains("status-select")) {
        const orderId = target.dataset.orderId;
        const newStatus = target.value;

        target.disabled = true;
        await updateOrderStatus(orderId, newStatus);
    }

    else if (target.classList.contains("payment-select")) {
        const orderId = target.dataset.orderId;
        const newPaymentStatus = target.value;

        target.disabled = true;
        await updatePaymentStatus(orderId, newPaymentStatus);
    }
});

// SEARCH LISTENER
orderSearchInput.addEventListener("input", applyOrderFilters);

// FILTER LISTENER
orderStatusFilter.addEventListener("change", applyOrderFilters);

// INITIAL LOAD
fetchOrders();
