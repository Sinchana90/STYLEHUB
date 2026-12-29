const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Category = require("../models/Category");
const Product = require("../models/Product");
const { protect, adminOnly } = require("../middleware/authMiddleware");

router.use(protect, adminOnly);

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// GET ALL CATEGORIES (MERGED WITH PRODUCT CATEGORIES)
router.get("/", async (req, res) => {
    try {
        const [savedCats, products] = await Promise.all([
            Category.find().sort({ name: 1 }),
            Product.find({}, "category productCollection")
        ]);

        // Ensure every category currently used by products exists in Category collection
        const existingNames = new Set(savedCats.map(c => c.name.toLowerCase()));
        for (const p of products) {
            const catName = (p.category || "").trim();
            if (catName && !existingNames.has(catName.toLowerCase())) {
                existingNames.add(catName.toLowerCase());
                const created = await Category.create({
                    name: catName,
                    productCollection: "All",
                    isActive: true
                }).catch(() => null);
                if (created) savedCats.push(created);
            }
        }

        const countMap = {};
        for (const p of products) {
            const key = (p.category || "").trim().toLowerCase();
            if (key) countMap[key] = (countMap[key] || 0) + 1;
        }

        const result = savedCats
            .map(c => ({
                _id: c._id,
                name: c.name,
                productCollection: c.productCollection,
                description: c.description,
                isActive: c.isActive,
                productCount: countMap[c.name.toLowerCase()] || 0
            }))
            .sort((a, b) => a.name.localeCompare(b.name));

        res.status(200).json(result);
    } catch (error) {
        console.error("Get categories error:", error);
        res.status(500).json({ message: "Failed to fetch categories." });
    }
});

// CREATE CATEGORY
router.post("/", async (req, res) => {
    try {
        const name = (req.body.name || "").trim();
        const productCollection = req.body.productCollection || "All";
        const description = (req.body.description || "").trim();

        if (!name) {
            return res.status(400).json({ message: "Category name is required." });
        }
        if (!["All", "Men", "Women"].includes(productCollection)) {
            return res.status(400).json({ message: "Collection scope must be All, Men, or Women." });
        }

        const existing = await Category.findOne({
            name: { $regex: `^${escapeRegex(name)}$`, $options: "i" }
        });
        if (existing) {
            return res.status(409).json({ message: `Category "${name}" already exists.` });
        }

        const category = await Category.create({
            name,
            productCollection,
            description,
            isActive: true
        });

        res.status(201).json({
            message: "Category created successfully!",
            category
        });
    } catch (error) {
        console.error("Create category error:", error);
        res.status(500).json({ message: "Failed to create category." });
    }
});

// UPDATE CATEGORY
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Category not found." });
        }

        const category = await Category.findById(req.params.id);
        if (!category) {
            return res.status(404).json({ message: "Category not found." });
        }

        const oldName = category.name;
        const newName = (req.body.name !== undefined ? req.body.name : category.name).trim();
        const productCollection = req.body.productCollection || category.productCollection;
        const description = req.body.description !== undefined ? req.body.description.trim() : category.description;
        const isActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : category.isActive;

        if (!newName) {
            return res.status(400).json({ message: "Category name cannot be empty." });
        }

        const duplicate = await Category.findOne({
            _id: { $ne: category._id },
            name: { $regex: `^${escapeRegex(newName)}$`, $options: "i" }
        });
        if (duplicate) {
            return res.status(409).json({ message: `Category "${newName}" already exists.` });
        }

        category.name = newName;
        category.productCollection = productCollection;
        category.description = description;
        category.isActive = isActive;
        await category.save();

        if (oldName !== newName) {
            await Product.updateMany(
                { category: { $regex: `^${escapeRegex(oldName)}$`, $options: "i" } },
                { $set: { category: newName } }
            );
        }

        res.status(200).json({
            message: "Category updated successfully!",
            category
        });
    } catch (error) {
        console.error("Update category error:", error);
        res.status(500).json({ message: "Failed to update category." });
    }
});

// DELETE CATEGORY
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Category not found." });
        }

        const category = await Category.findById(req.params.id);
        if (!category) {
            return res.status(404).json({ message: "Category not found." });
        }

        const linkedCount = await Product.countDocuments({
            category: { $regex: `^${escapeRegex(category.name)}$`, $options: "i" }
        });
        if (linkedCount > 0) {
            return res.status(400).json({
                message: `Cannot delete "${category.name}" because ${linkedCount} product(s) still use this category. Reassign those products first.`
            });
        }

        await category.deleteOne();
        res.status(200).json({ message: "Category deleted successfully!" });
    } catch (error) {
        console.error("Delete category error:", error);
        res.status(500).json({ message: "Failed to delete category." });
    }
});

module.exports = router;
