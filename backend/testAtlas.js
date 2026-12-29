const mongoose = require("mongoose");
require("dotenv").config();

mongoose.connect(process.env.MONGO_STANDARD_URI, {
    serverSelectionTimeoutMS: 10000
})
.then(() => {
    console.log("MongoDB Atlas connected successfully!");
    process.exit(0);
})
.catch((error) => {
    console.error("Connection failed:", error.message);
    process.exit(1);
});