const API_URL = "https://stylehub-backend-fg8b.onrender.com/api/products";

const productGrid = document.getElementById("shop-product-grid");
const searchInput = document.getElementById("shop-search-input");
const clearSearchBtn = document.getElementById("clear-search-btn");
const clearAllBtn = document.getElementById("clear-all-filters-btn");
const sortSelect = document.getElementById("sort-products");
const resultsCountEl = document.getElementById("shop-results-count");
const heroTitle = document.getElementById("shop-hero-title");
const heroSubtitle = document.getElementById("shop-hero-subtitle");

const collectionFilters = document.querySelectorAll(".collection-filter");
const tagFilters = document.querySelectorAll(".tag-filter");
const priceFilters = document.querySelectorAll(".price-filter");

let allProducts = [];

function getCategoryFilters() {
    return document.querySelectorAll(".category-filter");
}

function getSelectedValues(filters) {
    return Array.from(filters)
        .filter(filter => filter.checked)
        .map(filter => filter.value);
}

function syncDynamicCategories(products) {
    const group = document.getElementById("category-filter-group");
    const pillsContainer = document.getElementById("shop-category-pills");
    if (!group || !pillsContainer) return;

    const existingCheckboxValues = new Set(
        Array.from(getCategoryFilters()).map(el => el.value.toLowerCase())
    );
    const existingPillValues = new Set(
        Array.from(pillsContainer.querySelectorAll(".category-item")).map(el => (el.dataset.category || "").toLowerCase())
    );

    products.forEach(p => {
        const cat = (p.category || "").trim();
        if (!cat) return;
        const lower = cat.toLowerCase();

        if (!existingCheckboxValues.has(lower)) {
            existingCheckboxValues.add(lower);
            const label = document.createElement("label");
            const input = document.createElement("input");
            input.type = "checkbox";
            input.className = "category-filter";
            input.value = cat;
            input.addEventListener("change", displayProducts);
            label.appendChild(input);
            label.appendChild(document.createTextNode(" " + cat));
            group.appendChild(label);
        }

        if (!existingPillValues.has(lower)) {
            existingPillValues.add(lower);
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "category-item";
            btn.dataset.category = cat;
            btn.textContent = cat;
            btn.addEventListener("click", () => selectCategoryPill(cat, btn));
            pillsContainer.appendChild(btn);
        }
    });
}

function selectCategoryPill(selectedCategory, clickedBtn) {
    document.querySelectorAll(".category-item").forEach(btn => btn.classList.remove("active"));
    if (clickedBtn) clickedBtn.classList.add("active");

    getCategoryFilters().forEach(filter => {
        filter.checked = selectedCategory ? filter.value.toLowerCase() === selectedCategory.toLowerCase() : false;
    });

    displayProducts();
    document.getElementById("products").scrollIntoView({ behavior: "smooth" });
}

function applyUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const selectedCollection = params.get("collection");
    const selectedCategory = params.get("category");
    const searchQuery = params.get("search");
    const selectedTag = params.get("tag");
    const selectedSort = params.get("sort");

    if (selectedCollection) {
        collectionFilters.forEach(filter => {
            filter.checked = filter.value.toLowerCase() === selectedCollection.toLowerCase();
        });
        if (heroTitle) heroTitle.innerHTML = `${window.StyleHub.escapeHTML(selectedCollection)}'s<br>Collection`;
        if (heroSubtitle) heroSubtitle.textContent = `CURATED FOR ${selectedCollection.toUpperCase()}`;
    }

    if (selectedTag) {
        tagFilters.forEach(filter => {
            filter.checked = filter.value.toLowerCase() === selectedTag.toLowerCase();
        });
        if (heroTitle && !selectedCollection) {
            heroTitle.innerHTML = `${window.StyleHub.escapeHTML(selectedTag)}<br>Collection`;
        }
    }

    if (selectedCategory) {
        getCategoryFilters().forEach(filter => {
            filter.checked = filter.value.toLowerCase() === selectedCategory.toLowerCase();
        });
        document.querySelectorAll(".category-item").forEach(btn => {
            btn.classList.toggle("active", (btn.dataset.category || "").toLowerCase() === selectedCategory.toLowerCase());
        });
    }

    if (searchQuery) {
        searchInput.value = searchQuery;
        if (clearSearchBtn) clearSearchBtn.hidden = false;
    }

    if (selectedSort && sortSelect) {
        const optionExists = Array.from(sortSelect.options).some(opt => opt.value === selectedSort);
        if (optionExists) sortSelect.value = selectedSort;
    }
}

async function loadShopProducts() {
    try {
        const response = await fetch(API_URL);
        if (!response.ok) throw new Error("Could not load products");

        allProducts = await response.json();
        syncDynamicCategories(allProducts);
        applyUrlParams();
        displayProducts();
    } catch (error) {
        console.error("Product loading error:", error);
        productGrid.innerHTML = `
            <div class="no-products">
                <h3>Unable to load products</h3>
                <p>Please check that the STYLEHUB backend server is running on port 5000.</p>
                <button type="button" class="reset-shop-btn" onclick="loadShopProducts()">Retry</button>
            </div>
        `;
    }
}

function resetAllFilters() {
    searchInput.value = "";
    if (clearSearchBtn) clearSearchBtn.hidden = true;
    collectionFilters.forEach(f => { f.checked = false; });
    getCategoryFilters().forEach(f => { f.checked = false; });
    tagFilters.forEach(f => { f.checked = false; });
    priceFilters.forEach(f => { f.checked = false; });
    sortSelect.value = "default";
    document.querySelectorAll(".category-item").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.category === "");
    });
    if (heroTitle) heroTitle.innerHTML = "Discover Your<br>Style";
    if (heroSubtitle) heroSubtitle.textContent = "THE STYLEHUB COLLECTION";
    displayProducts();
}

function displayProducts() {
    let filteredProducts = [...allProducts];

    const searchText = searchInput.value.trim().toLowerCase();
    if (clearSearchBtn) {
        clearSearchBtn.hidden = searchText.length === 0;
    }

    if (searchText) {
        filteredProducts = filteredProducts.filter(product =>
            (product.name || "").toLowerCase().includes(searchText) ||
            (product.category || "").toLowerCase().includes(searchText) ||
            (product.productCollection || "").toLowerCase().includes(searchText) ||
            (product.styleTag || "").toLowerCase().includes(searchText)
        );
    }

    const selectedCollections = getSelectedValues(collectionFilters);
    if (selectedCollections.length > 0) {
        filteredProducts = filteredProducts.filter(product =>
            selectedCollections.includes(product.productCollection)
        );
    }

    const selectedTags = getSelectedValues(tagFilters);
    if (selectedTags.length > 0) {
        filteredProducts = filteredProducts.filter(product =>
            selectedTags.some(t => (product.styleTag || "Casual").toLowerCase() === t.toLowerCase())
        );
    }

    const selectedCategories = getSelectedValues(getCategoryFilters());
    if (selectedCategories.length > 0) {
        filteredProducts = filteredProducts.filter(product =>
            selectedCategories.some(c => (product.category || "").toLowerCase() === c.toLowerCase())
        );
    }

    const selectedPrices = getSelectedValues(priceFilters);
    if (selectedPrices.length > 0) {
        filteredProducts = filteredProducts.filter(product => {
            const price = Number(product.price);
            return selectedPrices.some(range => {
                if (range === "under-1000") return price < 1000;
                if (range === "1000-3000") return price >= 1000 && price <= 3000;
                if (range === "above-3000") return price > 3000;
                return false;
            });
        });
    }

    const sortValue = sortSelect.value;
    if (sortValue === "low-high") {
        filteredProducts.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sortValue === "high-low") {
        filteredProducts.sort((a, b) => Number(b.price) - Number(a.price));
    } else if (sortValue === "newest") {
        filteredProducts.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    } else if (sortValue === "name-asc") {
        filteredProducts.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
    }

    if (resultsCountEl) {
        resultsCountEl.textContent = `Showing ${filteredProducts.length} of ${allProducts.length} products`;
    }

    renderProducts(filteredProducts);
}

function openProductDetails(product) {
    window.location.href = `product.html?id=${product._id}`;
}

function renderProducts(products) {
    productGrid.innerHTML = "";

    if (products.length === 0) {
        productGrid.innerHTML = `
            <div class="no-products">
                <h3>No products found</h3>
                <p>Try adjusting your search query or clearing your active filters.</p>
                <button type="button" class="reset-shop-btn" id="empty-reset-btn">Clear Search &amp; Filters</button>
            </div>
        `;
        const resetBtn = document.getElementById("empty-reset-btn");
        if (resetBtn) resetBtn.addEventListener("click", resetAllFilters);
        return;
    }

    products.forEach(product => {
        const card = document.createElement("div");
        card.className = "product-card";
        card.style.cursor = "pointer";
        card.setAttribute("role", "link");
        card.setAttribute("tabindex", "0");

        const stock = typeof product.stock === "number" ? product.stock : 25;
        const threshold = typeof product.lowStockThreshold === "number" ? product.lowStockThreshold : 5;
        const outOfStock = product.isAvailable === false || stock <= 0;
        const lowStock = !outOfStock && stock <= threshold;
        const inWish = window.StyleHub.isInWishlist(product._id);

        const wishBtn = document.createElement("button");
        wishBtn.type = "button";
        wishBtn.className = `card-wishlist-btn ${inWish ? "active" : ""}`;
        wishBtn.setAttribute("aria-label", "Toggle wishlist");
        wishBtn.textContent = inWish ? "♥" : "♡";
        wishBtn.addEventListener("click", async (e) => {
            e.stopPropagation();
            const added = await window.StyleHub.toggleWishlist(product);
            wishBtn.classList.toggle("active", added);
            wishBtn.textContent = added ? "♥" : "♡";
        });
        card.appendChild(wishBtn);

        if (outOfStock) {
            const badge = document.createElement("span");
            badge.className = "stock-tag out";
            badge.textContent = "Out of Stock";
            card.appendChild(badge);
        } else if (lowStock) {
            const badge = document.createElement("span");
            badge.className = "stock-tag low";
            badge.textContent = `Only ${stock} left`;
            card.appendChild(badge);
        }

        const image = document.createElement("img");
        image.src = product.image || "";
        image.alt = product.name;
        image.loading = "lazy";
        image.onerror = function () {
            this.style.display = "none";
            const ph = document.createElement("div");
            ph.className = "product-placeholder";
            ph.textContent = "STYLEHUB";
            card.insertBefore(ph, card.querySelector("h3"));
        };

        const name = document.createElement("h3");
        name.textContent = product.name;

        const price = document.createElement("p");
        price.textContent = `₹${Number(product.price).toLocaleString("en-IN")}`;

        const category = document.createElement("small");
        category.textContent = `${product.productCollection} | ${product.category}`;

        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "shop-quick-add";
        addBtn.disabled = outOfStock;
        addBtn.textContent = outOfStock ? "Out of Stock" : "Add to Cart";
        addBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            if (outOfStock) return;
            const defaultSize = Array.isArray(product.sizes) && product.sizes.length > 0 ? product.sizes[0] : "M";
            window.StyleHub.addToCart(product, defaultSize, 1);
            window.StyleHub.showToast(`${product.name} (${defaultSize}) added to cart!`, "success");
        });

        card.appendChild(image);
        card.appendChild(name);
        card.appendChild(price);
        card.appendChild(category);
        card.appendChild(addBtn);

        card.addEventListener("click", (e) => {
            if (e.target.closest("button")) return;
            openProductDetails(product);
        });

        card.addEventListener("keydown", (e) => {
            if ((e.key === "Enter" || e.key === " ") && !e.target.closest("button")) {
                e.preventDefault();
                openProductDetails(product);
            }
        });

        productGrid.appendChild(card);
    });
}

// Event listeners
searchInput.addEventListener("input", displayProducts);

if (clearSearchBtn) {
    clearSearchBtn.addEventListener("click", () => {
        searchInput.value = "";
        displayProducts();
        searchInput.focus();
    });
}

if (clearAllBtn) {
    clearAllBtn.addEventListener("click", resetAllFilters);
}

collectionFilters.forEach(filter => filter.addEventListener("change", displayProducts));
tagFilters.forEach(filter => filter.addEventListener("change", displayProducts));
getCategoryFilters().forEach(filter => filter.addEventListener("change", displayProducts));
priceFilters.forEach(filter => filter.addEventListener("change", displayProducts));
sortSelect.addEventListener("change", displayProducts);

document.querySelectorAll(".category-item[data-category]").forEach(button => {
    button.addEventListener("click", function () {
        selectCategoryPill(this.dataset.category, this);
    });
});

loadShopProducts();
