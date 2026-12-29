
const mongoose = require("mongoose");

const orderSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: false
        },

        customer: {
            name: {
                type: String,
                required: true
            },
            email: {
                type: String,
                required: true
            },
            phone: {
                type: String,
                required: true
            }
        },

        shippingAddress: {
            address: {
                type: String,
                required: true
            },
            city: {
                type: String,
                required: true
            },
            state: {
                type: String,
                required: true
            },
            pincode: {
                type: String,
                required: true
            },
            landmark: {
                type: String,
                default: ""
            }
        },

        items: [
            {
                productId: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "Product"
                },
                name: {
                    type: String,
                    required: true
                },
                image: {
                    type: String,
                    default: ""
                },
                category: {
                    type: String,
                    default: ""
                },
                collection: {
                    type: String,
                    default: ""
                },
                size: {
                    type: String,
                    default: ""
                },
                price: {
                    type: Number,
                    required: true
                },
                quantity: {
                    type: Number,
                    required: true,
                    min: 1
                }
            }
        ],

        subtotal: {
            type: Number,
            required: true
        },

        shippingCharge: {
            type: Number,
            default: 0
        },

        discount: {
            type: Number,
            default: 0
        },

        couponCode: {
            type: String,
            default: "",
            trim: true,
            uppercase: true
        },

        totalAmount: {
            type: Number,
            required: true
        },

        paymentMethod: {
            type: String,
            enum: ["COD", "Razorpay"],
            default: "COD"
        },

        paymentStatus: {
            type: String,
            enum: ["Pending", "Paid"],
            default: "Pending"
        },

        razorpayOrderId: {
            type: String,
            default: ""
        },

        razorpayPaymentId: {
            type: String,
            default: ""
        },

        orderStatus: {
            type: String,
            enum: [
                "Pending",
                "Confirmed",
                "Shipped",
                "Delivered",
                "Cancelled"
            ],
            default: "Pending"
        },

        cancelledAt: {
            type: Date
        },

        cancelReason: {
            type: String,
            default: ""
        }
    },
    {
        timestamps: true,
        suppressReservedKeysWarning: true
    }
);

module.exports = mongoose.model("Order", orderSchema);
