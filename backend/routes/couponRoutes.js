const express = require("express");
const router = express.Router();
const Coupon = require("../models/Coupon");
const { validateCouponForSubtotal } = require("../utils/couponHelper");

// LIST ACTIVE COUPONS FOR CHECKOUT
router.get("/available", async (req, res) => {
    try {
        const coupons = await Coupon.find({
            isActive: true,
            expiryDate: { $gte: new Date() }
        })
            .select("code description discountType discountValue minOrderValue maxDiscount expiryDate usageLimit usageCount")
            .sort({ expiryDate: 1 })
            .lean();

        const availableCoupons = coupons
            .filter(coupon =>
                coupon.usageLimit === null ||
                coupon.usageLimit === undefined ||
                coupon.usageCount < coupon.usageLimit
            )
            .map(({
                code,
                description,
                discountType,
                discountValue,
                minOrderValue,
                maxDiscount,
                expiryDate
            }) => ({
                code,
                description,
                discountType,
                discountValue,
                minOrderValue,
                maxDiscount,
                expiryDate
            }));

        res.status(200).json(availableCoupons);
    } catch (error) {
        console.error("Fetch available coupons error:", error);
        res.status(500).json({ message: "Failed to fetch available coupons." });
    }
});

// VALIDATE COUPON CODE DURING CHECKOUT
router.post("/validate", async (req, res) => {
    try {
        const { code, subtotal } = req.body;
        const result = await validateCouponForSubtotal(code, subtotal);

        if (result.error) {
            return res.status(result.status || 400).json({
                valid: false,
                message: result.error
            });
        }

        res.status(200).json({
            valid: true,
            code: result.coupon.code,
            discountType: result.coupon.discountType,
            discountValue: result.coupon.discountValue,
            discountAmount: result.discountAmount,
            message: `Coupon "${result.coupon.code}" applied! You save ₹${result.discountAmount.toLocaleString("en-IN")}.`
        });
    } catch (error) {
        console.error("Coupon validation error:", error);
        res.status(500).json({ valid: false, message: "Failed to validate coupon." });
    }
});

module.exports = router;
