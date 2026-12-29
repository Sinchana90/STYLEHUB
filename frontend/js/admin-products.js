let productsList = [];
let categoriesList = [];

const esc = (v) => window.AdminCommon.escapeHTML(v);

// ==============================
// TABS
// ==============================
document.querySelectorAll(".admin-tab-btn[data-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        document.querySelectorAll(".admin-tab-btn").forEach(b => b.classList.toggle("active", b === btn));
        ["products", "inventory", "categories"].forEach(name => {
            document.getElementById(`tab-${name}`).hidden = name !== target;
        });
    });
});

// ==============================
// LOAD DATA
// ==============================
async function loadCatalogData() {
    try {
        const [products, categories] = await Promise.all([
            window.AdminCommon.adminFetch("/admin/products"),
            window.AdminCommon.adminFetch("/admin/categories")
        ]);
        productsList = Array.isArray(products) ? products : [];
        categoriesList = Array.isArray(categories) ? categories : [];

        populateCategorySelects();
        renderProductsTable();
        renderInventoryTable();
        renderCategoriesTable();
    } catch (err) {
        window.AdminCommon.showToast(err.message || "Failed to load catalog", "error");
    }
}

function populateCategorySelects() {
    const prodCategory = document.getElementById("prod-category");
    const filterCategory = document.getElementById("prod-filter-category");

    const defaultCats = ["Dresses", "T-Shirts", "Shirts", "Jackets", "Trousers", "Gowns", "Accessories"];
    const names = Array.from(new Set([
        ...defaultCats,
        ...categoriesList.filter(c => c.isActive !== false).map(c => c.name)
    ])).sort();

    const prevProdVal = prodCategory.value;
    prodCategory.innerHTML = names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
    if (prevProdVal && names.includes(prevProdVal)) prodCategory.value = prevProdVal;

    const prevFilterVal = filterCategory.value;
    filterCategory.innerHTML = `<option value="all">All Categories</option>` +
        names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join("");
    if (prevFilterVal) filterCategory.value = prevFilterVal;
}

// ==============================
// PRODUCTS CRUD
// ==============================
function renderProductsTable() {
    const tbody = document.getElementById("admin-products-tbody");
    const search = document.getElementById("prod-search").value.trim().toLowerCase();
    const colFilter = document.getElementById("prod-filter-collection").value;
    const catFilter = document.getElementById("prod-filter-category").value;

    const filtered = productsList.filter(p => {
        const matchesSearch = !search ||
            (p.name || "").toLowerCase().includes(search) ||
            (p.category || "").toLowerCase().includes(search);
        const matchesCol = colFilter === "all" || p.productCollection === colFilter;
        const matchesCat = catFilter === "all" || p.category === catFilter;
        return matchesSearch && matchesCol && matchesCat;
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" class="dashboard-loading">No products match your filter.</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(p => {
        const stock = typeof p.stock === "number" ? p.stock : 25;
        const threshold = typeof p.lowStockThreshold === "number" ? p.lowStockThreshold : 5;
        let stockBadge = `<span class="admin-badge-ok">${stock} in stock</span>`;
        if (stock <= 0) stockBadge = `<span class="admin-badge-bad">Out of stock</span>`;
        else if (stock <= threshold) stockBadge = `<span class="admin-badge-warn">Low (${stock})</span>`;

        const availBadge = p.isAvailable === false
            ? `<span class="admin-badge-bad">Hidden</span>`
            : `<span class="admin-badge-ok">Active</span>`;

        return `
            <tr>
                <td>
                    <div style="display:flex; align-items:center; gap:10px;">
                        <img src="${esc(p.image || "")}" alt="${esc(p.name)}" class="admin-thumb" onerror="this.style.display='none'">
                        <div>
                            <strong>${esc(p.name)}</strong><br>
                            <small style="color:#8b6c72;">${esc(p.styleTag || "Casual")}</small>
                        </div>
                    </div>
                </td>
                <td>${esc(p.productCollection)}</td>
                <td>${esc(p.category)}</td>
                <td>${window.AdminCommon.formatCurrency(p.price)}</td>
                <td>${stockBadge}</td>
                <td>${availBadge}</td>
                <td>
                    <button type="button" class="admin-btn-secondary edit-prod-btn" data-id="${esc(p._id)}">Edit</button>
                    <button type="button" class="admin-btn-danger delete-prod-btn" data-id="${esc(p._id)}">Delete</button>
                </td>
            </tr>
        `;
    }).join("");

    tbody.querySelectorAll(".edit-prod-btn").forEach(btn => {
        btn.addEventListener("click", () => startEditProduct(btn.dataset.id));
    });
    tbody.querySelectorAll(".delete-prod-btn").forEach(btn => {
        btn.addEventListener("click", () => deleteProduct(btn.dataset.id));
    });
}

function startEditProduct(id) {
    const p = productsList.find(item => item._id === id);
    if (!p) return;

    document.getElementById("prod-id").value = p._id;
    document.getElementById("prod-name").value = p.name || "";
    document.getElementById("prod-price").value = p.price ?? 0;
    document.getElementById("prod-collection").value = p.productCollection || "Women";
    document.getElementById("prod-category").value = p.category || "";
    document.getElementById("prod-image").value = p.image || "";
    document.getElementById("prod-style-tag").value = p.styleTag || "Casual";
    document.getElementById("prod-sizes").value = Array.isArray(p.sizes) && p.sizes.length ? p.sizes.join(", ") : "XS, S, M, L, XL, XXL";
    document.getElementById("prod-stock").value = typeof p.stock === "number" ? p.stock : 25;
    document.getElementById("prod-description").value = p.description || "";
    document.getElementById("prod-available").checked = p.isAvailable !== false;
    document.getElementById("prod-featured").checked = Boolean(p.featured);
    document.getElementById("prod-new-arrival").checked = p.isNewArrival !== false;
    document.getElementById("prod-best-seller").checked = Boolean(p.isBestSeller);

    document.getElementById("product-form-heading").textContent = `Edit Product: ${p.name}`;
    document.getElementById("save-product-btn").textContent = "Update Product";
    document.getElementById("cancel-edit-product-btn").hidden = false;
    window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetProductForm() {
    document.getElementById("admin-product-form").reset();
    document.getElementById("prod-id").value = "";
    document.getElementById("prod-sizes").value = "XS, S, M, L, XL, XXL";
    document.getElementById("prod-stock").value = "25";
    document.getElementById("prod-available").checked = true;
    document.getElementById("prod-new-arrival").checked = true;
    document.getElementById("product-form-heading").textContent = "Add New Product";
    document.getElementById("save-product-btn").textContent = "Add Product";
    document.getElementById("cancel-edit-product-btn").hidden = true;
}

async function deleteProduct(id) {
    const p = productsList.find(item => item._id === id);
    if (!confirm(`Delete "${p ? p.name : "this product"}" permanently?`)) return;

    try {
        await window.AdminCommon.adminFetch(`/admin/products/${id}`, { method: "DELETE" });
        window.AdminCommon.showToast("Product deleted!", "info");
        await loadCatalogData();
    } catch (err) {
        window.AdminCommon.showToast(err.message, "error");
    }
}

document.getElementById("cancel-edit-product-btn").addEventListener("click", resetProductForm);

document.getElementById("admin-product-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("prod-id").value;
    const payload = {
        name: document.getElementById("prod-name").value.trim(),
        price: Number(document.getElementById("prod-price").value),
        productCollection: document.getElementById("prod-collection").value,
        category: document.getElementById("prod-category").value,
        image: document.getElementById("prod-image").value.trim(),
        styleTag: document.getElementById("prod-style-tag").value,
        sizes: document.getElementById("prod-sizes").value,
        stock: Number(document.getElementById("prod-stock").value),
        description: document.getElementById("prod-description").value.trim(),
        isAvailable: document.getElementById("prod-available").checked,
        featured: document.getElementById("prod-featured").checked,
        isNewArrival: document.getElementById("prod-new-arrival").checked,
        isBestSeller: document.getElementById("prod-best-seller").checked
    };

    const btn = document.getElementById("save-product-btn");
    btn.disabled = true;

    try {
        const endpoint = id ? `/admin/products/${id}` : "/admin/products";
        const method = id ? "PUT" : "POST";
        const res = await window.AdminCommon.adminFetch(endpoint, {
            method,
            body: JSON.stringify(payload)
        });
        window.AdminCommon.showToast(res.message || "Product saved!", "success");
        resetProductForm();
        await loadCatalogData();
    } catch (err) {
        window.AdminCommon.showToast(err.message, "error");
    } finally {
        btn.disabled = false;
    }
});

["prod-search", "prod-filter-collection", "prod-filter-category"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener(id === "prod-search" ? "input" : "change", renderProductsTable);
});

// ==============================
// INVENTORY MANAGEMENT
// ==============================
function formatSizeStockInput(stockBySize) {
    if (!stockBySize || typeof stockBySize !== "object") return "";
    return Object.entries(stockBySize).map(([k, v]) => `${k}:${v}`).join(", ");
}

function parseSizeStockInput(str) {
    const text = (str || "").trim();
    if (!text) return {};
    const obj = {};
    text.split(",").forEach(pair => {
        const [size, qty] = pair.split(":").map(s => s.trim());
        if (size && qty !== undefined && !Number.isNaN(Number(qty))) {
            obj[size.toUpperCase()] = Math.max(0, Math.floor(Number(qty)));
        }
    });
    return obj;
}

function renderInventoryTable() {
    const tbody = document.getElementById("admin-inventory-tbody");
    const statusFilter = document.getElementById("inv-filter-status").value;

    const totalSkus = productsList.length;
    const lowCount = productsList.filter(p => {
        const s = typeof p.stock === "number" ? p.stock : 25;
        const t = typeof p.lowStockThreshold === "number" ? p.lowStockThreshold : 5;
        return s > 0 && s <= t;
    }).length;
    const outCount = productsList.filter(p => (typeof p.stock === "number" ? p.stock : 25) <= 0).length;

    document.getElementById("inv-total-skus").textContent = totalSkus;
    document.getElementById("inv-low-stock").textContent = lowCount;
    document.getElementById("inv-out-stock").textContent = outCount;

    const filtered = productsList.filter(p => {
        const s = typeof p.stock === "number" ? p.stock : 25;
        const t = typeof p.lowStockThreshold === "number" ? p.lowStockThreshold : 5;
        if (statusFilter === "low") return s > 0 && s <= t;
        if (statusFilter === "out") return s <= 0;
        return true;
    });

    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" class="dashboard-loading">No products in this inventory state.</td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(p => {
        const stock = typeof p.stock === "number" ? p.stock : 25;
        const threshold = typeof p.lowStockThreshold === "number" ? p.lowStockThreshold : 5;
        const sizeStr = formatSizeStockInput(p.stockBySize);
        return `
            <tr data-inv-id="${esc(p._id)}">
                <td><strong>${esc(p.name)}</strong><br><small style="color:#8b6c72;">${esc(p.productCollection)} / ${esc(p.category)}</small></td>
                <td><input type="number" class="inv-stock-input" min="0" value="${stock}" style="width:90px; padding:7px;"></td>
                <td><input type="text" class="inv-size-input" value="${esc(sizeStr)}" placeholder="S:5, M:10, L:8" style="width:170px; padding:7px;"></td>
                <td><input type="number" class="inv-threshold-input" min="0" value="${threshold}" style="width:80px; padding:7px;"></td>
                <td>
                    <select class="inv-avail-select" style="padding:7px;">
                        <option value="true" ${p.isAvailable !== false ? "selected" : ""}>Available</option>
                        <option value="false" ${p.isAvailable === false ? "selected" : ""}>Hidden</option>
                    </select>
                </td>
                <td><button type="button" class="admin-btn-primary save-inv-btn">Save</button></td>
            </tr>
        `;
    }).join("");

    tbody.querySelectorAll(".save-inv-btn").forEach(btn => {
        btn.addEventListener("click", async () => {
            const row = btn.closest("tr");
            const id = row.dataset.invId;
            const stock = Number(row.querySelector(".inv-stock-input").value);
            const sizeText = row.querySelector(".inv-size-input").value;
            const lowStockThreshold = Number(row.querySelector(".inv-threshold-input").value);
            const isAvailable = row.querySelector(".inv-avail-select").value === "true";

            const stockBySize = parseSizeStockInput(sizeText);
            const payload = {
                stock,
                lowStockThreshold,
                isAvailable
            };
            if (Object.keys(stockBySize).length > 0) {
                payload.stockBySize = stockBySize;
            }

            btn.disabled = true;
            try {
                await window.AdminCommon.adminFetch(`/admin/products/${id}/stock`, {
                    method: "PATCH",
                    body: JSON.stringify(payload)
                });
                window.AdminCommon.showToast("Inventory updated!", "success");
                await loadCatalogData();
            } catch (err) {
                window.AdminCommon.showToast(err.message, "error");
            } finally {
                btn.disabled = false;
            }
        });
    });
}

document.getElementById("inv-filter-status").addEventListener("change", renderInventoryTable);

// ==============================
// CATEGORIES MANAGEMENT
// ==============================
function renderCategoriesTable() {
    const tbody = document.getElementById("admin-categories-tbody");
    if (categoriesList.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="dashboard-loading">No categories found.</td></tr>`;
        return;
    }

    tbody.innerHTML = categoriesList.map(c => `
        <tr>
            <td><strong>${esc(c.name)}</strong>${c.description ? `<br><small style="color:#8b6c72;">${esc(c.description)}</small>` : ""}</td>
            <td>${esc(c.productCollection || "All")}</td>
            <td>${c.productCount ?? 0}</td>
            <td>${c.isActive !== false ? `<span class="admin-badge-ok">Active</span>` : `<span class="admin-badge-bad">Inactive</span>`}</td>
            <td>
                <button type="button" class="admin-btn-secondary edit-cat-btn" data-id="${esc(c._id)}">Edit</button>
                <button type="button" class="admin-btn-danger delete-cat-btn" data-id="${esc(c._id)}">Delete</button>
            </td>
        </tr>
    `).join("");

    tbody.querySelectorAll(".edit-cat-btn").forEach(btn => {
        btn.addEventListener("click", () => {
            const cat = categoriesList.find(c => c._id === btn.dataset.id);
            if (!cat) return;
            document.getElementById("cat-id").value = cat._id;
            document.getElementById("cat-name").value = cat.name;
            document.getElementById("cat-collection").value = cat.productCollection || "All";
            document.getElementById("cat-desc").value = cat.description || "";
            document.getElementById("cat-form-heading").textContent = `Edit Category: ${cat.name}`;
            document.getElementById("cancel-edit-cat-btn").hidden = false;
        });
    });

    tbody.querySelectorAll(".delete-cat-btn").forEach(btn => {
        btn.addEventListener("click", async () => {
            const cat = categoriesList.find(c => c._id === btn.dataset.id);
            if (!confirm(`Delete category "${cat ? cat.name : ""}"?`)) return;
            try {
                await window.AdminCommon.adminFetch(`/admin/categories/${btn.dataset.id}`, { method: "DELETE" });
                window.AdminCommon.showToast("Category deleted!", "info");
                await loadCatalogData();
            } catch (err) {
                window.AdminCommon.showToast(err.message, "error");
            }
        });
    });
}

function resetCategoryForm() {
    document.getElementById("admin-category-form").reset();
    document.getElementById("cat-id").value = "";
    document.getElementById("cat-form-heading").textContent = "Add Category";
    document.getElementById("cancel-edit-cat-btn").hidden = true;
}

document.getElementById("cancel-edit-cat-btn").addEventListener("click", resetCategoryForm);

document.getElementById("admin-category-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("cat-id").value;
    const payload = {
        name: document.getElementById("cat-name").value.trim(),
        productCollection: document.getElementById("cat-collection").value,
        description: document.getElementById("cat-desc").value.trim()
    };

    try {
        const res = await window.AdminCommon.adminFetch(
            id ? `/admin/categories/${id}` : "/admin/categories",
            { method: id ? "PUT" : "POST", body: JSON.stringify(payload) }
        );
        window.AdminCommon.showToast(res.message || "Category saved!", "success");
        resetCategoryForm();
        await loadCatalogData();
    } catch (err) {
        window.AdminCommon.showToast(err.message, "error");
    }
});

document.addEventListener("DOMContentLoaded", loadCatalogData);
