const wishlistContainer = document.getElementById("wishlist-container");
const wishlistCountText = document.getElementById("wishlist-count-text");

async function initWishlistPage() {
    if (window.StyleHub.getToken()) {
        await window.StyleHub.syncWishlistFromServer();
    }
    renderWishlist();
}

function renderWishlist() {
    const items = window.StyleHub.getWishlist();
    const esc = window.StyleHub.escapeHTML;

    if (wishlistCountText) {
        wishlistCountText.textContent = items.length
            ? `${items.length} saved item${items.length !== 1 ? "s" : ""} in your wishlist.`
            : "Your wishlist is currently empty.";
    }

    if (items.length === 0) {
        wishlistContainer.innerHTML = `
            <div class="no-products">
                <h3>Your wishlist is empty</h3>
                <p>Save your favorite styles while browsing so you can revisit them anytime.</p>
                <a href="shop.html" class="reset-shop-btn" style="display:inline-block; text-decoration:none;">Explore Collection</a>
            </div>
        `;
        return;
    }

    wishlistContainer.innerHTML = `
        <div class="wishlist-grid">
            ${items.map(item => {
                const pid = item._id || item.productId || item.id;
                return `
                    <div class="wishlist-card" data-id="${esc(pid)}">
                        <img src="${esc(item.image || "")}" alt="${esc(item.name)}" class="wish-open" onerror="this.style.display='none'">
                        <h3 class="wish-open">${esc(item.name)}</h3>
                        <small>${esc(item.productCollection || item.collection || "")} | ${esc(item.category || "")}</small>
                        <p class="wishlist-price">₹${Number(item.price || 0).toLocaleString("en-IN")}</p>
                        <div class="wishlist-actions">
                            <button type="button" class="wish-move-btn">Move to Cart</button>
                            <button type="button" class="wish-remove-btn">Remove</button>
                        </div>
                    </div>
                `;
            }).join("")}
        </div>
    `;

    wishlistContainer.querySelectorAll(".wishlist-card").forEach(card => {
        const pid = card.dataset.id;
        const item = items.find(i => (i._id || i.productId || i.id) === pid);
        if (!item) return;

        card.querySelectorAll(".wish-open").forEach(el => {
            el.addEventListener("click", () => {
                window.location.href = `product.html?id=${pid}`;
            });
        });

        card.querySelector(".wish-move-btn").addEventListener("click", async () => {
            const defaultSize = Array.isArray(item.sizes) && item.sizes.length > 0 ? item.sizes[0] : "M";
            window.StyleHub.addToCart(item, defaultSize, 1);
            await window.StyleHub.toggleWishlist(item);
            window.StyleHub.showToast(`${item.name} moved to cart!`, "success");
            renderWishlist();
        });

        card.querySelector(".wish-remove-btn").addEventListener("click", async () => {
            await window.StyleHub.toggleWishlist(item);
            renderWishlist();
        });
    });
}

document.addEventListener("DOMContentLoaded", initWishlistPage);
