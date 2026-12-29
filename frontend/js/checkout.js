const CART_KEY = "stylehubCart";
const API_URL = "https://stylehub-backend-fg8b.onrender.com/api/orders";
const COUPON_API = "https://stylehub-backend-fg8b.onrender.com/api/coupons/validate";
const AVAILABLE_COUPONS_API = "https://stylehub-backend-fg8b.onrender.com/api/coupons/available";
const ME_API = "https://stylehub-backend-fg8b.onrender.com/api/auth/me";

const checkoutItems = document.getElementById("checkout-items");
const subtotalElement = document.getElementById("checkout-subtotal");
const shippingElement = document.getElementById("checkout-shipping");
const discountElement = document.getElementById("checkout-discount");
const totalElement = document.getElementById("checkout-total");
const checkoutForm = document.getElementById("checkout-form");
const placeOrderButton = document.querySelector(".place-order-btn");
const authBanner = document.getElementById("checkout-auth-banner");
const savedAddressesPicker = document.getElementById("saved-addresses-picker");
const errorBox = document.getElementById("checkout-error-box");

const couponInput = document.getElementById("coupon-code-input");
const applyCouponBtn = document.getElementById("apply-coupon-btn");
const removeCouponBtn = document.getElementById("remove-coupon-btn");
const couponFeedback = document.getElementById("coupon-feedback");
const availableCouponsContainer = document.getElementById("available-coupons");

const FREE_SHIPPING_LIMIT = 2000;
const SHIPPING_CHARGE = 99;

let appliedCoupon = null; // { code, discountAmount }
let availableCoupons = [];
let isSubmitting = false;

function getCart() {
    return window.StyleHub ? window.StyleHub.getCart() : JSON.parse(localStorage.getItem(CART_KEY) || "[]");
}

function formatPrice(price) {
    return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

function showCheckoutError(message) {
    if (!errorBox) return;
    if (!message) {
        errorBox.hidden = true;
        errorBox.textContent = "";
        return;
    }
    errorBox.hidden = false;
    errorBox.textContent = message;
}

function resetPlaceOrderButton() {
    isSubmitting = false;
    placeOrderButton.disabled = false;
    updatePlaceOrderButton();
}

function updatePlaceOrderButton() {
    if (isSubmitting) return;
    if (getCart().length === 0) {
        placeOrderButton.textContent = "Cart is Empty";
        return;
    }
    placeOrderButton.textContent = document.querySelector('input[name="payment"]:checked')?.value === "Razorpay"
        ? "Pay Now"
        : "Place Order";
}

async function cancelUnpaidOrder(orderId, token, reason) {
    const response = await fetch(`${API_URL}/${encodeURIComponent(orderId)}/cancel`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({ reason })
    });
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.message || "Unable to update the cancelled payment.");
    }
    return data.order;
}

function finishOrder(order, paymentMethod) {
    localStorage.setItem("styleHubLastOrder", JSON.stringify(order));
    localStorage.removeItem(CART_KEY);
    if (window.StyleHub) window.StyleHub.updateCartBadge();
    window.location.href = `order-success.html?id=${order._id}&payment=${paymentMethod}`;
}

async function openRazorpayCheckout(orderResponse, customer, token) {
    const order = orderResponse.order;
    const payment = orderResponse.razorpay;
    if (!payment || !payment.keyId || !payment.orderId || !window.Razorpay) {
        throw new Error("Online payment is unavailable. Please choose Cash on Delivery.");
    }

    let paymentFlowFinished = false;

    const options = {
        key: payment.keyId,
        amount: payment.amount,
        currency: payment.currency,
        name: "STYLEHUB",
        description: "STYLEHUB order payment",
        order_id: payment.orderId,
        prefill: {
            name: customer.name,
            email: customer.email,
            contact: customer.phone
        },
        theme: { color: "#8A5D7A" },
        handler: async function (response) {
            paymentFlowFinished = true;
            try {
                const verification = await fetch(`${API_URL}/${encodeURIComponent(order._id)}/razorpay/verify`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "Authorization": `Bearer ${token}`
                    },
                    body: JSON.stringify(response)
                });
                const result = await verification.json();
                if (!verification.ok) {
                    throw new Error(result.message || "Payment verification failed.");
                }
                finishOrder(result.order, "Razorpay");
            } catch (error) {
                console.error("Payment verification error:", error);
                showCheckoutError(
                    `Payment may have completed, but confirmation failed. Please don't retry; contact support with order ${order._id}.`
                );
                placeOrderButton.disabled = true;
                placeOrderButton.textContent = "Payment Verification Pending";
            }
        },
        modal: {
            ondismiss: async function () {
                if (paymentFlowFinished) return;
                paymentFlowFinished = true;
                try {
                    await cancelUnpaidOrder(order._id, token, "Razorpay checkout closed before payment.");
                    showCheckoutError("Payment window closed. The order was cancelled; you can try again.");
                } catch (error) {
                    console.error("Cancel pending payment error:", error);
                    showCheckoutError(`Payment window closed, but order ${order._id} could not be cancelled. Contact support.`);
                }
                resetPlaceOrderButton();
            }
        }
    };

    const checkout = new window.Razorpay(options);
    checkout.on("payment.failed", async function (response) {
        if (paymentFlowFinished) return;
        paymentFlowFinished = true;
        try {
            await cancelUnpaidOrder(
                order._id,
                token,
                response.error?.description || "Razorpay payment failed."
            );
            showCheckoutError(response.error?.description || "Payment failed. The order was cancelled; you can try again.");
        } catch (error) {
            console.error("Cancel failed payment error:", error);
            showCheckoutError(`Payment failed, but order ${order._id} could not be cancelled. Contact support.`);
        }
        resetPlaceOrderButton();
    });
    checkout.open();
}

function calculateTotals(cart) {
    const subtotal = cart.reduce((sum, item) => {
        return sum + (Number(item.price) || 0) * (Number(item.quantity) || 1);
    }, 0);

    const shipping = subtotal >= FREE_SHIPPING_LIMIT || subtotal === 0 ? 0 : SHIPPING_CHARGE;
    const discount = appliedCoupon ? Math.min(subtotal, Number(appliedCoupon.discountAmount) || 0) : 0;
    const total = Math.max(0, subtotal + shipping - discount);

    return { subtotal, shipping, discount, total };
}

function escapeHTML(value) {
    return window.StyleHub
        ? window.StyleHub.escapeHTML(value)
        : String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
}

function renderAvailableCoupons(message) {
    if (!availableCouponsContainer) return;
    if (message) {
        availableCouponsContainer.innerHTML = `<p class="available-coupons-message">${escapeHTML(message)}</p>`;
        return;
    }

    if (availableCoupons.length === 0) {
        availableCouponsContainer.innerHTML =
            '<p class="available-coupons-message">No active coupons are available right now.</p>';
        return;
    }

    const cart = getCart();
    const subtotal = calculateTotals(cart).subtotal;
    const emptyCart = cart.length === 0;
    availableCouponsContainer.innerHTML = availableCoupons.map(coupon => {
        const code = escapeHTML(coupon.code);
        const minOrderValue = Number(coupon.minOrderValue) || 0;
        const remaining = Math.max(0, minOrderValue - subtotal);
        const alreadyApplied = appliedCoupon && appliedCoupon.code === coupon.code;
        const disabled = Boolean(appliedCoupon) || remaining > 0 || emptyCart;
        const discountText = coupon.discountType === "percentage"
            ? `${Number(coupon.discountValue)}% off${coupon.maxDiscount ? `, up to ${formatPrice(coupon.maxDiscount)}` : ""}`
            : `${formatPrice(coupon.discountValue)} off`;
        const description = coupon.description || discountText;
        const expiry = coupon.expiryDate
            ? new Date(coupon.expiryDate).toLocaleDateString("en-IN")
            : "";
        const terms = [
            minOrderValue > 0 ? `Min. order ${formatPrice(minOrderValue)}` : "",
            expiry ? `Valid till ${expiry}` : ""
        ].filter(Boolean).join(" · ");
        const buttonLabel = alreadyApplied
            ? "Applied"
            : emptyCart
                ? "Add items first"
                : remaining > 0
                    ? `Add ${formatPrice(remaining)} more`
                    : appliedCoupon
                        ? "Remove current coupon first"
                        : "Apply";

        return `
            <div class="available-coupon-card">
                <div class="available-coupon-copy">
                    <strong class="available-coupon-code">${code}</strong>
                    <span class="available-coupon-description">${escapeHTML(description)}</span>
                    ${terms ? `<small class="available-coupon-terms">${escapeHTML(terms)}</small>` : ""}
                </div>
                <button type="button" class="available-coupon-apply" data-code="${code}" ${disabled ? "disabled" : ""}>
                    ${escapeHTML(buttonLabel)}
                </button>
            </div>
        `;
    }).join("");
}

async function loadAvailableCoupons() {
    try {
        const response = await fetch(AVAILABLE_COUPONS_API);
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.message || "Failed to load available coupons.");
        }
        if (!Array.isArray(data)) {
            throw new Error("The coupon list response was invalid.");
        }
        availableCoupons = data;
        renderAvailableCoupons();
    } catch (error) {
        console.error("Load available coupons error:", error);
        renderAvailableCoupons("Could not load coupons. You can still enter a code manually.");
    }
}

if (availableCouponsContainer) {
    availableCouponsContainer.addEventListener("click", event => {
        const button = event.target.closest(".available-coupon-apply");
        if (!button || button.disabled) return;
        couponInput.value = button.dataset.code || "";
        applyCouponBtn.click();
    });
}

function renderCheckout() {
    const cart = getCart();
    const esc = window.StyleHub ? window.StyleHub.escapeHTML : (v => String(v ?? ""));

    if (cart.length === 0) {
        checkoutItems.innerHTML = `
            <div class="summary-placeholder">
                Your cart is empty.
                <a href="shop.html">Continue shopping</a>
            </div>
        `;

        subtotalElement.textContent = formatPrice(0);
        shippingElement.textContent = formatPrice(0);
        discountElement.textContent = formatPrice(0);
        totalElement.textContent = formatPrice(0);

        placeOrderButton.disabled = true;
        placeOrderButton.textContent = "Cart is Empty";
        return;
    }

    checkoutItems.innerHTML = cart.map(item => {
        const price = Number(item.price) || 0;
        const quantity = Number(item.quantity) || 1;
        const itemTotal = price * quantity;

        return `
            <div class="checkout-item">
                <div class="checkout-item-image">
                    <img src="${esc(item.image || "")}" alt="${esc(item.name || "Product")}">
                    <span class="checkout-item-quantity">${quantity}</span>
                </div>

                <div class="checkout-item-details">
                    <h3>${esc(item.name || "Product")}</h3>
                    <p>${esc(item.collection || "")} / ${esc(item.category || "")}</p>
                    <p>Size: ${esc(item.size || "M")}</p>
                    <p>${formatPrice(price)} × ${quantity}</p>
                </div>

                <div class="checkout-item-price">
                    ${formatPrice(itemTotal)}
                </div>
            </div>
        `;
    }).join("");

    const { subtotal, shipping, discount, total } = calculateTotals(cart);

    subtotalElement.textContent = formatPrice(subtotal);
    shippingElement.textContent = shipping === 0 ? "FREE" : formatPrice(shipping);
    discountElement.textContent = discount > 0 ? `-${formatPrice(discount)}` : formatPrice(0);
    totalElement.textContent = formatPrice(total);

    const token = localStorage.getItem("stylehubToken");
    if (!token) {
        if (authBanner) authBanner.hidden = false;
        placeOrderButton.disabled = false;
    } else {
        if (authBanner) authBanner.hidden = true;
    }

    document.querySelectorAll(".checkout-item-image img").forEach(image => {
        image.addEventListener("error", function () {
            this.style.display = "none";
        });
    });
}

function fillAddressFields(addr) {
    if (!addr) return;
    if (addr.fullName) document.getElementById("checkout-name").value = addr.fullName;
    if (addr.phone) document.getElementById("checkout-phone").value = addr.phone;
    document.getElementById("checkout-address").value = addr.address || "";
    document.getElementById("checkout-city").value = addr.city || "";
    document.getElementById("checkout-state").value = addr.state || "";
    document.getElementById("checkout-pincode").value = addr.pincode || "";
    document.getElementById("checkout-landmark").value = addr.landmark || "";
}

async function prefillUserProfile() {
    const token = localStorage.getItem("stylehubToken");
    if (!token) return;

    try {
        const res = await fetch(ME_API, {
            headers: { Authorization: `Bearer ${token}` }
        });
        if (!res.ok) return;
        const data = await res.json();
        const user = data.user;
        if (!user) return;

        const nameEl = document.getElementById("checkout-name");
        const emailEl = document.getElementById("checkout-email");
        const phoneEl = document.getElementById("checkout-phone");

        if (nameEl && !nameEl.value) nameEl.value = user.name || "";
        if (emailEl && !emailEl.value) emailEl.value = user.email || "";
        if (phoneEl && !phoneEl.value && user.phone) phoneEl.value = user.phone;

        const addresses = Array.isArray(user.addresses) ? user.addresses : [];
        if (addresses.length > 0 && savedAddressesPicker) {
            const esc = window.StyleHub.escapeHTML;
            savedAddressesPicker.hidden = false;
            savedAddressesPicker.innerHTML = `
                <p class="saved-picker-label">Use a saved address:</p>
                <div class="saved-picker-list">
                    ${addresses.map((addr, i) => `
                        <button type="button" class="saved-addr-chip" data-index="${i}">
                            <strong>${esc(addr.label || "Saved")}</strong>
                            <span>${esc(addr.address)}, ${esc(addr.city)} - ${esc(addr.pincode)}</span>
                        </button>
                    `).join("")}
                </div>
            `;

            savedAddressesPicker.querySelectorAll(".saved-addr-chip").forEach(btn => {
                btn.addEventListener("click", () => {
                    savedAddressesPicker.querySelectorAll(".saved-addr-chip").forEach(b => b.classList.remove("selected"));
                    btn.classList.add("selected");
                    fillAddressFields(addresses[Number(btn.dataset.index)]);
                });
            });

            const defaultAddr = addresses.find(a => a.isDefault) || addresses[0];
            if (defaultAddr) {
                fillAddressFields(defaultAddr);
                const firstChip = savedAddressesPicker.querySelector(".saved-addr-chip");
                if (firstChip) firstChip.classList.add("selected");
            }
        }
    } catch (err) {
        // Non-blocking
    }
}

if (applyCouponBtn) {
    applyCouponBtn.addEventListener("click", async () => {
        const cart = getCart();
        if (cart.length === 0) return;

        const code = (couponInput.value || "").trim().toUpperCase();
        if (!code) {
            couponFeedback.textContent = "Please enter a coupon code.";
            couponFeedback.className = "coupon-feedback error";
            return;
        }

        const { subtotal } = calculateTotals(cart);
        applyCouponBtn.disabled = true;
        applyCouponBtn.textContent = "Checking...";

        try {
            const res = await fetch(COUPON_API, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ code, subtotal })
            });
            const data = await res.json();

            if (!res.ok || !data.valid) {
                throw new Error(data.message || "Invalid coupon code.");
            }

            appliedCoupon = {
                code: data.code,
                discountAmount: data.discountAmount
            };

            couponInput.value = data.code;
            couponInput.disabled = true;
            applyCouponBtn.hidden = true;
            removeCouponBtn.hidden = false;
            couponFeedback.textContent = data.message;
            couponFeedback.className = "coupon-feedback success";

            renderAvailableCoupons();
            renderCheckout();
        } catch (err) {
            appliedCoupon = null;
            couponFeedback.textContent = err.message;
            couponFeedback.className = "coupon-feedback error";
            renderCheckout();
        } finally {
            applyCouponBtn.disabled = false;
            applyCouponBtn.textContent = "Apply";
        }
    });
}

if (removeCouponBtn) {
    removeCouponBtn.addEventListener("click", () => {
        appliedCoupon = null;
        couponInput.value = "";
        couponInput.disabled = false;
        applyCouponBtn.hidden = false;
        removeCouponBtn.hidden = true;
        couponFeedback.textContent = "Coupon removed.";
        couponFeedback.className = "coupon-feedback";
        renderAvailableCoupons();
        renderCheckout();
    });
}

checkoutForm.addEventListener("submit", async function (event) {
    event.preventDefault();
    showCheckoutError("");

    if (isSubmitting) return;

    const cart = getCart();
    if (cart.length === 0) {
        showCheckoutError("Your cart is empty.");
        return;
    }

    const token = localStorage.getItem("stylehubToken");
    if (!token) {
        showCheckoutError("Please login before placing your order.");
        if (authBanner) authBanner.hidden = false;
        setTimeout(() => {
            window.location.href = "login.html?redirect=checkout.html";
        }, 1200);
        return;
    }

    if (!checkoutForm.checkValidity()) {
        checkoutForm.reportValidity();
        return;
    }

    const customer = {
        name: document.getElementById("checkout-name").value.trim(),
        email: document.getElementById("checkout-email").value.trim(),
        phone: document.getElementById("checkout-phone").value.trim()
    };

    const shippingAddress = {
        address: document.getElementById("checkout-address").value.trim(),
        city: document.getElementById("checkout-city").value.trim(),
        state: document.getElementById("checkout-state").value.trim(),
        pincode: document.getElementById("checkout-pincode").value.trim(),
        landmark: document.getElementById("checkout-landmark").value.trim()
    };

    if (!/^[0-9]{10}$/.test(customer.phone)) {
        showCheckoutError("Please enter a valid 10-digit phone number.");
        return;
    }

    if (!/^[0-9]{6}$/.test(shippingAddress.pincode)) {
        showCheckoutError("Please enter a valid 6-digit PIN code.");
        return;
    }

    const items = cart.map(item => ({
        productId: item.productId || item._id,
        name: item.name,
        image: item.image || "",
        category: item.category || "",
        collection: item.collection || "",
        size: item.size || "M",
        price: Number(item.price),
        quantity: Number(item.quantity) || 1
    }));

    const { subtotal, shipping, discount, total } = calculateTotals(cart);

    const orderData = {
        customer,
        shippingAddress,
        items,
        subtotal,
        shippingCharge: shipping,
        discount,
        couponCode: appliedCoupon ? appliedCoupon.code : "",
        totalAmount: total,
        paymentMethod: document.querySelector('input[name="payment"]:checked')?.value || "COD"
    };

    try {
        if (orderData.paymentMethod === "Razorpay" && !window.Razorpay) {
            throw new Error("Razorpay checkout could not be loaded. Check your connection or choose Cash on Delivery.");
        }

        isSubmitting = true;
        placeOrderButton.disabled = true;
        placeOrderButton.textContent = orderData.paymentMethod === "Razorpay"
            ? "Preparing Payment..."
            : "Placing Order...";

        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`
            },
            body: JSON.stringify(orderData)
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.message || "Unable to place order.");
        }

        if (orderData.paymentMethod === "Razorpay") {
            try {
                await openRazorpayCheckout(data, customer, token);
            } catch (error) {
                try {
                    await cancelUnpaidOrder(data.order._id, token, "Unable to open Razorpay checkout.");
                } catch (cancelError) {
                    console.error("Cancel unopened payment error:", cancelError);
                    showCheckoutError(`Order ${data.order._id} could not be cancelled. Contact support.`);
                }
                throw error;
            }
            return;
        }

        finishOrder(data.order, "COD");
    } catch (error) {
        console.error("Order error:", error);
        showCheckoutError(error.message || "Something went wrong while placing your order.");
        resetPlaceOrderButton();
    }
});

document.querySelectorAll('input[name="payment"]').forEach(input => {
    input.addEventListener("change", updatePlaceOrderButton);
});

renderCheckout();
prefillUserProfile();
loadAvailableCoupons();
