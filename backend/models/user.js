
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },

        email: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true
        },

        password: {
            type: String,
            required: true
        },

        role: {
            type: String,
            enum: ["customer", "admin"],
            default: "customer"
        },

        phone: {
            type: String,
            trim: true,
            default: ""
        },

        addresses: [
            {
                label: { type: String, trim: true, default: "Home" },
                fullName: { type: String, trim: true, required: true },
                phone: { type: String, trim: true, required: true },
                address: { type: String, trim: true, required: true },
                city: { type: String, trim: true, required: true },
                state: { type: String, trim: true, required: true },
                pincode: { type: String, trim: true, required: true },
                landmark: { type: String, trim: true, default: "" },
                isDefault: { type: Boolean, default: false }
            }
        ],

        wishlist: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Product"
            }
        ]
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("User", userSchema);
