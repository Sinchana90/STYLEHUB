const mongoose = require("mongoose");

const productSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        price: {
            type: Number,
            required: true,
            min: 0
        },

        category: {
            type: String,
            required: true,
            trim: true
        },

        productCollection: {
            type: String,
            required: true,
            enum: ["Men", "Women"]
        },

        image: {
            type: String,
            default: ""
        },

        images: {
            type: [String],
            default: []
        },

        description: {
            type: String,
            default: "A timeless style thoughtfully crafted for comfort, elegance, and everyday versatility."
        },

        sizes: {
            type: [String],
            default: ["XS", "S", "M", "L", "XL", "XXL"]
        },

        stock: {
            type: Number,
            default: 25,
            min: 0
        },

        stockBySize: {
            type: Map,
            of: Number,
            default: {}
        },

        lowStockThreshold: {
            type: Number,
            default: 5,
            min: 0
        },

        isAvailable: {
            type: Boolean,
            default: true
        },

        styleTag: {
            type: String,
            default: "Casual",
            trim: true
        },

        featured: {
            type: Boolean,
            default: false
        },

        isNewArrival: {
            type: Boolean,
            default: true
        },

        isBestSeller: {
            type: Boolean,
            default: false
        }
    },
    {
        timestamps: true
    }
);

const Product = mongoose.model("Product", productSchema);

module.exports = Product;
