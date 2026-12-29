const FREE_SHIPPING_LIMIT = 2000;
const SHIPPING_CHARGE = 99;

const cartItemsContainer = document.getElementById("cart-items-container");
const cartSubtotal = document.getElementById("cart-subtotal");
const cartShipping = document.getElementById("cart-shipping");
const cartTotal = document.getElementById("cart-total");
const cartItemCount = document.getElementById("cart-item-count");
const cartShippingNote = document.getElementById("cart-shipping-note");
const checkoutButton = document.getElementById("checkout-btn");

function formatPrice(price) {
    return `₹${Number(price || 0).toLocaleString("en-IN")}`;
}

function renderCart() {
    const cart = window.StyleHub.getCart();
    const esc = window.StyleHub.escapeHTML;

    if (cart.length === 0) {
        cartItemsContainer.innerHTML = `
            <div class="empty-cart">
                <h2>Your cart is empty</h2>
                <p>You haven't added anything to your shopping bag yet.</p>
                <a href="shop.html" class="empty-cart-btn">Explore Collection</a>
            </div>
        `;

        cartSubtotal.textContent = formatPrice(0);
        if (cartShipping) cartShipping.textContent = formatPrice(0);
        cartTotal.textContent = formatPrice(0);
        cartItemCount.textContent = "Your shopping bag is empty.";
        if (cartShippingNote) {
            cartShippingNote.textContent = "Free shipping on orders above ₹2,000.";
        }
        checkoutButton.disabled = true;
        return;
    }

    checkoutButton.disabled = false;

    let subtotal = 0;
    let totalQuantity = 0;

    cartItemsContainer.innerHTML = cart.map((item, index) => {
        const itemPrice = Math.max(0, Number(item.price) || 0);
        const itemQuantity = Math.max(1, Math.min(10, Number(item.quantity) || 1));
        const itemTotal = itemPrice * itemQuantity;

        subtotal += itemTotal;
        totalQuantity += itemQuantity;

        const productLink = item.productId ? `product.html?id=${encodeURIComponent(item.productId)}` : "shop.html";

        return `
            <div class="cart-item">
                <a href="${productLink}">
                    <img
                        src="${esc(item.image || "")}"
                        alt="${esc(item.name)}"
                        class="cart-item-image"
                    >
                </a>

                <div class="cart-item-details">
                    <div>
                        <a href="${productLink}" style="text-decoration:none;">
                            <h3 class="cart-product-name">${esc(item.name)}</h3>
                        </a>
                        <p class="cart-product-category">
                            ${esc(item.collection || "")} / ${esc(item.category || "")}
                        </p>
                        <p class="cart-product-size">
                            Size: <strong>${esc(item.size || "M")}</strong>
                        </p>
                        <p class="cart-product-price">
                            ${formatPrice(itemPrice)}
                        </p>
                    </div>

                    <div class="cart-item-actions">
                        <div class="cart-quantity-control">
                            <button
                                type="button"
                                class="quantity-decrease"
                                data-index="${index}"
                                aria-label="Decrease quantity"
                            >−</button>
                            <span>${itemQuantity}</span>
                            <button
                                type="button"
                                class="quantity-increase"
                                data-index="${index}"
                                aria-label="Increase quantity"
                            >+</button>
                        </div>

                        <button
                            type="button"
                            class="remove-cart-item"
                            data-index="${index}"
                        >
                            Remove
                        </button>
                    </div>

                    <p class="cart-item-total">
                        Item Total: ${formatPrice(itemTotal)}
                    </p>
                </div>
            </div>
        `;
    }).join("");

    const shipping = subtotal >= FREE_SHIPPING_LIMIT ? 0 : SHIPPING_CHARGE;
    const total = subtotal + shipping;

    cartSubtotal.textContent = formatPrice(subtotal);
    if (cartShipping) {
        cartShipping.textContent = shipping === 0 ? "FREE" : formatPrice(shipping);
    }
    cartTotal.textContent = formatPrice(total);

    cartItemCount.textContent = `${totalQuantity} item${totalQuantity !== 1 ? "s" : ""} in your shopping bag`;

    if (cartShippingNote) {
        if (shipping === 0) {
            cartShippingNote.textContent = "You've unlocked FREE shipping! Apply coupons at checkout.";
        } else {
            const remaining = FREE_SHIPPING_LIMIT - subtotal;
            cartShippingNote.textContent = `Add ${formatPrice(remaining)} more to unlock FREE shipping.`;
        }
    }

    document.querySelectorAll(".cart-item-image").forEach(image => {
        image.addEventListener("error", function () {
            this.style.display = "none";
        });
    });

    document.querySelectorAll(".quantity-increase").forEach(button => {
        button.addEventListener("click", function () {
            const index = Number(this.dataset.index);
            const currentCart = window.StyleHub.getCart();
            if (!currentCart[index]) return;
            if ((Number(currentCart[index].quantity) || 1) >= 10) {
                window.StyleHub.showToast("Maximum quantity per item is 10.", "info");
                return;
            }
            currentCart[index].quantity = (Number(currentCart[index].quantity) || 1) + 1;
            window.StyleHub.saveCart(currentCart);
            renderCart();
        });
    });

    document.querySelectorAll(".quantity-decrease").forEach(button => {
        button.addEventListener("click", function () {
            const index = Number(this.dataset.index);
            const currentCart = window.StyleHub.getCart();
            if (!currentCart[index]) return;
            if ((Number(currentCart[index].quantity) || 1) > 1) {
                currentCart[index].quantity = (Number(currentCart[index].quantity) || 1) - 1;
                window.StyleHub.saveCart(currentCart);
                renderCart();
            }
        });
    });

    document.querySelectorAll(".remove-cart-item").forEach(button => {
        button.addEventListener("click", function () {
            const index = Number(this.dataset.index);
            const currentCart = window.StyleHub.getCart();
            const removed = currentCart.splice(index, 1)[0];
            window.StyleHub.saveCart(currentCart);
            if (removed) {
                window.StyleHub.showToast(`Removed "${removed.name}" from cart.`, "info");
            }
            renderCart();
        });
    });
}

checkoutButton.addEventListener("click", function () {
    const cart = window.StyleHub.getCart();
    if (cart.length === 0) {
        window.StyleHub.showToast("Your cart is empty. Please add products first.", "error");
        return;
    }

    if (!window.StyleHub.getToken()) {
        window.StyleHub.showToast("Please login to proceed to checkout.", "info");
        setTimeout(() => {
            window.location.href = "login.html?redirect=checkout.html";
        }, 700);
        return;
    }

    window.location.href = "checkout.html";
});

document.addEventListener("DOMContentLoaded", renderCart);
