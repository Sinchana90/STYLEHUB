const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Product = require("../models/Product");
const { protect, adminOnly } = require("../middleware/authMiddleware");

router.use(protect, adminOnly);

function escapeRegex(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseSizes(rawSizes) {
    if (Array.isArray(rawSizes)) {
        return rawSizes.map(s => String(s).trim()).filter(Boolean);
    }
    if (typeof rawSizes === "string") {
        return rawSizes.split(",").map(s => s.trim()).filter(Boolean);
    }
    return ["XS", "S", "M", "L", "XL", "XXL"];
}

function parseStockBySize(rawMap) {
    if (!rawMap || typeof rawMap !== "object") return { map: {}, total: null };
    const clean = {};
    let sum = 0;
    let count = 0;
    for (const [k, v] of Object.entries(rawMap)) {
        const key = String(k).trim();
        if (!key) continue;
        const val = Math.max(0, Math.floor(Number(v) || 0));
        clean[key] = val;
        sum += val;
        count++;
    }
    return { map: clean, total: count > 0 ? sum : null };
}

// GET ALL PRODUCTS (ADMIN)
router.get("/", async (req, res) => {
    try {
        const products = await Product.find().sort({ createdAt: -1 });
        res.status(200).json(products);
    } catch (error) {
        console.error("Admin get products error:", error);
        res.status(500).json({ message: "Failed to fetch products." });
    }
});

// CREATE PRODUCT (ADMIN)
router.post("/", async (req, res) => {
    try {
        const {
            name,
            price,
            category,
            productCollection,
            image,
            images,
            description,
            sizes,
            stock,
            stockBySize,
            lowStockThreshold,
            isAvailable,
            styleTag,
            featured,
            isNewArrival,
            isBestSeller
        } = req.body;

        const trimmedName = (name || "").trim();
        const trimmedCategory = (category || "").trim();
        const numericPrice = Number(price);

        if (!trimmedName || !trimmedCategory || !productCollection) {
            return res.status(400).json({
                message: "Product name, category, and collection are required."
            });
        }

        if (!["Men", "Women"].includes(productCollection)) {
            return res.status(400).json({
                message: "Collection must be either Men or Women."
            });
        }

        if (Number.isNaN(numericPrice) || numericPrice < 0) {
            return res.status(400).json({
                message: "Price must be a valid non-negative number."
            });
        }

        const duplicate = await Product.findOne({
            name: { $regex: `^${escapeRegex(trimmedName)}$`, $options: "i" },
            productCollection
        });

        if (duplicate) {
            return res.status(409).json({
                message: `A product named "${trimmedName}" already exists in the ${productCollection} collection.`
            });
        }

        const parsedSizes = parseSizes(sizes);
        const parsedStockMap = parseStockBySize(stockBySize);
        const finalStock = parsedStockMap.total !== null
            ? parsedStockMap.total
            : Math.max(0, Math.floor(Number(stock ?? 25)));

        const product = await Product.create({
            name: trimmedName,
            price: numericPrice,
            category: trimmedCategory,
            productCollection,
            image: (image || "").trim(),
            images: Array.isArray(images) ? images.map(u => String(u).trim()).filter(Boolean) : [],
            description: (description || "").trim() || undefined,
            sizes: parsedSizes.length ? parsedSizes : ["XS", "S", "M", "L", "XL", "XXL"],
            stock: finalStock,
            stockBySize: parsedStockMap.map,
            lowStockThreshold: Math.max(0, Math.floor(Number(lowStockThreshold ?? 5))),
            isAvailable: isAvailable !== undefined ? Boolean(isAvailable) : true,
            styleTag: (styleTag || "Casual").trim(),
            featured: Boolean(featured),
            isNewArrival: isNewArrival !== undefined ? Boolean(isNewArrival) : true,
            isBestSeller: Boolean(isBestSeller)
        });

        res.status(201).json({
            message: "Product created successfully!",
            product
        });
    } catch (error) {
        console.error("Create product error:", error);
        res.status(500).json({ message: "Failed to create product." });
    }
});

// UPDATE PRODUCT (ADMIN)
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Product not found." });
        }

        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ message: "Product not found." });
        }

        const {
            name,
            price,
            category,
            productCollection,
            image,
            images,
            description,
            sizes,
            stock,
            stockBySize,
            lowStockThreshold,
            isAvailable,
            styleTag,
            featured,
            isNewArrival,
            isBestSeller
        } = req.body;

        const trimmedName = (name !== undefined ? name : product.name).trim();
        const trimmedCategory = (category !== undefined ? category : product.category).trim();
        const nextCollection = productCollection !== undefined ? productCollection : product.productCollection;
        const numericPrice = price !== undefined ? Number(price) : product.price;

        if (!trimmedName || !trimmedCategory || !["Men", "Women"].includes(nextCollection)) {
            return res.status(400).json({ message: "Invalid product details." });
        }

        if (Number.isNaN(numericPrice) || numericPrice < 0) {
            return res.status(400).json({ message: "Price must be non-negative." });
        }

        const duplicate = await Product.findOne({
            _id: { $ne: product._id },
            name: { $regex: `^${escapeRegex(trimmedName)}$`, $options: "i" },
            productCollection: nextCollection
        });
        if (duplicate) {
            return res.status(409).json({
                message: `Another product named "${trimmedName}" already exists in ${nextCollection}.`
            });
        }

        product.name = trimmedName;
        product.price = numericPrice;
        product.category = trimmedCategory;
        product.productCollection = nextCollection;
        if (image !== undefined) product.image = String(image).trim();
        if (images !== undefined) {
            product.images = Array.isArray(images) ? images.map(u => String(u).trim()).filter(Boolean) : [];
        }
        if (description !== undefined) product.description = String(description).trim();
        if (sizes !== undefined) {
            const parsed = parseSizes(sizes);
            if (parsed.length) product.sizes = parsed;
        }
        if (stockBySize !== undefined) {
            const parsedMap = parseStockBySize(stockBySize);
            product.stockBySize = parsedMap.map;
            if (parsedMap.total !== null) {
                product.stock = parsedMap.total;
            } else if (stock !== undefined) {
                product.stock = Math.max(0, Math.floor(Number(stock) || 0));
            }
        } else if (stock !== undefined) {
            product.stock = Math.max(0, Math.floor(Number(stock) || 0));
        }

        if (lowStockThreshold !== undefined) {
            product.lowStockThreshold = Math.max(0, Math.floor(Number(lowStockThreshold) || 0));
        }
        if (isAvailable !== undefined) product.isAvailable = Boolean(isAvailable);
        if (styleTag !== undefined) product.styleTag = String(styleTag).trim() || "Casual";
        if (featured !== undefined) product.featured = Boolean(featured);
        if (isNewArrival !== undefined) product.isNewArrival = Boolean(isNewArrival);
        if (isBestSeller !== undefined) product.isBestSeller = Boolean(isBestSeller);

        const updated = await product.save();
        res.status(200).json({
            message: "Product updated successfully!",
            product: updated
        });
    } catch (error) {
        console.error("Update product error:", error);
        res.status(500).json({ message: "Failed to update product." });
    }
});

// UPDATE INVENTORY STOCK ONLY (ADMIN)
router.patch("/:id/stock", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Product not found." });
        }

        const product = await Product.findById(req.params.id);
        if (!product) {
            return res.status(404).json({ message: "Product not found." });
        }

        const { stock, stockBySize, lowStockThreshold, isAvailable } = req.body;

        if (stockBySize !== undefined) {
            const parsedMap = parseStockBySize(stockBySize);
            product.stockBySize = parsedMap.map;
            product.stock = parsedMap.total !== null
                ? parsedMap.total
                : Math.max(0, Math.floor(Number(stock ?? product.stock)));
        } else if (stock !== undefined) {
            const numericStock = Number(stock);
            if (Number.isNaN(numericStock) || numericStock < 0) {
                return res.status(400).json({ message: "Stock must be 0 or greater." });
            }
            product.stock = Math.floor(numericStock);
        }

        if (lowStockThreshold !== undefined) {
            product.lowStockThreshold = Math.max(0, Math.floor(Number(lowStockThreshold) || 0));
        }

        if (isAvailable !== undefined) {
            product.isAvailable = Boolean(isAvailable);
        }

        const updated = await product.save();
        res.status(200).json({
            message: "Inventory updated successfully!",
            product: updated
        });
    } catch (error) {
        console.error("Update stock error:", error);
        res.status(500).json({ message: "Failed to update inventory." });
    }
});

// DELETE PRODUCT (ADMIN)
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Product not found." });
        }

        const deleted = await Product.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return res.status(404).json({ message: "Product not found." });
        }

        res.status(200).json({
            message: "Product deleted successfully!"
        });
    } catch (error) {
        console.error("Delete product error:", error);
        res.status(500).json({ message: "Failed to delete product." });
    }
});

module.exports = router;
