
const API_URL = "https://stylehub-backend-fg8b.onrender.com/api/admin/orders";

const totalOrdersElement = document.getElementById("stat-total-orders");
const totalRevenueElement = document.getElementById("stat-total-revenue");
const pendingOrdersElement = document.getElementById("stat-pending-orders");
const deliveredOrdersElement = document.getElementById("stat-delivered-orders");
const recentOrdersContainer = document.getElementById("recent-orders-container");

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

// FORMAT CURRENCY
function formatCurrency(amount) {
    return Number(amount || 0).toLocaleString("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2
    });
}

// FETCH ORDERS
async function fetchDashboardData() {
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
            throw new Error(data.message || "Failed to fetch dashboard data");
        }

        const orders = Array.isArray(data) ? data : [];

        updateStatistics(orders);
        displayRecentOrders(orders);

    } catch (error) {
        console.error("Dashboard error:", error);

        totalOrdersElement.textContent = "—";
        totalRevenueElement.textContent = "—";
        pendingOrdersElement.textContent = "—";
        deliveredOrdersElement.textContent = "—";

        recentOrdersContainer.innerHTML = `
            <p class="dashboard-loading">
                Unable to load dashboard data. Please check your backend server.
            </p>
        `;
    }
}

// UPDATE STATISTICS
function updateStatistics(orders) {
    const totalOrders = orders.length;

    const pendingOrders = orders.filter(order =>
        order.orderStatus?.toLowerCase() === "pending"
    ).length;

    const deliveredOrders = orders.filter(order =>
        order.orderStatus?.toLowerCase() === "delivered"
    ).length;

    // Revenue calculated from delivered orders only
    const totalRevenue = orders
        .filter(order => order.orderStatus?.toLowerCase() === "delivered")
        .reduce((sum, order) => sum + Number(order.totalAmount || 0), 0);

    totalOrdersElement.textContent = totalOrders;
    totalRevenueElement.textContent = formatCurrency(totalRevenue);
    pendingOrdersElement.textContent = pendingOrders;
    deliveredOrdersElement.textContent = deliveredOrders;
}

// DISPLAY RECENT ORDERS
function displayRecentOrders(orders) {
    if (!orders.length) {
        recentOrdersContainer.innerHTML = `
            <p class="dashboard-loading">
                No orders have been placed yet.
            </p>
        `;
        return;
    }

    // Sort newest first
    const recentOrders = [...orders]
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .slice(0, 5);

    recentOrdersContainer.innerHTML = `
        <div class="recent-orders-table-wrapper">
            <table class="recent-orders-table">
                <thead>
                    <tr>
                        <th>Order ID</th>
                        <th>Customer</th>
                        <th>Date</th>
                        <th>Total</th>
                        <th>Status</th>
                    </tr>
                </thead>

                <tbody>
                    ${recentOrders.map(order => {
                        const customerName = order.customer?.name || "Customer";
                        const orderId = order._id || order.id || "";
                        const orderDate = order.createdAt
                            ? new Date(order.createdAt).toLocaleDateString("en-IN")
                            : "N/A";

                        const orderStatus = order.orderStatus || "Pending";

                        return `
                            <tr>
                                <td>
                                    <a href="admin-orders.html" class="recent-order-id">
                                        #${escapeHTML(orderId)}
                                    </a>
                                </td>
                                <td>${escapeHTML(customerName)}</td>
                                <td>${escapeHTML(orderDate)}</td>
                                <td>${formatCurrency(order.totalAmount)}</td>
                                <td>
                                    <span class="recent-order-status status-${escapeHTML(orderStatus.toLowerCase())}">
                                        ${escapeHTML(orderStatus)}
                                    </span>
                                </td>
                            </tr>
                        `;
                    }).join("")}
                </tbody>
            </table>
        </div>
    `;
}

// INITIAL LOAD
fetchDashboardData();
