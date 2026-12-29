require("dotenv").config();

const connectDB = require("./config/db");
const Product = require("./models/Product");

const updateImages = async () => {
    try {
        await connectDB();

        const images = [
            {
                name: "Basic T-Shirt",
                image: "https://i.pinimg.com/736x/66/cd/21/66cd210ec8b014274ba83d0f6d032e86.jpg"
            },
            {
                name: "Casual Shirt",
                image: "https://i.pinimg.com/1200x/b5/5e/d8/b55ed83974f4fe03ae9926d5d19f3f9b.jpg"
            },
            {
                name: "Floral Dress",
                image: "https://i.pinimg.com/1200x/d8/94/a8/d894a86af79cbe1dda5ab32c2b1e4b1b.jpg"
            },
            {
                name: "Elegant Evening Gown",
                image: "https://i.pinimg.com/736x/ab/94/be/ab94bed3d8c26b33692833e4a67a80a6.jpg"
            },
            {
                name: "Black Party Dress",
                image: "https://i.pinimg.com/736x/e1/44/12/e1441273656f59a0683dc0f0bbc41efc.jpg"
            }
        ];

        for (const product of images) {
            await Product.updateOne(
                { name: product.name },
                { $set: { image: product.image } }
            );
        }

        console.log("All product images updated!");

        process.exit(0);

    } catch (error) {
        console.error("Error:", error);
        process.exit(1);
    }
};

updateImages();