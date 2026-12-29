
const express = require("express");
const router = express.Router();

const Order = require("../models/order");
const { protect, adminOnly } = require("../middleware/authMiddleware");
const { reserveStockForItems, restoreStockForOrder } = require("../utils/inventoryHelper");

// ALL ADMIN ROUTES REQUIRE ADMIN LOGIN
router.use(protect, adminOnly);

// GET ALL ORDERS
router.get("/", async (req, res) => {
    try {
        const orders = await Order.find()
            .sort({ createdAt: -1 });

        res.status(200).json(orders);

    } catch (error) {
        console.error("Admin fetch orders error:", error);

        res.status(500).json({
            message: "Failed to fetch orders."
        });
    }
});

// UPDATE ORDER STATUS
router.patch("/:id/status", async (req, res) => {
    try {
        const { orderStatus } = req.body;

        const allowedStatuses = [
            "Pending",
            "Confirmed",
            "Shipped",
            "Delivered",
            "Cancelled"
        ];

        if (!allowedStatuses.includes(orderStatus)) {
            return res.status(400).json({
                message: "Invalid order status."
            });
        }

        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({
                message: "Order not found."
            });
        }

        const previousStatus = order.orderStatus;

        if (previousStatus !== "Cancelled" && orderStatus === "Cancelled") {
            await restoreStockForOrder(order.items);
            order.cancelledAt = new Date();
        } else if (previousStatus === "Cancelled" && orderStatus !== "Cancelled") {
            try {
                await reserveStockForItems(order.items);
            } catch (stockErr) {
                return res.status(400).json({
                    message: `Cannot reactivate order: ${stockErr.message}`
                });
            }
            order.cancelledAt = undefined;
        }

        order.orderStatus = orderStatus;

        const updatedOrder = await order.save();

        res.status(200).json({
            message: "Order status updated successfully!",
            order: updatedOrder
        });

    } catch (error) {
        console.error("Update order status error:", error);

        res.status(500).json({
            message: "Failed to update order status."
        });
    }
});

// UPDATE PAYMENT STATUS
router.patch("/:id/payment", async (req, res) => {
    try {
        const { paymentStatus } = req.body;

        const allowedPaymentStatuses = [
            "Pending",
            "Paid"
        ];

        if (!allowedPaymentStatuses.includes(paymentStatus)) {
            return res.status(400).json({
                message: "Invalid payment status."
            });
        }

        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.status(404).json({
                message: "Order not found."
            });
        }

        order.paymentStatus = paymentStatus;

        const updatedOrder = await order.save();

        res.status(200).json({
            message: "Payment status updated successfully!",
            order: updatedOrder
        });

    } catch (error) {
        console.error("Update payment status error:", error);

        res.status(500).json({
            message: "Failed to update payment status."
        });
    }
});

module.exports = router;
