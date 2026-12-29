
const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const User = require("../models/user");
const Product = require("../models/Product");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { protect } = require("../middleware/authMiddleware");

// SIGNUP ROUTE
router.post("/signup", async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                message: "All fields are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const trimmedName = name.trim();

        if (!trimmedName) {
            return res.status(400).json({
                message: "Name is required"
            });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(normalizedEmail)) {
            return res.status(400).json({
                message: "Please enter a valid email address"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must be at least 8 characters long"
            });
        }

        const existingUser = await User.findOne({ email: normalizedEmail });

        if (existingUser) {
            return res.status(409).json({
                message: "An account with this email already exists"
            });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await User.create({
            name: trimmedName,
            email: normalizedEmail,
            password: hashedPassword
        });

        res.status(201).json({
            message: "Account created successfully!",
            user: {
                id: newUser._id,
                name: newUser.name,
                email: newUser.email,
                role: newUser.role
            }
        });

    } catch (error) {
        console.error("Signup error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                message: "An account with this email already exists"
            });
        }

        res.status(500).json({
            message: "Server error during signup"
        });
    }
});

// LOGIN ROUTE
router.post("/login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        const user = await User.findOne({
            email: email.trim().toLowerCase()
        });

        if (!user) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const isPasswordValid = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const token = jwt.sign(
            { userId: user._id },
            process.env.JWT_SECRET,
            { expiresIn: "7d" }
        );

        res.status(200).json({
            message: "Login successful!",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone || "",
                role: user.role
            }
        });

    } catch (error) {
        console.error("Login error:", error);

        res.status(500).json({
            message: "Server error during login"
        });
    }
});

// CHANGE PASSWORD ROUTE
router.put("/change-password", protect, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                message: "Current password and new password are required"
            });
        }

        if (newPassword.length < 8) {
            return res.status(400).json({
                message: "New password must be at least 8 characters long"
            });
        }

        const user = await User.findById(req.user._id);

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        const isCurrentPasswordValid = await bcrypt.compare(
            currentPassword,
            user.password
        );

        if (!isCurrentPasswordValid) {
            return res.status(401).json({
                message: "Current password is incorrect"
            });
        }

        const isSamePassword = await bcrypt.compare(
            newPassword,
            user.password
        );

        if (isSamePassword) {
            return res.status(400).json({
                message: "New password must be different from the current password"
            });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);

        user.password = hashedPassword;
        await user.save();

        res.status(200).json({
            message: "Password changed successfully!"
        });

    } catch (error) {
        console.error("Change password error:", error);

        res.status(500).json({
            message: "Server error while changing password"
        });
    }
});

// GET CURRENT USER PROFILE
router.get("/me", protect, async (req, res) => {
    try {
        const user = await User.findById(req.user._id)
            .select("-password")
            .populate("wishlist");

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        res.status(200).json({
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone || "",
                role: user.role,
                addresses: user.addresses || [],
                wishlist: user.wishlist || [],
                createdAt: user.createdAt
            }
        });
    } catch (error) {
        console.error("Get profile error:", error);
        res.status(500).json({ message: "Server error while fetching profile" });
    }
});

// UPDATE USER PROFILE
router.put("/profile", protect, async (req, res) => {
    try {
        const { name, email, phone } = req.body;

        const trimmedName = (name || "").trim();
        const normalizedEmail = (email || "").trim().toLowerCase();
        const trimmedPhone = (phone || "").trim();

        if (!trimmedName) {
            return res.status(400).json({ message: "Name is required" });
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(normalizedEmail)) {
            return res.status(400).json({ message: "Please enter a valid email address" });
        }

        if (trimmedPhone && !/^[0-9]{10}$/.test(trimmedPhone)) {
            return res.status(400).json({ message: "Phone number must be 10 digits" });
        }

        const existingWithEmail = await User.findOne({
            email: normalizedEmail,
            _id: { $ne: req.user._id }
        });

        if (existingWithEmail) {
            return res.status(409).json({ message: "Email is already in use by another account" });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        user.name = trimmedName;
        user.email = normalizedEmail;
        user.phone = trimmedPhone;
        await user.save();

        res.status(200).json({
            message: "Profile updated successfully!",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone || "",
                role: user.role
            }
        });
    } catch (error) {
        console.error("Update profile error:", error);
        res.status(500).json({ message: "Server error while updating profile" });
    }
});

// HELPER: VALIDATE ADDRESS INPUT
function validateAddressInput(body) {
    const label = (body.label || "Home").trim();
    const fullName = (body.fullName || "").trim();
    const phone = (body.phone || "").trim();
    const address = (body.address || "").trim();
    const city = (body.city || "").trim();
    const state = (body.state || "").trim();
    const pincode = (body.pincode || "").trim();
    const landmark = (body.landmark || "").trim();
    const isDefault = Boolean(body.isDefault);

    if (!fullName || !phone || !address || !city || !state || !pincode) {
        return { error: "All required address fields must be filled" };
    }
    if (!/^[0-9]{10}$/.test(phone)) {
        return { error: "Phone number must be 10 digits" };
    }
    if (!/^[0-9]{6}$/.test(pincode)) {
        return { error: "PIN code must be 6 digits" };
    }

    return {
        data: { label, fullName, phone, address, city, state, pincode, landmark, isDefault }
    };
}

// ADD SAVED ADDRESS
router.post("/addresses", protect, async (req, res) => {
    try {
        const validation = validateAddressInput(req.body);
        if (validation.error) {
            return res.status(400).json({ message: validation.error });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        if (validation.data.isDefault || user.addresses.length === 0) {
            user.addresses.forEach(addr => { addr.isDefault = false; });
            validation.data.isDefault = true;
        }

        user.addresses.push(validation.data);
        await user.save();

        res.status(201).json({
            message: "Address saved successfully!",
            addresses: user.addresses
        });
    } catch (error) {
        console.error("Add address error:", error);
        res.status(500).json({ message: "Server error while saving address" });
    }
});

// UPDATE SAVED ADDRESS
router.put("/addresses/:addressId", protect, async (req, res) => {
    try {
        const validation = validateAddressInput(req.body);
        if (validation.error) {
            return res.status(400).json({ message: validation.error });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const target = user.addresses.id(req.params.addressId);
        if (!target) {
            return res.status(404).json({ message: "Address not found" });
        }

        if (validation.data.isDefault) {
            user.addresses.forEach(addr => { addr.isDefault = false; });
        }

        Object.assign(target, validation.data);
        await user.save();

        res.status(200).json({
            message: "Address updated successfully!",
            addresses: user.addresses
        });
    } catch (error) {
        console.error("Update address error:", error);
        res.status(500).json({ message: "Server error while updating address" });
    }
});

// DELETE SAVED ADDRESS
router.delete("/addresses/:addressId", protect, async (req, res) => {
    try {
        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const target = user.addresses.id(req.params.addressId);
        if (!target) {
            return res.status(404).json({ message: "Address not found" });
        }

        const wasDefault = target.isDefault;
        target.deleteOne();

        if (wasDefault && user.addresses.length > 0) {
            user.addresses[0].isDefault = true;
        }

        await user.save();

        res.status(200).json({
            message: "Address deleted successfully!",
            addresses: user.addresses
        });
    } catch (error) {
        console.error("Delete address error:", error);
        res.status(500).json({ message: "Server error while deleting address" });
    }
});

// GET USER WISHLIST
router.get("/wishlist", protect, async (req, res) => {
    try {
        const user = await User.findById(req.user._id).populate("wishlist");
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        const validWishlist = (user.wishlist || []).filter(Boolean);
        res.status(200).json(validWishlist);
    } catch (error) {
        console.error("Get wishlist error:", error);
        res.status(500).json({ message: "Server error while fetching wishlist" });
    }
});

// ADD / TOGGLE WISHLIST ITEM
router.post("/wishlist/:productId", protect, async (req, res) => {
    try {
        const { productId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(productId)) {
            return res.status(400).json({ message: "Invalid product ID" });
        }

        const product = await Product.findById(productId);
        if (!product) {
            return res.status(404).json({ message: "Product not found" });
        }

        const user = await User.findById(req.user._id);
        const exists = user.wishlist.some(id => id.toString() === productId);

        if (!exists) {
            user.wishlist.push(productId);
            await user.save();
        }

        const populated = await User.findById(req.user._id).populate("wishlist");
        res.status(200).json({
            message: exists ? "Already in wishlist" : "Added to wishlist!",
            wishlist: (populated.wishlist || []).filter(Boolean)
        });
    } catch (error) {
        console.error("Add wishlist error:", error);
        res.status(500).json({ message: "Server error while updating wishlist" });
    }
});

// REMOVE FROM WISHLIST
router.delete("/wishlist/:productId", protect, async (req, res) => {
    try {
        const { productId } = req.params;
        const user = await User.findById(req.user._id);
        user.wishlist = user.wishlist.filter(id => id.toString() !== productId);
        await user.save();

        const populated = await User.findById(req.user._id).populate("wishlist");
        res.status(200).json({
            message: "Removed from wishlist",
            wishlist: (populated.wishlist || []).filter(Boolean)
        });
    } catch (error) {
        console.error("Remove wishlist error:", error);
        res.status(500).json({ message: "Server error while removing from wishlist" });
    }
});

module.exports = router;
