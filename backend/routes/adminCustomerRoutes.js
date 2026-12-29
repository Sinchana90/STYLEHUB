const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const User = require("../models/user");
const Order = require("../models/order");
const { protect, adminOnly } = require("../middleware/authMiddleware");

router.use(protect, adminOnly);

// GET ALL CUSTOMERS WITH ORDER SUMMARY (NO PASSWORDS)
router.get("/", async (req, res) => {
    try {
        const [users, orders] = await Promise.all([
            User.find({ role: "customer" }).select("-password").sort({ createdAt: -1 }),
            Order.find().select("user totalAmount orderStatus createdAt")
        ]);

        const statsByUser = {};
        for (const o of orders) {
            if (!o.user) continue;
            const uid = o.user.toString();
            if (!statsByUser[uid]) {
                statsByUser[uid] = { orderCount: 0, totalSpent: 0, lastOrderAt: null };
            }
            statsByUser[uid].orderCount += 1;
            if (o.orderStatus !== "Cancelled") {
                statsByUser[uid].totalSpent += Number(o.totalAmount || 0);
            }
            if (!statsByUser[uid].lastOrderAt || new Date(o.createdAt) > new Date(statsByUser[uid].lastOrderAt)) {
                statsByUser[uid].lastOrderAt = o.createdAt;
            }
        }

        const customers = users.map(u => {
            const st = statsByUser[u._id.toString()] || { orderCount: 0, totalSpent: 0, lastOrderAt: null };
            return {
                _id: u._id,
                name: u.name,
                email: u.email,
                phone: u.phone || "",
                addressesCount: Array.isArray(u.addresses) ? u.addresses.length : 0,
                createdAt: u.createdAt,
                orderCount: st.orderCount,
                totalSpent: st.totalSpent,
                lastOrderAt: st.lastOrderAt
            };
        });

        res.status(200).json(customers);
    } catch (error) {
        console.error("Admin get customers error:", error);
        res.status(500).json({ message: "Failed to fetch customers." });
    }
});

// GET SINGLE CUSTOMER DETAILS & ORDER HISTORY (NO PASSWORD)
router.get("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Customer not found." });
        }

        const customer = await User.findById(req.params.id).select("-password");
        if (!customer) {
            return res.status(404).json({ message: "Customer not found." });
        }

        const orders = await Order.find({ user: customer._id }).sort({ createdAt: -1 });

        res.status(200).json({
            customer,
            orders
        });
    } catch (error) {
        console.error("Admin get customer detail error:", error);
        res.status(500).json({ message: "Failed to fetch customer details." });
    }
});

module.exports = router;
