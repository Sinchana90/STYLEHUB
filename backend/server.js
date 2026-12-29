
require("dotenv").config();

const express = require("express");
const cors = require("cors");
const connectDB = require("./config/db");
const productRoutes = require("./routes/productRoutes");
const authRoutes = require("./routes/authRoutes");
const orderRoutes = require("./routes/orderRoutes");
const adminOrderRoutes = require("./routes/adminOrderRoutes");
const adminProductRoutes = require("./routes/adminProductRoutes");
const adminCategoryRoutes = require("./routes/adminCategoryRoutes");
const adminCouponRoutes = require("./routes/adminCouponRoutes");
const adminBannerRoutes = require("./routes/adminBannerRoutes");
const adminCustomerRoutes = require("./routes/adminCustomerRoutes");
const adminReportRoutes = require("./routes/adminReportRoutes");
const couponRoutes = require("./routes/couponRoutes");
const bannerRoutes = require("./routes/bannerRoutes");
const reviewRoutes = require("./routes/reviewRoutes");
const engagementRoutes = require("./routes/engagementRoutes");

const app = express();

app.use(cors());
app.use(express.json());

// Home route
app.get("/", (req, res) => {
    res.send("Welcome to STYLEHUB Backend!");
});

// Product routes
app.use("/api/products", productRoutes);

// Auth routes
app.use("/api/auth", authRoutes);

// Customer order routes
app.use("/api/orders", orderRoutes);

// Admin order routes
app.use("/api/admin/orders", adminOrderRoutes);

// Admin product & inventory routes
app.use("/api/admin/products", adminProductRoutes);

// Admin category routes
app.use("/api/admin/categories", adminCategoryRoutes);

// Admin coupon & banner routes
app.use("/api/admin/coupons", adminCouponRoutes);
app.use("/api/admin/banners", adminBannerRoutes);
app.use("/api/admin/customers", adminCustomerRoutes);
app.use("/api/admin/reports", adminReportRoutes);

// Coupon, Banner, Review & Engagement public routes
app.use("/api/coupons", couponRoutes);
app.use("/api/banners", bannerRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api", engagementRoutes);

// Start server
const startServer = async () => {
    await connectDB();

    app.listen(process.env.PORT || 5000, () => {
        console.log("STYLEHUB server is running");
    });
};

startServer();
