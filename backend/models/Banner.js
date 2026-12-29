const mongoose = require("mongoose");

const bannerSchema = new mongoose.Schema(
    {
        heading: {
            type: String,
            required: true,
            trim: true
        },
        description: {
            type: String,
            default: "",
            trim: true
        },
        image: {
            type: String,
            default: "",
            trim: true
        },
        buttonText: {
            type: String,
            default: "Shop Now",
            trim: true
        },
        buttonLink: {
            type: String,
            default: "shop.html",
            trim: true
        },
        placement: {
            type: String,
            enum: ["promo", "hero"],
            default: "promo"
        },
        isActive: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model("Banner", bannerSchema);
