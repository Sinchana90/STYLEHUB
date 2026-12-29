const express = require("express");
const router = express.Router();
const Order = require("../models/order");
const { protect, adminOnly } = require("../middleware/authMiddleware");

router.use(protect, adminOnly);

// GET REAL SALES REPORT DATA WITH OPTIONAL DATE RANGE
router.get("/sales", async (req, res) => {
    try {
        const { startDate, endDate } = req.query;
        const filter = {};

        if (startDate || endDate) {
            filter.createdAt = {};
            if (startDate) {
                filter.createdAt.$gte = new Date(startDate);
            }
            if (endDate) {
                const end = new Date(endDate);
                end.setHours(23, 59, 59, 999);
                filter.createdAt.$lte = end;
            }
        }

        const orders = await Order.find(filter).sort({ createdAt: 1 });

        let deliveredOrders = 0;
        let pendingOrders = 0;
        let confirmedOrders = 0;
        let shippedOrders = 0;
        let cancelledOrders = 0;
        let totalRevenue = 0;
        let activePipelineRevenue = 0;

        const dailyMap = {};
        const productSalesMap = {};

        for (const order of orders) {
            const status = order.orderStatus || "Pending";
            const amount = Number(order.totalAmount || 0);

            if (status === "Delivered") {
                deliveredOrders++;
                totalRevenue += amount;
            } else if (status === "Pending") {
                pendingOrders++;
            } else if (status === "Confirmed") {
                confirmedOrders++;
            } else if (status === "Shipped") {
                shippedOrders++;
            } else if (status === "Cancelled") {
                cancelledOrders++;
            }

            if (status !== "Cancelled") {
                activePipelineRevenue += amount;

                const dayKey = order.createdAt
                    ? new Date(order.createdAt).toISOString().split("T")[0]
                    : "Unknown";
                if (!dailyMap[dayKey]) {
                    dailyMap[dayKey] = { date: dayKey, orders: 0, revenue: 0 };
                }
                dailyMap[dayKey].orders += 1;
                if (status === "Delivered") {
                    dailyMap[dayKey].revenue += amount;
                }

                for (const item of order.items || []) {
                    const key = (item.productId ? item.productId.toString() : item.name) || "unknown";
                    if (!productSalesMap[key]) {
                        productSalesMap[key] = {
                            productId: item.productId || null,
                            name: item.name || "Product",
                            category: item.category || "",
                            unitsSold: 0,
                            revenue: 0
                        };
                    }
                    const qty = Number(item.quantity || 1);
                    productSalesMap[key].unitsSold += qty;
                    productSalesMap[key].revenue += Number(item.price || 0) * qty;
                }
            }
        }

        const dailyTrends = Object.values(dailyMap).sort((a, b) => a.date.localeCompare(b.date));
        const bestSellingProducts = Object.values(productSalesMap)
            .sort((a, b) => b.unitsSold - a.unitsSold || b.revenue - a.revenue)
            .slice(0, 10);

        res.status(200).json({
            summary: {
                totalOrders: orders.length,
                deliveredOrders,
                pendingOrders,
                confirmedOrders,
                shippedOrders,
                cancelledOrders,
                totalRevenue,
                activePipelineRevenue
            },
            dailyTrends,
            bestSellingProducts
        });
    } catch (error) {
        console.error("Sales report error:", error);
        res.status(500).json({ message: "Failed to generate sales report." });
    }
});

module.exports = router;
