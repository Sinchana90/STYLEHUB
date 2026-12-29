const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Review = require("../models/Review");
const Product = require("../models/Product");
const { protect, adminOnly } = require("../middleware/authMiddleware");

// GET REVIEWS FOR A PRODUCT (PUBLIC)
router.get("/product/:productId", async (req, res) => {
    try {
        const { productId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(404).json({ message: "Product not found" });
        }

        const reviews = await Review.find({ product: productId }).sort({ createdAt: -1 });
        const avgRating = reviews.length
            ? reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length
            : 0;

        res.status(200).json({
            reviews,
            count: reviews.length,
            averageRating: Number(avgRating.toFixed(1))
        });
    } catch (error) {
        console.error("Get product reviews error:", error);
        res.status(500).json({ message: "Failed to load reviews." });
    }
});

// CREATE PRODUCT REVIEW (LOGGED IN CUSTOMERS)
router.post("/product/:productId", protect, async (req, res) => {
    try {
        const { productId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(404).json({ message: "Product not found." });
        }

        const product = await Product.findById(productId);
        if (!product) {
            return res.status(404).json({ message: "Product not found." });
        }

        const rating = Number(req.body.rating);
        const comment = (req.body.comment || "").trim();

        if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
            return res.status(400).json({ message: "Rating must be a whole number from 1 to 5." });
        }
        if (comment.length < 5) {
            return res.status(400).json({ message: "Review comment must be at least 5 characters." });
        }

        const existing = await Review.findOne({ product: productId, user: req.user._id });
        if (existing) {
            return res.status(409).json({ message: "You have already reviewed this product." });
        }

        const review = await Review.create({
            product: productId,
            user: req.user._id,
            userName: req.user.name,
            rating,
            comment
        });

        res.status(201).json({
            message: "Thank you for your review!",
            review
        });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({ message: "You have already reviewed this product." });
        }
        console.error("Create review error:", error);
        res.status(500).json({ message: "Failed to submit review." });
    }
});

// ADMIN: LIST ALL REVIEWS
router.get("/admin", protect, adminOnly, async (req, res) => {
    try {
        const reviews = await Review.find()
            .populate("product", "name productCollection category")
            .sort({ createdAt: -1 });
        res.status(200).json(reviews);
    } catch (error) {
        console.error("Admin fetch reviews error:", error);
        res.status(500).json({ message: "Failed to fetch reviews." });
    }
});

// ADMIN: DELETE INAPPROPRIATE / SPAM REVIEW
router.delete("/admin/:reviewId", protect, adminOnly, async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.reviewId)) {
            return res.status(404).json({ message: "Review not found." });
        }
        const deleted = await Review.findByIdAndDelete(req.params.reviewId);
        if (!deleted) return res.status(404).json({ message: "Review not found." });
        res.status(200).json({ message: "Review deleted successfully!" });
    } catch (error) {
        res.status(500).json({ message: "Failed to delete review." });
    }
});

module.exports = router;
