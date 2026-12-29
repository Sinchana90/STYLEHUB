const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Coupon = require("../models/Coupon");
const { protect, adminOnly } = require("../middleware/authMiddleware");

router.use(protect, adminOnly);

// GET ALL COUPONS
router.get("/", async (req, res) => {
    try {
        const coupons = await Coupon.find().sort({ createdAt: -1 });
        res.status(200).json(coupons);
    } catch (error) {
        console.error("Get coupons error:", error);
        res.status(500).json({ message: "Failed to fetch coupons." });
    }
});

// CREATE COUPON
router.post("/", async (req, res) => {
    try {
        const {
            code,
            description,
            discountType,
            discountValue,
            minOrderValue,
            maxDiscount,
            expiryDate,
            isActive,
            usageLimit
        } = req.body;

        const cleanCode = (code || "").trim().toUpperCase();
        const valueNum = Number(discountValue);

        if (!cleanCode || !discountType || Number.isNaN(valueNum) || valueNum <= 0 || !expiryDate) {
            return res.status(400).json({
                message: "Coupon code, discount type, positive value, and expiry date are required."
            });
        }

        if (!["percentage", "fixed"].includes(discountType)) {
            return res.status(400).json({ message: "Invalid discount type." });
        }

        if (discountType === "percentage" && valueNum > 90) {
            return res.status(400).json({ message: "Percentage discount cannot exceed 90%." });
        }

        const existing = await Coupon.findOne({ code: cleanCode });
        if (existing) {
            return res.status(409).json({ message: `Coupon "${cleanCode}" already exists.` });
        }

        const coupon = await Coupon.create({
            code: cleanCode,
            description: (description || "").trim(),
            discountType,
            discountValue: valueNum,
            minOrderValue: Math.max(0, Number(minOrderValue) || 0),
            maxDiscount: maxDiscount ? Math.max(0, Number(maxDiscount)) : null,
            expiryDate: new Date(expiryDate),
            isActive: isActive !== undefined ? Boolean(isActive) : true,
            usageLimit: usageLimit ? Math.max(1, Math.floor(Number(usageLimit))) : null
        });

        res.status(201).json({ message: "Coupon created successfully!", coupon });
    } catch (error) {
        console.error("Create coupon error:", error);
        res.status(500).json({ message: "Failed to create coupon." });
    }
});

// UPDATE COUPON
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Coupon not found." });
        }

        const coupon = await Coupon.findById(req.params.id);
        if (!coupon) return res.status(404).json({ message: "Coupon not found." });

        const {
            code,
            description,
            discountType,
            discountValue,
            minOrderValue,
            maxDiscount,
            expiryDate,
            isActive,
            usageLimit
        } = req.body;

        const cleanCode = (code !== undefined ? code : coupon.code).trim().toUpperCase();
        const duplicate = await Coupon.findOne({ _id: { $ne: coupon._id }, code: cleanCode });
        if (duplicate) {
            return res.status(409).json({ message: `Coupon "${cleanCode}" already exists.` });
        }

        const nextType = discountType || coupon.discountType;
        const nextVal = discountValue !== undefined ? Number(discountValue) : coupon.discountValue;
        if (!["percentage", "fixed"].includes(nextType) || Number.isNaN(nextVal) || nextVal <= 0) {
            return res.status(400).json({ message: "Invalid discount configuration." });
        }
        if (nextType === "percentage" && nextVal > 90) {
            return res.status(400).json({ message: "Percentage discount cannot exceed 90%." });
        }

        coupon.code = cleanCode;
        if (description !== undefined) coupon.description = description.trim();
        coupon.discountType = nextType;
        coupon.discountValue = nextVal;
        if (minOrderValue !== undefined) coupon.minOrderValue = Math.max(0, Number(minOrderValue) || 0);
        if (maxDiscount !== undefined) coupon.maxDiscount = maxDiscount ? Math.max(0, Number(maxDiscount)) : null;
        if (expiryDate) coupon.expiryDate = new Date(expiryDate);
        if (isActive !== undefined) coupon.isActive = Boolean(isActive);
        if (usageLimit !== undefined) coupon.usageLimit = usageLimit ? Math.max(1, Math.floor(Number(usageLimit))) : null;

        await coupon.save();
        res.status(200).json({ message: "Coupon updated successfully!", coupon });
    } catch (error) {
        console.error("Update coupon error:", error);
        res.status(500).json({ message: "Failed to update coupon." });
    }
});

// DELETE COUPON
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Coupon not found." });
        }
        const deleted = await Coupon.findByIdAndDelete(req.params.id);
        if (!deleted) return res.status(404).json({ message: "Coupon not found." });
        res.status(200).json({ message: "Coupon deleted successfully!" });
    } catch (error) {
        res.status(500).json({ message: "Failed to delete coupon." });
    }
});

module.exports = router;
