const Product = require("../models/Product");

/**
 * Ensures legacy product documents without an explicit `stock` field
 * get initialized to the schema default (25) safely before atomic updates.
 */
async function ensureStockInitialized(productId) {
    await Product.updateOne(
        { _id: productId, stock: { $exists: false } },
        { $set: { stock: 25 } }
    );
}

/**
 * Atomically reserves/decrements stock for an array of order items.
 * Rolls back any already-reserved items if a subsequent item fails.
 */
async function reserveStockForItems(items) {
    const reserved = [];

    try {
        for (const item of items) {
            if (!item.productId) continue;

            await ensureStockInitialized(item.productId);
            const product = await Product.findById(item.productId);

            if (!product) {
                throw new Error(`Product "${item.name}" is no longer available.`);
            }
            if (product.isAvailable === false) {
                throw new Error(`"${product.name}" is currently unavailable.`);
            }

            const qty = Math.max(1, Number(item.quantity) || 1);
            const size = (item.size || "").trim();
            const hasSizeStock =
                size &&
                product.stockBySize &&
                product.stockBySize.has(size);

            if (hasSizeStock) {
                const sizeKey = `stockBySize.${size}`;
                const updated = await Product.findOneAndUpdate(
                    {
                        _id: product._id,
                        isAvailable: { $ne: false },
                        stock: { $gte: qty },
                        [sizeKey]: { $gte: qty }
                    },
                    {
                        $inc: { stock: -qty, [sizeKey]: -qty }
                    },
                    { new: true }
                );

                if (!updated) {
                    throw new Error(`Insufficient stock for "${product.name}" (Size ${size}).`);
                }

                reserved.push({ productId: product._id, qty, size, hasSizeStock: true });
            } else {
                const updated = await Product.findOneAndUpdate(
                    {
                        _id: product._id,
                        isAvailable: { $ne: false },
                        stock: { $gte: qty }
                    },
                    {
                        $inc: { stock: -qty }
                    },
                    { new: true }
                );

                if (!updated) {
                    throw new Error(`Insufficient stock for "${product.name}". Available: ${product.stock}.`);
                }

                reserved.push({ productId: product._id, qty, size: "", hasSizeStock: false });
            }
        }

        return reserved;
    } catch (error) {
        // Rollback already reserved stock
        await restoreReservedItems(reserved);
        throw error;
    }
}

async function restoreReservedItems(reserved) {
    for (const entry of reserved) {
        const incObj = { stock: entry.qty };
        if (entry.hasSizeStock && entry.size) {
            incObj[`stockBySize.${entry.size}`] = entry.qty;
        }
        await Product.updateOne({ _id: entry.productId }, { $inc: incObj }).catch(() => {});
    }
}

/**
 * Restores stock for items in a cancelled order.
 */
async function restoreStockForOrder(orderItems) {
    for (const item of orderItems || []) {
        if (!item.productId) continue;

        await ensureStockInitialized(item.productId);
        const product = await Product.findById(item.productId);
        if (!product) continue;

        const qty = Math.max(1, Number(item.quantity) || 1);
        const size = (item.size || "").trim();
        const incObj = { stock: qty };

        if (size && product.stockBySize && product.stockBySize.has(size)) {
            incObj[`stockBySize.${size}`] = qty;
        }

        await Product.updateOne({ _id: product._id }, { $inc: incObj });
    }
}

module.exports = {
    ensureStockInitialized,
    reserveStockForItems,
    restoreReservedItems,
    restoreStockForOrder
};
