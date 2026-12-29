const Coupon = require("../models/Coupon");

async function validateCouponForSubtotal(rawCode, subtotal) {
    const code = (rawCode || "").trim().toUpperCase();
    if (!code) {
        return { error: "Please enter a coupon code.", status: 400 };
    }

    const coupon = await Coupon.findOne({ code });
    if (!coupon) {
        return { error: "Invalid coupon code.", status: 404 };
    }

    if (!coupon.isActive) {
        return { error: "This coupon is currently inactive.", status: 400 };
    }

    if (coupon.expiryDate && new Date(coupon.expiryDate) < new Date()) {
        return { error: "This coupon has expired.", status: 400 };
    }

    if (coupon.usageLimit !== null && coupon.usageLimit !== undefined && coupon.usageCount >= coupon.usageLimit) {
        return { error: "This coupon has reached its usage limit.", status: 400 };
    }

    const orderSubtotal = Number(subtotal) || 0;
    if (orderSubtotal < (coupon.minOrderValue || 0)) {
        return {
            error: `Minimum order value of ₹${coupon.minOrderValue} required for this coupon.`,
            status: 400
        };
    }

    let discountAmount = 0;
    if (coupon.discountType === "percentage") {
        discountAmount = Math.round((orderSubtotal * coupon.discountValue) / 100);
        if (coupon.maxDiscount && discountAmount > coupon.maxDiscount) {
            discountAmount = coupon.maxDiscount;
        }
    } else {
        discountAmount = coupon.discountValue;
    }

    discountAmount = Math.max(0, Math.min(orderSubtotal, discountAmount));

    return {
        coupon,
        discountAmount
    };
}

module.exports = { validateCouponForSubtotal };
