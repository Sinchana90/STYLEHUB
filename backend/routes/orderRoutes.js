const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const crypto = require("crypto");
const Razorpay = require("razorpay");

const Order = require("../models/order");
const Product = require("../models/Product");
const Coupon = require("../models/Coupon");
const { protect } = require("../middleware/authMiddleware");
const {
    reserveStockForItems,
    restoreReservedItems,
    restoreStockForOrder
} = require("../utils/inventoryHelper");
const { validateCouponForSubtotal } = require("../utils/couponHelper");

const FREE_SHIPPING_LIMIT = 2000;
const SHIPPING_CHARGE = 99;

function getRazorpayClient() {
    const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET } = process.env;
    if (!RAZORPAY_KEY_ID || !RAZORPAY_KEY_SECRET) {
        return null;
    }

    return new Razorpay({
        key_id: RAZORPAY_KEY_ID,
        key_secret: RAZORPAY_KEY_SECRET
    });
}

// PLACE NEW ORDER (LOGIN REQUIRED)
router.post("/", protect, async (req, res) => {
    let reserved = [];

    try {
        const {
            customer,
            shippingAddress,
            items,
            paymentMethod,
            couponCode
        } = req.body;
        const selectedPaymentMethod = paymentMethod || "COD";

        if (!["COD", "Razorpay"].includes(selectedPaymentMethod)) {
            return res.status(400).json({ message: "Invalid payment method." });
        }

        if (selectedPaymentMethod === "Razorpay" && !getRazorpayClient()) {
            return res.status(503).json({
                message: "Online payments are not configured. Please choose Cash on Delivery."
            });
        }

        if (
            !customer ||
            !(customer.name || "").trim() ||
            !(customer.email || "").trim() ||
            !(customer.phone || "").trim() ||
            !shippingAddress ||
            !(shippingAddress.address || "").trim() ||
            !(shippingAddress.city || "").trim() ||
            !(shippingAddress.state || "").trim() ||
            !(shippingAddress.pincode || "").trim() ||
            !Array.isArray(items) ||
            items.length === 0
        ) {
            return res.status(400).json({
                message: "Please provide all required order details."
            });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(customer.email.trim())) {
            return res.status(400).json({ message: "Please provide a valid email address." });
        }

        if (!/^[0-9]{10}$/.test(customer.phone.trim())) {
            return res.status(400).json({ message: "Please provide a valid 10-digit phone number." });
        }

        if (!/^[0-9]{6}$/.test(shippingAddress.pincode.trim())) {
            return res.status(400).json({ message: "Please provide a valid 6-digit PIN code." });
        }

        // Verify items against MongoDB Product prices and build canonical order items
        const verifiedItems = [];
        let calculatedSubtotal = 0;

        for (const rawItem of items) {
            const qty = Number(rawItem.quantity);
            if (!Number.isInteger(qty) || qty < 1 || qty > 10) {
                return res.status(400).json({
                    message: `Invalid quantity for "${rawItem.name || "item"}". Quantity must be between 1 and 10.`
                });
            }

            if (!rawItem.productId || !mongoose.Types.ObjectId.isValid(rawItem.productId)) {
                return res.status(400).json({
                    message: `Invalid product reference for "${rawItem.name || "item"}".`
                });
            }

            const product = await Product.findById(rawItem.productId);
            if (!product) {
                return res.status(404).json({
                    message: `Product "${rawItem.name || rawItem.productId}" was not found.`
                });
            }

            if (product.isAvailable === false) {
                return res.status(400).json({
                    message: `"${product.name}" is currently unavailable.`
                });
            }

            const itemPrice = Number(product.price);
            calculatedSubtotal += itemPrice * qty;

            verifiedItems.push({
                productId: product._id,
                name: product.name,
                image: product.image || rawItem.image || "",
                category: product.category || "",
                collection: product.productCollection || "",
                size: (rawItem.size || "").trim(),
                price: itemPrice,
                quantity: qty
            });
        }

        const shippingCharge = calculatedSubtotal >= FREE_SHIPPING_LIMIT ? 0 : SHIPPING_CHARGE;

        // Validate coupon on backend if supplied
        let discount = 0;
        let appliedCouponCode = "";
        let appliedCoupon = null;

        if (couponCode && String(couponCode).trim()) {
            const couponCheck = await validateCouponForSubtotal(couponCode, calculatedSubtotal);
            if (couponCheck.error) {
                return res.status(couponCheck.status || 400).json({
                    message: couponCheck.error
                });
            }
            discount = couponCheck.discountAmount;
            appliedCouponCode = couponCheck.coupon.code;
            appliedCoupon = couponCheck.coupon;
        }

        const totalAmount = Math.max(0, calculatedSubtotal + shippingCharge - discount);
        if (selectedPaymentMethod === "Razorpay" && totalAmount <= 0) {
            return res.status(400).json({
                message: "Online payment requires an order total greater than ₹0."
            });
        }

        // Atomically reserve stock (prevents overselling)
        try {
            reserved = await reserveStockForItems(verifiedItems);
        } catch (stockError) {
            return res.status(409).json({
                message: stockError.message || "Insufficient stock for one or more items."
            });
        }

        const newOrder = new Order({
            user: req.user._id,
            customer: {
                name: customer.name.trim(),
                email: customer.email.trim().toLowerCase(),
                phone: customer.phone.trim()
            },
            shippingAddress: {
                address: shippingAddress.address.trim(),
                city: shippingAddress.city.trim(),
                state: shippingAddress.state.trim(),
                pincode: shippingAddress.pincode.trim(),
                landmark: (shippingAddress.landmark || "").trim()
            },
            items: verifiedItems,
            subtotal: calculatedSubtotal,
            shippingCharge,
            discount,
            couponCode: appliedCouponCode,
            totalAmount,
            paymentMethod: selectedPaymentMethod
        });

        const savedOrder = await newOrder.save();
        let razorpayOrder;

        if (selectedPaymentMethod === "Razorpay") {
            try {
                razorpayOrder = await getRazorpayClient().orders.create({
                    amount: Math.round(totalAmount * 100),
                    currency: "INR",
                    receipt: savedOrder._id.toString()
                });
                savedOrder.razorpayOrderId = razorpayOrder.id;
                await savedOrder.save();
            } catch (error) {
                await Order.deleteOne({ _id: savedOrder._id });
                await restoreReservedItems(reserved);
                reserved = [];
                throw error;
            }
        }

        if (appliedCoupon) {
            await Coupon.updateOne(
                { _id: appliedCoupon._id },
                { $inc: { usageCount: 1 } }
            ).catch(() => {});
        }

        res.status(201).json({
            message: "Order placed successfully!",
            order: savedOrder,
            ...(razorpayOrder && {
                razorpay: {
                    keyId: process.env.RAZORPAY_KEY_ID,
                    orderId: razorpayOrder.id,
                    amount: razorpayOrder.amount,
                    currency: razorpayOrder.currency
                }
            })
        });
    } catch (error) {
        if (reserved.length > 0) {
            await restoreReservedItems(reserved);
        }
        console.error("Place order error:", error);
        res.status(500).json({
            message: "Failed to place order."
        });
    }
});

// VERIFY RAZORPAY CHECKOUT SIGNATURE AND CONFIRM PAYMENT
router.post("/:id/razorpay/verify", protect, async (req, res) => {
    try {
        const {
            razorpay_order_id: razorpayOrderId,
            razorpay_payment_id: razorpayPaymentId,
            razorpay_signature: razorpaySignature
        } = req.body;

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Order not found." });
        }

        const razorpay = getRazorpayClient();
        if (!razorpay) {
            return res.status(503).json({ message: "Online payments are not configured." });
        }

        const order = await Order.findOne({
            _id: req.params.id,
            user: req.user._id
        });
        if (!order || order.paymentMethod !== "Razorpay" || order.razorpayOrderId !== razorpayOrderId) {
            return res.status(404).json({ message: "Payment order not found." });
        }

        if (!razorpayPaymentId || !/^[a-f0-9]{64}$/i.test(razorpaySignature || "")) {
            return res.status(400).json({ message: "Invalid payment verification details." });
        }

        const expectedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpayOrderId}|${razorpayPaymentId}`)
            .digest("hex");
        const expectedBuffer = Buffer.from(expectedSignature, "hex");
        const receivedBuffer = Buffer.from(razorpaySignature, "hex");

        if (
            expectedBuffer.length !== receivedBuffer.length ||
            !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
        ) {
            return res.status(400).json({ message: "Payment signature verification failed." });
        }

        if (order.paymentStatus === "Paid" && order.razorpayPaymentId === razorpayPaymentId) {
            return res.status(200).json({ message: "Payment already verified.", order });
        }

        if (order.paymentStatus !== "Pending" || order.orderStatus === "Cancelled") {
            return res.status(409).json({ message: "This order is no longer awaiting payment." });
        }

        let payment = await razorpay.payments.fetch(razorpayPaymentId);
        const expectedAmount = Math.round(order.totalAmount * 100);
        if (
            payment.order_id !== razorpayOrderId ||
            payment.amount !== expectedAmount ||
            payment.currency !== "INR"
        ) {
            return res.status(400).json({ message: "Payment details do not match this order." });
        }

        if (payment.status === "authorized") {
            payment = await razorpay.payments.capture(
                razorpayPaymentId,
                expectedAmount,
                "INR"
            );
        }

        if (payment.status !== "captured") {
            return res.status(409).json({ message: "Payment has not been captured." });
        }

        order.paymentStatus = "Paid";
        order.razorpayPaymentId = razorpayPaymentId;
        const updatedOrder = await order.save();

        res.status(200).json({
            message: "Payment verified successfully.",
            order: updatedOrder
        });
    } catch (error) {
        console.error("Razorpay payment verification error:", error);
        res.status(500).json({ message: "Unable to verify payment." });
    }
});

// GET LOGGED-IN USER'S ORDERS
router.get("/", protect, async (req, res) => {
    try {
        const orders = await Order.find({
            user: req.user._id
        }).sort({ createdAt: -1 });

        res.status(200).json(orders);
    } catch (error) {
        console.error("Fetch my orders error:", error);
        res.status(500).json({
            message: "Failed to fetch your orders."
        });
    }
});

// GET SINGLE ORDER (OWNER ONLY)
router.get("/:id", protect, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Order not found." });
        }

        const order = await Order.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!order) {
            return res.status(404).json({
                message: "Order not found."
            });
        }

        res.status(200).json(order);
    } catch (error) {
        res.status(500).json({
            message: "Failed to fetch order."
        });
    }
});

// CANCEL ORDER (OWNER ONLY, ALLOWED WHEN PENDING OR CONFIRMED)
router.patch("/:id/cancel", protect, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Order not found." });
        }

        const order = await Order.findOne({
            _id: req.params.id,
            user: req.user._id
        });

        if (!order) {
            return res.status(404).json({ message: "Order not found." });
        }

        if (order.paymentStatus === "Paid") {
            return res.status(400).json({
                message: "This order has already been paid. Contact support to request a refund."
            });
        }

        if (!["Pending", "Confirmed"].includes(order.orderStatus)) {
            return res.status(400).json({
                message: `Cannot cancel order once it is ${order.orderStatus}.`
            });
        }

        order.orderStatus = "Cancelled";
        order.cancelledAt = new Date();
        order.cancelReason = (req.body.reason || "Cancelled by customer").trim();

        const updatedOrder = await order.save();
        await restoreStockForOrder(order.items);

        res.status(200).json({
            message: "Order cancelled successfully and stock restored.",
            order: updatedOrder
        });
    } catch (error) {
        console.error("Cancel order error:", error);
        res.status(500).json({ message: "Failed to cancel order." });
    }
});

module.exports = router;
