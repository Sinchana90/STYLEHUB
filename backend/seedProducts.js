require("dotenv").config();

const connectDB = require("./config/db");
const Product = require("./models/Product");

const products = [
    {
        name: "Basic T-Shirt",
        price: 499,
        category: "T-Shirts",
        productCollection: "Men"
    },
    {
        name: "Casual Shirt",
        price: 1299,
        category: "Shirts",
        productCollection: "Men"
    },
    {
        name: "Floral Dress",
        price: 1999,
        category: "Dresses",
        productCollection: "Women"
    },
    {
        name: "Elegant Evening Gown",
        price: 4999,
        category: "Gowns",
        productCollection: "Women"
    },
    {
        name: "Black Party Dress",
        price: 2799,
        category: "Dresses",
        productCollection: "Women"
    }
];

const seedProducts = async () => {
    await connectDB();

    try {
        await Product.insertMany(products);

        console.log("5 products added successfully!");
    } catch (error) {
        console.error("Error adding products:", error.message);
    } finally {
        process.exit();
    }
};

seedProducts();