
const mongoose = require("mongoose");
require("dotenv").config();

const Product = require("./models/Product");

const products = [
    {
        name: "Basic T-Shirt",
        price: 499,
        category: "T-Shirts",
        productCollection: "Men",
        image: "https://i.pinimg.com/736x/66/cd/21/66cd210ec8b014274ba83d0f6d032e86.jpg"
    },
    {
        name: "Casual Shirt",
        price: 1299,
        category: "Shirts",
        productCollection: "Men",
        image: "https://i.pinimg.com/1200x/b5/5e/d8/b55ed83974f4fe03ae9926d5d19f3f9b.jpg"
    },
    {
        name: "Floral Dress",
        price: 1999,
        category: "Dresses",
        productCollection: "Women",
        image: "https://i.pinimg.com/1200x/d8/94/a8/d894a86af79cbe1dda5ab32c2b1e4b1b.jpg"
    },
    {
        name: "Elegant Evening Gown",
        price: 4999,
        category: "Gowns",
        productCollection: "Women",
        image: "https://i.pinimg.com/736x/ab/94/be/ab94bed3d8c26b33692833e4a67a80a6.jpg"
    },
    {
        name: "Black Party Dress",
        price: 2799,
        category: "Dresses",
        productCollection: "Women",
        image: "https://i.pinimg.com/736x/e1/44/12/e1441273656f59a0683dc0f0bbc41efc.jpg"
    }
];

async function addProducts() {
    try {
        await mongoose.connect(process.env.MONGO_STANDARD_URI);
        console.log("MongoDB connected successfully!");

        await Product.insertMany(products);

        console.log("All 5 remaining products added successfully!");
    } catch (error) {
        console.error("Error:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

addProducts();
