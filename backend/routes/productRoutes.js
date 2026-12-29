const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Product = require("../models/Product");

// GET all products + filters + sorting
router.get("/", async (req, res) => {
    try {
        const {
            collection,
            category,
            name,
            search,
            tag,
            minPrice,
            maxPrice,
            sort,
            includeUnavailable
        } = req.query;

        const filter = {};

        if (includeUnavailable !== "true") {
            filter.isAvailable = { $ne: false };
        }

        if (collection) {
            filter.productCollection = collection;
        }

        if (category) {
            filter.category = category;
        }

        if (tag) {
            filter.styleTag = { $regex: tag, $options: "i" };
        }

        const searchTerm = (search || name || "").trim();
        if (searchTerm) {
            filter.$or = [
                { name: { $regex: searchTerm, $options: "i" } },
                { category: { $regex: searchTerm, $options: "i" } },
                { productCollection: { $regex: searchTerm, $options: "i" } },
                { styleTag: { $regex: searchTerm, $options: "i" } }
            ];
        }

        if (minPrice !== undefined || maxPrice !== undefined) {
            filter.price = {};
            if (minPrice !== undefined && minPrice !== "") {
                filter.price.$gte = Number(minPrice);
            }
            if (maxPrice !== undefined && maxPrice !== "") {
                filter.price.$lte = Number(maxPrice);
            }
        }

        let sortOption = { createdAt: -1 };
        if (sort === "low-high") sortOption = { price: 1 };
        else if (sort === "high-low") sortOption = { price: -1 };
        else if (sort === "newest") sortOption = { createdAt: -1 };

        const products = await Product.find(filter).sort(sortOption);
        res.json(products);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// GET product by search term
router.get("/search", async (req, res) => {
    try {
        const term = (req.query.name || req.query.q || "").trim();
        if (!term) {
            return res.json([]);
        }

        const products = await Product.find({
            isAvailable: { $ne: false },
            $or: [
                { name: { $regex: term, $options: "i" } },
                { category: { $regex: term, $options: "i" } },
                { productCollection: { $regex: term, $options: "i" } }
            ]
        });

        res.json(products);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

// GET single product by ID
router.get("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Product not found" });
        }

        const product = await Product.findById(req.params.id);

        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        res.json(product);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
