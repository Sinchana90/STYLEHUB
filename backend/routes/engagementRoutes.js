const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");

const newsletterSchema = new mongoose.Schema(
    {
        email: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true
        }
    },
    { timestamps: true }
);

const contactSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        email: { type: String, required: true, trim: true, lowercase: true },
        subject: { type: String, default: "General Inquiry", trim: true },
        message: { type: String, required: true, trim: true }
    },
    { timestamps: true }
);

const NewsletterSubscriber = mongoose.models.NewsletterSubscriber || mongoose.model("NewsletterSubscriber", newsletterSchema);
const ContactMessage = mongoose.models.ContactMessage || mongoose.model("ContactMessage", contactSchema);

// NEWSLETTER SIGNUP
router.post("/newsletter", async (req, res) => {
    try {
        const email = (req.body.email || "").trim().toLowerCase();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(email)) {
            return res.status(400).json({ message: "Please enter a valid email address." });
        }

        const existing = await NewsletterSubscriber.findOne({ email });
        if (existing) {
            return res.status(200).json({ message: "You're already subscribed to STYLEHUB updates!" });
        }

        await NewsletterSubscriber.create({ email });
        res.status(201).json({ message: "Subscribed to STYLEHUB updates!" });
    } catch (error) {
        console.error("Newsletter error:", error);
        res.status(500).json({ message: "Unable to process subscription right now." });
    }
});

// CONTACT US INQUIRY
router.post("/contact", async (req, res) => {
    try {
        const name = (req.body.name || "").trim();
        const email = (req.body.email || "").trim().toLowerCase();
        const subject = (req.body.subject || "General Inquiry").trim();
        const message = (req.body.message || "").trim();

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!name || !emailRegex.test(email) || message.length < 10) {
            return res.status(400).json({
                message: "Please provide your name, a valid email, and a message of at least 10 characters."
            });
        }

        await ContactMessage.create({ name, email, subject, message });
        res.status(201).json({
            message: "Thank you for contacting STYLEHUB! Our support team will reply within 24 hours."
        });
    } catch (error) {
        console.error("Contact form error:", error);
        res.status(500).json({ message: "Failed to submit message." });
    }
});

module.exports = router;
