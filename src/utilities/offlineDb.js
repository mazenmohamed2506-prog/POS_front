/**
 * offlineDb.js — Dexie.js IndexedDB layer for offline POS operations.
 *
 * Tables:
 *  - pendingSales:             queued checkout orders awaiting sync
 *  - pendingInventoryChanges:  local stock deductions tied to each offline order
 *  - cachedProducts:           cached catalog of products for offline lookup
 *  - cachedInventory:          cached stocks (shelf / warehouse) per product & batch
 *  - cachedCategories:         cached category list
 *  - offlineShift:             active or pending offline shifts
 */
import Dexie from "dexie";

const db = new Dexie("PosOfflineDB");

db.version(1).stores({
    pendingSales: "uuid, createdAt, status",
    pendingInventoryChanges: "uuid, createdAt",
});

db.version(2).stores({
    pendingSales: "uuid, createdAt, status",
    pendingInventoryChanges: "uuid, createdAt",
    cachedProducts: "id, categoryId, name",
    cachedInventory: "id, productId",
    cachedCategories: "id, name",
    offlineShift: "id, status, isPendingSync",
});

db.version(3).stores({
    pendingSales: "uuid, branchId, createdAt, status",
    pendingInventoryChanges: "uuid, createdAt",
    cachedProducts: "id, branchId, categoryId, name",
    cachedInventory: "id, branchId, productId",
    cachedCategories: "id, name",
    offlineShift: "id, branchId, status, isPendingSync",
});

// ─── Serialization Helper for IndexedDB ───────────────────────
function toPlain(obj) {
    if (!obj) return obj;
    try {
        return JSON.parse(JSON.stringify(obj));
    } catch {
        return obj;
    }
}

// ─── Pending Sales ─────────────────────────────────────────────

/**
 * Queue an offline order.
 * @param {Object} params
 * @param {string} params.uuid          - UUID (generated via generateUUID())
 * @param {Object} params.payload       - The CreateOrderDto-shaped payload
 * @param {Array}  params.cartSnapshot  - Cart items snapshot for UI display
 * @param {number} [params.branchId]    - Active Branch ID when sale was recorded
 */
export async function addPendingSale({ uuid, payload, cartSnapshot, branchId = null }) {
    const effectiveBranchId = branchId || payload?.branchId || null;
    await db.pendingSales.put({
        uuid,
        branchId: effectiveBranchId,
        payload: toPlain(payload),
        cartSnapshot: toPlain(cartSnapshot),
        createdAt: Date.now(),
        status: "pending",      // pending | syncing | failed
        errorMessage: null,
        retryCount: 0,
    });
}

/** Get all pending sales ordered by creation time (oldest first). */
export async function getPendingSales(branchId = null) {
    if (branchId) {
        return db.pendingSales.where("branchId").equals(branchId).sortBy("createdAt");
    }
    return db.pendingSales.orderBy("createdAt").toArray();
}

/** Get the count of pending (un-synced) sales. */
export async function getPendingSalesCount(branchId = null) {
    if (branchId) {
        return db.pendingSales.where("branchId").equals(branchId).count();
    }
    return db.pendingSales.count();
}

/** Remove a successfully-synced sale. */
export async function removePendingSale(uuid) {
    await db.pendingSales.delete(uuid);
}

/** Mark a sale as currently syncing. */
export async function markSaleSyncing(uuid) {
    await db.pendingSales.update(uuid, { status: "syncing" });
}

/** Mark a sale as failed with an error message and bump retry count. */
export async function markSaleFailed(uuid, errorMessage) {
    const sale = await db.pendingSales.get(uuid);
    if (!sale) return;
    await db.pendingSales.update(uuid, {
        status: "failed",
        errorMessage,
        retryCount: (sale.retryCount || 0) + 1,
    });
}

/** Reset all "syncing" sales back to "pending" (e.g. app crash recovery). */
export async function resetStuckSyncingSales() {
    const stuck = await db.pendingSales.where("status").equals("syncing").toArray();
    for (const sale of stuck) {
        await db.pendingSales.update(sale.uuid, { status: "pending" });
    }
}

// ─── Pending Inventory Changes ─────────────────────────────────

/**
 * Record local inventory changes tied to an offline order.
 * @param {Object} params
 * @param {string} params.uuid    - Same UUID as the parent sale
 * @param {Array}  params.changes - [{productUnitId, productId, qty}]
 */
export async function addPendingInventoryChange({ uuid, changes }) {
    await db.pendingInventoryChanges.put({
        uuid,
        changes: toPlain(changes),
        createdAt: Date.now(),
    });
}

/** Remove inventory change record after successful sync. */
export async function removePendingInventoryChange(uuid) {
    await db.pendingInventoryChanges.delete(uuid);
}

/** Get all pending inventory changes. */
export async function getPendingInventoryChanges() {
    return db.pendingInventoryChanges.orderBy("createdAt").toArray();
}

// ─── Cached Products & Categories ──────────────────────────────

/** Cache all products for a specific branch into IndexedDB. */
export async function cacheProducts(productsList, branchId = null) {
    if (!Array.isArray(productsList) || productsList.length === 0) return;
    try {
        const plainList = toPlain(productsList);
        const enriched = plainList.map(p => ({
            ...p,
            branchId: branchId || p.branchId || null
        }));
        if (branchId) {
            await db.cachedProducts.where("branchId").equals(branchId).delete();
        } else {
            await db.cachedProducts.clear();
        }
        await db.cachedProducts.bulkPut(enriched);
    } catch (e) {
        console.warn("[offlineDb] Failed to cache products:", e);
    }
}

/** Retrieve cached products for a specific branch. */
export async function getCachedProducts(branchId = null) {
    try {
        if (branchId) {
            const branchSpecific = await db.cachedProducts.where("branchId").equals(branchId).toArray();
            if (branchSpecific.length > 0) return branchSpecific;
        }
        return await db.cachedProducts.toArray();
    } catch (e) {
        console.warn("[offlineDb] Failed to get cached products:", e);
        return [];
    }
}

/** Cache all categories. */
export async function cacheCategories(categoriesList) {
    if (!Array.isArray(categoriesList) || categoriesList.length === 0) return;
    try {
        const plainList = toPlain(categoriesList);
        await db.cachedCategories.clear();
        await db.cachedCategories.bulkPut(plainList);
    } catch (e) {
        console.warn("[offlineDb] Failed to cache categories:", e);
    }
}

/** Retrieve all cached categories. */
export async function getCachedCategories() {
    try {
        return await db.cachedCategories.toArray();
    } catch (e) {
        console.warn("[offlineDb] Failed to get cached categories:", e);
        return [];
    }
}

// ─── Cached Inventory & Live Stock Deduction ───────────────────

/** Cache inventory items for a specific branch into IndexedDB. */
export async function cacheInventory(inventoryList, branchId = null) {
    if (!Array.isArray(inventoryList) || inventoryList.length === 0) return;
    try {
        const plainList = toPlain(inventoryList);
        const enriched = plainList.map(inv => ({
            ...inv,
            branchId: branchId || inv.branchId || null
        }));
        if (branchId) {
            await db.cachedInventory.where("branchId").equals(branchId).delete();
        } else {
            await db.cachedInventory.clear();
        }
        await db.cachedInventory.bulkPut(enriched);
    } catch (e) {
        console.warn("[offlineDb] Failed to cache inventory:", e);
    }
}

/** Retrieve cached inventory items for a specific branch. */
export async function getCachedInventory(branchId = null) {
    try {
        if (branchId) {
            const branchSpecific = await db.cachedInventory.where("branchId").equals(branchId).toArray();
            if (branchSpecific.length > 0) return branchSpecific;
        }
        return await db.cachedInventory.toArray();
    } catch (e) {
        console.warn("[offlineDb] Failed to get cached inventory:", e);
        return [];
    }
}

/**
 * Deduct stock locally from cached inventory in IndexedDB with strict anti-negative guard.
 * Matches by productId and optional branchId.
 */
export async function deductCachedInventoryStock(productId, baseQty, branchId = null) {
    try {
        let items = [];
        if (branchId) {
            items = await db.cachedInventory.where({ branchId, productId }).toArray();
        }
        if (!items || items.length === 0) {
            items = await db.cachedInventory.where("productId").equals(productId).toArray();
        }

        if (items && items.length > 0) {
            let remainingQtyToDeduct = baseQty;
            for (const item of items) {
                if (remainingQtyToDeduct <= 0) break;
                const currentShelf = item.shelfStock || item.quantity || 0;
                const deduct = Math.min(Math.max(0, currentShelf), remainingQtyToDeduct);
                item.shelfStock = Math.max(0, currentShelf - deduct);
                item.totalQuantity = Math.max(0, (item.totalQuantity || 0) - deduct);
                if (item.quantity !== undefined) {
                    item.quantity = Math.max(0, item.quantity - deduct);
                }
                remainingQtyToDeduct -= deduct;
                await db.cachedInventory.put(item);
            }
        }
    } catch (e) {
        console.warn("[offlineDb] Failed to deduct cached inventory stock:", e);
    }
}

// ─── Offline Shifts ────────────────────────────────────────────

/** Cache current active shift (online or offline). */
export async function cacheCurrentShift(shift) {
    try {
        if (!shift) {
            await db.offlineShift.delete("current");
            return;
        }
        const plainShift = JSON.parse(JSON.stringify(shift));
        await db.offlineShift.put({
            id: "current",
            shiftData: plainShift,
            updatedAt: Date.now(),
        });
    } catch (e) {
        console.warn("[offlineDb] Failed to cache current shift:", e);
    }
}

/** Retrieve cached active shift. */
export async function getCachedCurrentShift() {
    try {
        const record = await db.offlineShift.get("current");
        return record?.shiftData || null;
    } catch (e) {
        console.warn("[offlineDb] Failed to get cached current shift:", e);
        return null;
    }
}

/** Clear cached active shift. */
export async function clearCachedShift() {
    try {
        await db.offlineShift.delete("current");
    } catch (e) {
        console.warn("[offlineDb] Failed to clear cached shift:", e);
    }
}

/** Save a newly opened offline shift that needs sync later. */
export async function saveOfflineShiftOpen(shiftData) {
    try {
        await db.offlineShift.put({
            id: "pending_shift_sync",
            isPendingSync: true,
            action: "open",
            shiftData,
            createdAt: Date.now(),
        });
        // Also cache as active shift
        await cacheCurrentShift(shiftData);
    } catch (e) {
        console.warn("[offlineDb] Failed to save offline shift open:", e);
    }
}

/** Save offline shift close action. */
export async function saveOfflineShiftClose(actualCash) {
    try {
        const current = await getCachedCurrentShift();
        if (current) {
            current.status = "closed";
            current.closedAt = new Date().toISOString();
            current.actualCash = actualCash;
            await cacheCurrentShift(current);
        }
        await db.offlineShift.put({
            id: "pending_shift_close_sync",
            isPendingSync: true,
            action: "close",
            actualCash,
            createdAt: Date.now(),
        });
    } catch (e) {
        console.warn("[offlineDb] Failed to save offline shift close:", e);
    }
}

/** Get any pending offline shift action. */
export async function getPendingOfflineShift() {
    try {
        return await db.offlineShift.get("pending_shift_sync");
    } catch (e) {
        console.warn("[offlineDb] Failed to get pending offline shift:", e);
        return null;
    }
}

/** Clear pending offline shift sync record. */
export async function clearPendingOfflineShift() {
    try {
        await db.offlineShift.delete("pending_shift_sync");
        await db.offlineShift.delete("pending_shift_close_sync");
    } catch (e) {
        console.warn("[offlineDb] Failed to clear pending offline shift:", e);
    }
}

export default db;
