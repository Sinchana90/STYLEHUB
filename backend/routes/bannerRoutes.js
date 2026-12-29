const express = require("express");
const router = express.Router();
const Banner = require("../models/Banner");

// PUBLIC: GET ACTIVE BANNERS FOR HOMEPAGE
router.get("/active", async (req, res) => {
    try {
        const banners = await Banner.find({ isActive: true }).sort({ createdAt: -1 });
        res.status(200).json(banners);
    } catch (error) {
        console.error("Fetch active banners error:", error);
        res.status(500).json({ message: "Failed to load banners." });
    }
});

module.exports = router;
