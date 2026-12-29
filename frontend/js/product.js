const API_URL = "https://stylehub-backend-fg8b.onrender.com/api/products";

const productContainer = document.getElementById("product-details-container");
const breadcrumbEl = document.getElementById("product-breadcrumb");
const relatedSection = document.getElementById("related-products-section");
const relatedGrid = document.getElementById("related-products-grid");

const params = new URLSearchParams(window.location.search);
const productId = params.get("id");

let selectedSize = "";
let quantity = 1;
const MIN_QUANTITY = 1;
const MAX_QUANTITY = 10;

function getEffectiveStock(product, size) {
    if (product.isAvailable === false) return 0;
    if (size && product.stockBySize && typeof product.stockBySize === "object" && product.stockBySize[size] !== undefined) {
        return Math.max(0, Number(product.stockBySize[size]));
    }
    return typeof product.stock === "number" ? Math.max(0, product.stock) : 25;
}

async function loadProductDetails() {
    try {
        if (!productId) {
            throw new Error("Product ID is missing");
        }

        const response = await fetch(`${API_URL}/${productId}`);
        if (!response.ok) {
            throw new Error("Product not found");
        }

        const product = await response.json();
        document.title = `${product.name} | STYLEHUB`;
        renderBreadcrumb(product);
        renderProduct(product);
        loadRelatedProducts(product);
        if (typeof window.loadProductReviews === "function") {
            window.loadProductReviews(product._id);
        } else {
            fetchReviewsIfAvailable(product._id);
        }
    } catch (error) {
        console.error("Product loading error:", error);
        productContainer.innerHTML = `
            <div class="product-error" style="grid-column: 1 / -1; text-align:center; padding:60px 20px;">
                <h2>Product not found</h2>
                <p>Sorry, we couldn't load this product. It may have been removed or is unavailable.</p>
                <a href="shop.html" class="back-to-shop">Back to Shop</a>
            </div>
        `;
    }
}

function renderBreadcrumb(product) {
    if (!breadcrumbEl) return;
    const esc = window.StyleHub.escapeHTML;
    breadcrumbEl.innerHTML = `
        <a href="index.html">Home</a>
        <span>/</span>
        <a href="shop.html">Shop</a>
        <span>/</span>
        <a href="shop.html?collection=${encodeURIComponent(product.productCollection || "")}">${esc(product.productCollection || "Collection")}</a>
        <span>/</span>
        <span>${esc(product.name)}</span>
    `;
}

function renderProduct(product) {
    const esc = window.StyleHub.escapeHTML;
    const sizes = Array.isArray(product.sizes) && product.sizes.length > 0
        ? product.sizes
        : ["XS", "S", "M", "L", "XL", "XXL"];

    const gallery = [product.image, ...(Array.isArray(product.images) ? product.images : [])]
        .filter((url, idx, arr) => url && arr.indexOf(url) === idx);

    const totalStock = getEffectiveStock(product);
    const threshold = typeof product.lowStockThreshold === "number" ? product.lowStockThreshold : 5;
    const outOfStock = totalStock <= 0;
    const inWish = window.StyleHub.isInWishlist(product._id);

    let stockBadgeHTML = `<span class="detail-stock-badge in-stock">In Stock (${totalStock} available)</span>`;
    if (outOfStock) {
        stockBadgeHTML = `<span class="detail-stock-badge out-of-stock">Out of Stock</span>`;
    } else if (totalStock <= threshold) {
        stockBadgeHTML = `<span class="detail-stock-badge low-stock">Low Stock — Only ${totalStock} left</span>`;
    }

    productContainer.innerHTML = `
        <div class="product-image-section">
            <img
                src="${esc(gallery[0] || "")}"
                alt="${esc(product.name)}"
                class="product-main-image"
                id="product-main-image"
            >
            ${gallery.length > 1 ? `
                <div class="product-thumbnails">
                    ${gallery.map((imgUrl, idx) => `
                        <button type="button" class="thumb-btn ${idx === 0 ? "active" : ""}" data-src="${esc(imgUrl)}">
                            <img src="${esc(imgUrl)}" alt="${esc(product.name)} view ${idx + 1}">
                        </button>
                    `).join("")}
                </div>
            ` : ""}
        </div>

        <div class="product-info-section">
            <p class="product-category">
                ${esc(product.productCollection)} / ${esc(product.category)} ${product.styleTag ? `• ${esc(product.styleTag)}` : ""}
            </p>

            <h1 class="product-name">${esc(product.name)}</h1>

            <div class="product-price-stock-row">
                <p class="product-price">₹${Number(product.price).toLocaleString("en-IN")}</p>
                ${stockBadgeHTML}
            </div>

            <p class="product-description">
                ${esc(product.description || "A timeless style thoughtfully crafted for comfort, elegance, and everyday versatility.")}
            </p>

            <!-- SIZE SELECTION -->
            <div class="size-section">
                <h3>Select Size</h3>
                <div class="size-options">
                    ${sizes.map(size => {
                        const sizeStock = getEffectiveStock(product, size);
                        const disabled = outOfStock || sizeStock <= 0;
                        return `
                            <button
                                type="button"
                                class="size-btn"
                                data-size="${esc(size)}"
                                ${disabled ? "disabled title='Out of stock'" : ""}
                            >
                                ${esc(size)}
                            </button>
                        `;
                    }).join("")}
                </div>
                <p id="selected-size-message">
                    ${outOfStock ? "This item is currently out of stock." : "Please select a size"}
                </p>
            </div>

            <!-- QUANTITY SELECTION -->
            <div class="quantity-section">
                <h3>Quantity</h3>
                <div class="quantity-control">
                    <button type="button" id="quantity-minus" ${outOfStock ? "disabled" : ""}>−</button>
                    <span id="quantity-value">${quantity}</span>
                    <button type="button" id="quantity-plus" ${outOfStock ? "disabled" : ""}>+</button>
                </div>
            </div>

            <!-- ACTION BUTTONS -->
            <div class="product-actions-row">
                <button class="add-to-cart-btn" id="add-to-cart-btn" ${outOfStock ? "disabled" : ""}>
                    ${outOfStock ? "Out of Stock" : "Add to Cart"}
                </button>

                <button type="button" class="wishlist-toggle-btn ${inWish ? "active" : ""}" id="wishlist-toggle-btn">
                    ${inWish ? "♥ In Wishlist" : "♡ Add to Wishlist"}
                </button>
            </div>

            <div class="product-secondary-links">
                <a href="cart.html" class="secondary-action-link">Go to Cart &rarr;</a>
                <a href="shop.html" class="secondary-action-link">← Continue Shopping</a>
            </div>
        </div>
    `;

    // Image error & thumbnail switching
    const mainImage = document.getElementById("product-main-image");
    mainImage.addEventListener("error", function () {
        this.style.display = "none";
    });

    productContainer.querySelectorAll(".thumb-btn").forEach(btn => {
        btn.addEventListener("click", function () {
            productContainer.querySelectorAll(".thumb-btn").forEach(b => b.classList.remove("active"));
            this.classList.add("active");
            mainImage.style.display = "block";
            mainImage.src = this.dataset.src;
        });
    });

    // Size selection
    const sizeButtons = productContainer.querySelectorAll(".size-btn");
    const sizeMessage = document.getElementById("selected-size-message");
    const quantityValue = document.getElementById("quantity-value");

    sizeButtons.forEach(button => {
        button.addEventListener("click", function () {
            if (this.disabled) return;
            sizeButtons.forEach(btn => btn.classList.remove("selected"));
            this.classList.add("selected");
            selectedSize = this.dataset.size;

            const maxAllowed = Math.min(MAX_QUANTITY, getEffectiveStock(product, selectedSize));
            if (quantity > maxAllowed) {
                quantity = Math.max(1, maxAllowed);
                quantityValue.textContent = quantity;
            }

            sizeMessage.textContent = `Selected size: ${selectedSize}`;
            sizeMessage.style.color = "#7D556F";
        });
    });

    // Quantity selector
    const minusButton = document.getElementById("quantity-minus");
    const plusButton = document.getElementById("quantity-plus");

    minusButton.addEventListener("click", function () {
        if (quantity > MIN_QUANTITY) {
            quantity--;
            quantityValue.textContent = quantity;
        }
    });

    plusButton.addEventListener("click", function () {
        const currentMax = Math.min(MAX_QUANTITY, getEffectiveStock(product, selectedSize));
        if (quantity < currentMax) {
            quantity++;
            quantityValue.textContent = quantity;
        } else {
            window.StyleHub.showToast(`Maximum ${currentMax} units available for this selection.`, "info");
        }
    });

    // Add to cart
    const addToCartButton = document.getElementById("add-to-cart-btn");
    addToCartButton.addEventListener("click", function () {
        if (outOfStock) return;

        if (!selectedSize) {
            sizeMessage.textContent = "Please select a size first!";
            sizeMessage.style.color = "#C0392B";
            window.StyleHub.showToast("Please select a size first.", "error");
            return;
        }

        const availableForSize = getEffectiveStock(product, selectedSize);
        const existingInCart = window.StyleHub.getCart().find(
            i => i.productId === product._id && i.size === selectedSize
        );
        const currentCartQty = existingInCart ? Number(existingInCart.quantity) || 0 : 0;

        if (currentCartQty + quantity > availableForSize) {
            window.StyleHub.showToast(`Only ${availableForSize} unit(s) available in size ${selectedSize}.`, "error");
            return;
        }

        window.StyleHub.addToCart(product, selectedSize, quantity);
        sizeMessage.textContent = `Added ${quantity} × ${product.name} (${selectedSize}) to cart!`;
        sizeMessage.style.color = "#2E7D32";
        window.StyleHub.showToast("Product added to cart!", "success");
    });

    // Wishlist toggle
    const wishlistBtn = document.getElementById("wishlist-toggle-btn");
    wishlistBtn.addEventListener("click", async function () {
        const added = await window.StyleHub.toggleWishlist(product);
        wishlistBtn.classList.toggle("active", added);
        wishlistBtn.textContent = added ? "♥ In Wishlist" : "♡ Add to Wishlist";
    });
}

async function loadRelatedProducts(currentProduct) {
    if (!relatedSection || !relatedGrid) return;
    try {
        const res = await fetch(`${API_URL}?collection=${encodeURIComponent(currentProduct.productCollection || "")}`);
        if (!res.ok) return;
        const products = await res.json();
        const related = products
            .filter(p => p._id !== currentProduct._id)
            .slice(0, 4);

        if (related.length === 0) return;

        const esc = window.StyleHub.escapeHTML;
        relatedSection.hidden = false;
        relatedGrid.innerHTML = related.map(item => `
            <a href="product.html?id=${esc(item._id)}" class="related-card">
                <img src="${esc(item.image || "")}" alt="${esc(item.name)}" onerror="this.style.display='none'">
                <h4>${esc(item.name)}</h4>
                <p class="related-cat">${esc(item.category)}</p>
                <p class="related-price">₹${Number(item.price).toLocaleString("en-IN")}</p>
            </a>
        `).join("");
    } catch (err) {
        // Ignore related load errors
    }
}

async function fetchReviewsIfAvailable(pid) {
    const section = document.getElementById("product-reviews-section");
    if (!section) return;
    try {
        const res = await fetch(`https://stylehub-backend-fg8b.onrender.com/api/reviews/product/${pid}`);
        if (!res.ok) return;
        const data = await res.json();
        renderReviewsSection(section, pid, data.reviews || [], data.averageRating || 0);
    } catch (err) {
        // Reviews API will be added in Phase 14
    }
}

function renderReviewsSection(section, pid, reviews, avgRating) {
    const esc = window.StyleHub.escapeHTML;
    const token = window.StyleHub.getToken();
    section.hidden = false;

    const starsText = (rating) => "★".repeat(rating) + "☆".repeat(5 - rating);

    section.innerHTML = `
        <div class="reviews-header">
            <div>
                <h2>Customer Reviews</h2>
                <p class="reviews-summary">${reviews.length ? `${avgRating.toFixed(1)} / 5 based on ${reviews.length} review(s)` : "Be the first to review this piece."}</p>
            </div>
        </div>
        <div class="reviews-layout">
            <div class="reviews-list">
                ${reviews.length === 0 ? `<p class="reviews-empty">No reviews yet.</p>` : reviews.map(r => `
                    <div class="review-card">
                        <div class="review-card-top">
                            <strong>${esc(r.userName || "Customer")}</strong>
                            <span class="review-stars">${starsText(Number(r.rating) || 5)}</span>
                        </div>
                        <p class="review-comment">${esc(r.comment)}</p>
                        <small class="review-date">${r.createdAt ? new Date(r.createdAt).toLocaleDateString("en-IN") : ""}</small>
                    </div>
                `).join("")}
            </div>
            <div class="review-form-box">
                <h3>Write a Review</h3>
                ${token ? `
                    <form id="product-review-form">
                        <label for="review-rating">Rating</label>
                        <select id="review-rating" required>
                            <option value="5">5 Stars — Excellent</option>
                            <option value="4">4 Stars — Very Good</option>
                            <option value="3">3 Stars — Good</option>
                            <option value="2">2 Stars — Fair</option>
                            <option value="1">1 Star — Poor</option>
                        </select>
                        <label for="review-comment">Your Review</label>
                        <textarea id="review-comment" rows="3" placeholder="Share your experience with fit, fabric, and style..." required minlength="5"></textarea>
                        <button type="submit" class="submit-review-btn">Submit Review</button>
                    </form>
                ` : `
                    <p class="review-login-prompt">Please <a href="login.html?redirect=${encodeURIComponent("product.html?id=" + pid)}">login</a> to leave a review.</p>
                `}
            </div>
        </div>
    `;

    const form = document.getElementById("product-review-form");
    if (form) {
        form.addEventListener("submit", async (e) => {
            e.preventDefault();
            const rating = Number(document.getElementById("review-rating").value);
            const comment = document.getElementById("review-comment").value.trim();
            try {
                const res = await fetch(`https://stylehub-backend-fg8b.onrender.com/api/reviews/product/${pid}`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({ rating, comment })
                });
                const result = await res.json();
                if (!res.ok) throw new Error(result.message || "Could not submit review");
                window.StyleHub.showToast("Review submitted! Thank you.", "success");
                fetchReviewsIfAvailable(pid);
            } catch (err) {
                window.StyleHub.showToast(err.message, "error");
            }
        });
    }
}

loadProductDetails();
