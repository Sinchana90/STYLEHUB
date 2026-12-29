const API_URL = "https://stylehub-backend-fg8b.onrender.com/api/products";

function createProductCardElement(product) {
    const card = document.createElement("div");
    card.className = "product-card";
    card.style.cursor = "pointer";
    card.setAttribute("role", "link");
    card.setAttribute("tabindex", "0");

    const inWish = window.StyleHub && window.StyleHub.isInWishlist(product._id);
    const outOfStock = product.isAvailable === false || (typeof product.stock === "number" && product.stock <= 0);

    const safeName = window.StyleHub ? window.StyleHub.escapeHTML(product.name) : product.name;
    const safeCat = window.StyleHub ? window.StyleHub.escapeHTML(product.category) : product.category;
    const safeImg = window.StyleHub ? window.StyleHub.escapeHTML(product.image || "") : (product.image || "");

    card.innerHTML = `
        <button type="button" class="card-wishlist-btn ${inWish ? "active" : ""}" aria-label="Toggle wishlist" title="Wishlist">
            ${inWish ? "♥" : "♡"}
        </button>
        <img src="${safeImg}" alt="${safeName}" loading="lazy">
        <h3>${safeName}</h3>
        <p>${safeCat}</p>
        <p class="price">₹${Number(product.price).toLocaleString("en-IN")}</p>
        <button type="button" class="quick-add-btn" ${outOfStock ? "disabled" : ""}>
            ${outOfStock ? "Out of Stock" : "Add to Cart"}
        </button>
    `;

    const imgEl = card.querySelector("img");
    imgEl.addEventListener("error", function () {
        this.style.display = "none";
    });

    card.addEventListener("click", (e) => {
        if (e.target.closest("button")) return;
        window.location.href = `product.html?id=${product._id}`;
    });

    card.addEventListener("keydown", (e) => {
        if ((e.key === "Enter" || e.key === " ") && !e.target.closest("button")) {
            e.preventDefault();
            window.location.href = `product.html?id=${product._id}`;
        }
    });

    const wishBtn = card.querySelector(".card-wishlist-btn");
    wishBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        if (!window.StyleHub) return;
        const added = await window.StyleHub.toggleWishlist(product);
        wishBtn.classList.toggle("active", added);
        wishBtn.textContent = added ? "♥" : "♡";
    });

    const addBtn = card.querySelector(".quick-add-btn");
    addBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (outOfStock) return;
        const defaultSize = Array.isArray(product.sizes) && product.sizes.length > 0
            ? product.sizes[0]
            : "M";
        window.StyleHub.addToCart(product, defaultSize, 1);
        window.StyleHub.showToast(`${product.name} (${defaultSize}) added to cart!`, "success");
    });

    return card;
}

async function loadProducts() {
    const menContainer = document.getElementById("men-products");
    const womenContainer = document.getElementById("women-products");
    const featuredContainer = document.getElementById("featured-products");

    try {
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error("Failed to fetch products");
        const products = await response.json();

        menContainer.innerHTML = "";
        womenContainer.innerHTML = "";
        if (featuredContainer) featuredContainer.innerHTML = "";

        const menProducts = products.filter(p => p.productCollection === "Men").slice(0, 3);
        const womenProducts = products.filter(p => p.productCollection === "Women").slice(0, 3);

        if (menProducts.length === 0) {
            menContainer.innerHTML = `<p style="grid-column:1/-1; text-align:center; color:#887783;">No Men's products available yet.</p>`;
        } else {
            menProducts.forEach(p => menContainer.appendChild(createProductCardElement(p)));
        }

        if (womenProducts.length === 0) {
            womenContainer.innerHTML = `<p style="grid-column:1/-1; text-align:center; color:#887783;">No Women's products available yet.</p>`;
        } else {
            womenProducts.forEach(p => womenContainer.appendChild(createProductCardElement(p)));
        }

        if (featuredContainer) {
            const featuredList = products
                .filter(p => p.featured || p.isNewArrival || p.isBestSeller);
            const displayList = (featuredList.length > 0 ? featuredList : products).slice(0, 4);

            if (displayList.length === 0) {
                featuredContainer.innerHTML = `<p style="grid-column:1/-1; text-align:center; color:#887783;">No featured products available yet.</p>`;
            } else {
                displayList.forEach(p => featuredContainer.appendChild(createProductCardElement(p)));
            }
        }
    } catch (error) {
        console.error("Error loading products:", error);
        const errHTML = `<p style="grid-column:1/-1; text-align:center; color:#A34F50; padding:20px;">Unable to load products. Please verify the backend server is running.</p>`;
        if (menContainer) menContainer.innerHTML = errHTML;
        if (womenContainer) womenContainer.innerHTML = errHTML;
        if (featuredContainer) featuredContainer.innerHTML = errHTML;
    }
}

async function loadActiveBanners() {
    const promoSection = document.getElementById("home-promo-banners");
    if (!promoSection) return;
    try {
        const res = await fetch("https://stylehub-backend-fg8b.onrender.com/api/banners/active");
        if (!res.ok) return;
        const banners = await res.json();
        if (!Array.isArray(banners) || banners.length === 0) return;

        // First active banner updates hero if marked hero, or render promo cards
        const heroBanner = banners.find(b => b.placement === "hero");
        if (heroBanner) {
            const h1 = document.getElementById("hero-heading");
            const desc = document.getElementById("hero-description");
            const cta = document.getElementById("hero-cta");
            if (h1 && heroBanner.heading) h1.textContent = heroBanner.heading;
            if (desc && heroBanner.description) desc.textContent = heroBanner.description;
            if (cta && heroBanner.buttonText) {
                cta.textContent = heroBanner.buttonText;
                if (heroBanner.buttonLink) cta.href = heroBanner.buttonLink;
            }
        }

        const promoBanners = banners.filter(b => b.placement !== "hero");
        if (promoBanners.length > 0) {
            promoSection.hidden = false;
            promoSection.innerHTML = promoBanners.map(b => `
                <div class="promo-banner-card">
                    ${b.image ? `<img src="${window.StyleHub.escapeHTML(b.image)}" alt="${window.StyleHub.escapeHTML(b.heading)}" onerror="this.style.display='none'">` : ""}
                    <div class="promo-banner-content">
                        <h3>${window.StyleHub.escapeHTML(b.heading)}</h3>
                        <p>${window.StyleHub.escapeHTML(b.description || "")}</p>
                        <a href="${window.StyleHub.escapeHTML(b.buttonLink || "shop.html")}" class="promo-banner-btn">${window.StyleHub.escapeHTML(b.buttonText || "Shop Now")} &rarr;</a>
                    </div>
                </div>
            `).join("");
        }
    } catch (err) {
        // Silently ignore if banners endpoint not yet populated
    }
}

document.addEventListener("DOMContentLoaded", () => {
    loadProducts();
    loadActiveBanners();
});
