const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Banner = require("../models/Banner");
const { protect, adminOnly } = require("../middleware/authMiddleware");

router.use(protect, adminOnly);

// GET ALL BANNERS
router.get("/", async (req, res) => {
    try {
        const banners = await Banner.find().sort({ createdAt: -1 });
        res.status(200).json(banners);
    } catch (error) {
        console.error("Get banners error:", error);
        res.status(500).json({ message: "Failed to fetch banners." });
    }
});

// CREATE BANNER
router.post("/", async (req, res) => {
    try {
        const { heading, description, image, buttonText, buttonLink, placement, isActive } = req.body;
        const trimmedHeading = (heading || "").trim();
        if (!trimmedHeading) {
            return res.status(400).json({ message: "Banner heading is required." });
        }

        const banner = await Banner.create({
            heading: trimmedHeading,
            description: (description || "").trim(),
            image: (image || "").trim(),
            buttonText: (buttonText || "Shop Now").trim(),
            buttonLink: (buttonLink || "shop.html").trim(),
            placement: ["promo", "hero"].includes(placement) ? placement : "promo",
            isActive: isActive !== undefined ? Boolean(isActive) : true
        });

        res.status(201).json({ message: "Banner created successfully!", banner });
    } catch (error) {
        console.error("Create banner error:", error);
        res.status(500).json({ message: "Failed to create banner." });
    }
});

// UPDATE BANNER
router.put("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Banner not found." });
        }
        const banner = await Banner.findById(req.params.id);
        if (!banner) return res.status(404).json({ message: "Banner not found." });

        const { heading, description, image, buttonText, buttonLink, placement, isActive } = req.body;
        if (heading !== undefined) {
            if (!heading.trim()) return res.status(400).json({ message: "Heading cannot be empty." });
            banner.heading = heading.trim();
        }
        if (description !== undefined) banner.description = description.trim();
        if (image !== undefined) banner.image = image.trim();
        if (buttonText !== undefined) banner.buttonText = buttonText.trim() || "Shop Now";
        if (buttonLink !== undefined) banner.buttonLink = buttonLink.trim() || "shop.html";
        if (placement && ["promo", "hero"].includes(placement)) banner.placement = placement;
        if (isActive !== undefined) banner.isActive = Boolean(isActive);

        await banner.save();
        res.status(200).json({ message: "Banner updated successfully!", banner });
    } catch (error) {
        console.error("Update banner error:", error);
        res.status(500).json({ message: "Failed to update banner." });
    }
});

// DELETE BANNER
router.delete("/:id", async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(404).json({ message: "Banner not found." });
        }
        const deleted = await Banner.findByIdAndDelete(req.params.id);
        if (!deleted) return res.status(404).json({ message: "Banner not found." });
        res.status(200).json({ message: "Banner deleted successfully!" });
    } catch (error) {
        res.status(500).json({ message: "Failed to delete banner." });
    }
});

module.exports = router;
