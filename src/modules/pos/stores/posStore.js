import { defineStore } from "pinia";
import { ref, computed, watch } from "vue";
import { apiGet, apiPost, apiPut } from "@/utilities/fetchApi";
import { useBaseStore } from "@/stores/base/baseStore";
import { useAuthStore } from "@/stores/base/authStore";
import { useProductStore } from "@/modules/catalog/stores/productStore";
import { useInventoryStore } from "@/modules/inventory/stores/inventoryStore";
import { usePurchaseStore } from "@/modules/purchases/stores/purchaseStore";
import { useShiftStore } from "@/modules/pos/stores/shiftStore";
import { useOrderStore } from "@/modules/pos/stores/orderStore";
import { useToastStore } from "@/stores/base/toastStore";
import { useOfflineSyncStore } from "@/modules/pos/stores/offlineSyncStore";
import { getIsOnline } from "@/composables/useNetworkStatus";
import { addPendingSale, addPendingInventoryChange, deductCachedInventoryStock } from "@/utilities/offlineDb";
import { generateUUID, isTokenValid } from "@/utilities/functions";
import { resetBusinessContext } from "@/composables/useBusinessContext";
import {
    initialProducts,
    initialInventory,
    initialPurchases,
    initialOrders,
    initialSettings
} from "@/modules/pos/stores/seedData";

export const usePosStore = defineStore("pos", () => {
    // Helper to load or initialize key from localStorage
    const getLocal = (key, fallback) => {
        const value = localStorage.getItem(key);
        if (value) {
            try {
                const parsed = JSON.parse(value);
                if (parsed !== null && parsed !== undefined) {
                    if (typeof fallback === "object" && !Array.isArray(fallback) && fallback !== null && typeof parsed === "object" && !Array.isArray(parsed)) {
                        return { ...fallback, ...parsed };
                    }
                    return parsed;
                }
            } catch (e) {
                console.error(`Error parsing localStorage key ${key}`, e);
            }
        }
        localStorage.setItem(key, JSON.stringify(fallback));
        return fallback;
    };

    // ═══════════════════════════════════════════
    //  AUTH & TENANT MODULES STATE
    // ═══════════════════════════════════════════
    const user = ref(JSON.parse(localStorage.getItem("posUser") || "null"));
    const role = ref(localStorage.getItem("posRole") || ""); // "Manager" | "Cashier"
    const pages = ref(JSON.parse(localStorage.getItem("posPages") || "[]")); // Array of authorized paths
    const tenantModules = ref(JSON.parse(localStorage.getItem("posModules") || "null")); // Array of enabled module keys
    const tenantFeatures = ref(JSON.parse(localStorage.getItem("posFeatures") || "null"));
    const hasValidAccessToken = () => {
        const token = localStorage.getItem("accessToken");
        return isTokenValid(token);
    };
    const isAuthenticated = computed(() => !!user.value && hasValidAccessToken());

    const hasFeature = (featureName) => {
        if (!featureName) return true;
        const tf = tenantFeatures.value;
        if (!tf) return false;
        
        // Normalize feature name (e.g., 'prescriptions', 'hasPrescriptions', 'HasPrescriptions', 'controlled-substances')
        const clean = featureName.replace(/[-_]/g, '').toLowerCase();
        
        // Check direct key or prefixed with 'has'
        for (const [key, val] of Object.entries(tf)) {
            const normalizedKey = key.toLowerCase();
            if (normalizedKey === clean || normalizedKey === `has${clean}` || `has${normalizedKey}` === clean) {
                return !!val;
            }
        }
        
        // Also check enabledModules array if present
        if (tenantModules.value && Array.isArray(tenantModules.value)) {
            const hasInModules = tenantModules.value.some(m => m.replace(/[-_]/g, '').toLowerCase() === clean);
            if (hasInModules) return true;
        }
        
        return false;
    };

    const hasModule = (modName) => {
        if (!modName) return true;
        // Core management and system modules are always allowed
        if (["dashboard", "settings", "users", "notifications", "hr", "payroll", "delivery"].includes(modName)) return true;
        if (hasFeature(modName)) return true;
        if (modName === "hr" && (hasFeature("payroll") || hasFeature("hr"))) return true;
        if (!tenantModules.value || tenantModules.value.length === 0) return true; // If not loaded yet, allow default
        if (modName === "hr" && tenantModules.value.includes("payroll")) return true;
        return tenantModules.value.includes(modName);
    };

    // ═══════════════════════════════════════════
    //  SHIFT STATE
    // ═══════════════════════════════════════════
    const shiftStore = useShiftStore();
    const currentShift = computed(() => shiftStore.currentShift);
    const isShiftOpen = computed(() => !!shiftStore.currentShift);

    // ═══════════════════════════════════════════
    //  POS CART STATE
    // ═══════════════════════════════════════════
    const cart = ref(getLocal("posCart", []));
    const openedPacks = ref([]);
    watch(cart, (newVal) => {
        localStorage.setItem("posCart", JSON.stringify(newVal));
    }, { deep: true });
    const settings = ref(getLocal("posSettings", initialSettings));
    const getInitialTaxRate = () => {
        const raw = settings.value?.taxRate;
        if (raw !== undefined && raw !== null && !isNaN(Number(raw))) {
            return Number(raw) / 100;
        }
        return 0.14;
    };
    const taxRate = ref(getInitialTaxRate());

    const useQZTray = ref(getLocal("useQZTray", false));
    const qzPrinterName = ref(getLocal("qzPrinterName", "Thermal Printer"));
    const autoOpenDrawer = ref(getLocal("autoOpenDrawer", true));

    watch(useQZTray, (newVal) => {
        localStorage.setItem("useQZTray", JSON.stringify(newVal));
    });
    watch(qzPrinterName, (newVal) => {
        localStorage.setItem("qzPrinterName", JSON.stringify(newVal));
    });
    watch(autoOpenDrawer, (newVal) => {
        localStorage.setItem("autoOpenDrawer", JSON.stringify(newVal));
    });

    const cartSubtotal = computed(() =>
        cart.value.reduce((sum, item) => sum + item.price * item.qty, 0)
    );
    const cartItemDiscountTotal = computed(() =>
        cart.value.reduce((sum, item) => sum + (item.itemDiscount || 0) * item.qty, 0)
    );
    const cartAfterDiscount = computed(() => cartSubtotal.value - cartItemDiscountTotal.value);
    const cartTax = computed(() => cartAfterDiscount.value * taxRate.value);
    const cartTotal = computed(() => cartAfterDiscount.value + cartTax.value);
    const cartItemCount = computed(() =>
        cart.value.reduce((sum, item) => sum + item.qty, 0)
    );

    // ═══════════════════════════════════════════
    //  DATA STATE (Offline database via LocalStorage)
    // ═══════════════════════════════════════════
    const productStore = useProductStore();
    const inventoryStore = useInventoryStore();
    const purchaseStore = usePurchaseStore();
    const orderStore = useOrderStore();
    const products = computed(() => productStore.products);
    const inventory = computed(() => inventoryStore.inventory);
    const purchases = computed(() => purchaseStore.purchases);
    const orders = computed(() => orderStore.orders);
    const posLoading = ref(false);
    const loading = computed({
        get: () => posLoading.value || productStore.loading || inventoryStore.loading || purchaseStore.loading || shiftStore.loading || orderStore.loading,
        set: (val) => { posLoading.value = val; }
    });

    // ═══════════════════════════════════════════
    //  BRANCH CONTEXT STATE
    // ═══════════════════════════════════════════
    const activeBranchId = ref(parseInt(localStorage.getItem("activeBranchId") || "0") || null);
    const activeBranchName = ref(localStorage.getItem("activeBranchName") || "");
    const accessibleBranches = ref([]);

    async function fetchAccessibleBranches() {
        try {
            const res = await apiGet("/permissions/accessible-branches");
            accessibleBranches.value = res.data || [];
            if (accessibleBranches.value.length > 0) {
                const current = accessibleBranches.value.find(b => b.id === activeBranchId.value);
                if (!current) {
                    const defaultBranch = accessibleBranches.value.find(b => b.isDefault) || accessibleBranches.value[0];
                    setActiveBranch(defaultBranch.id, defaultBranch.name);
                }
            }
        } catch (e) {
            console.warn("Failed to fetch accessible branches:", e);
        }
    }

    function setActiveBranch(branchId, branchName) {
        activeBranchId.value = branchId;
        activeBranchName.value = branchName || `فرع #${branchId}`;
        localStorage.setItem("activeBranchId", branchId.toString());
        localStorage.setItem("activeBranchName", activeBranchName.value);
        if (productStore?.fetchProducts) {
            productStore.fetchProducts({ branchId });
        }
    }

    // Auto-fetch current shift, settings and accessible branches only when a real valid session token exists
    if (isAuthenticated.value) {
        shiftStore.fetchCurrentShift();
        fetchAccessibleBranches();
        fetchSettings();
        fetchTenantFeatures();
    } else if (localStorage.getItem("accessToken")) {
        // Purge expired or invalid session data immediately to prevent 401 error cascades
        logout();
    }

    // ═══════════════════════════════════════════
    //  AUTH ACTIONS
    // ═══════════════════════════════════════════
    async function login(username, password) {
        loading.value = true;
        try {
            // Call the real API endpoint
            const response = await apiPost("/Auth/login", { username, password });
            const data = response.data; // Response contains token, username, role, pages, storeName, tenantName

            const userData = {
                id: data.username,
                name: data.username,
                username: data.username,
                role: data.role // "Manager" or "Cashier"
            };

            user.value = userData;
            role.value = userData.role;
            pages.value = data.pages || [];
            tenantModules.value = data.enabledModules || [];
            tenantFeatures.value = data.features || null;

            localStorage.setItem("posUser", JSON.stringify(userData));
            localStorage.setItem("posRole", userData.role);
            localStorage.setItem("posPages", JSON.stringify(pages.value));
            localStorage.setItem("posModules", JSON.stringify(tenantModules.value));
            localStorage.setItem("posFeatures", JSON.stringify(tenantFeatures.value));
            localStorage.setItem("accessToken", data.token);
            if (data.refreshToken) {
                localStorage.setItem("refreshToken", data.refreshToken);
            }

            resetBusinessContext();

            if (data.storeName || data.tenantName) {
                settings.value = {
                    ...settings.value,
                    storeName: data.storeName || data.tenantName
                };
                localStorage.setItem("posSettings", JSON.stringify(settings.value));
            }

            // Sync with base and auth stores
            try {
                const baseStore = useBaseStore();
                baseStore.setUser(userData);

                const authStore = useAuthStore();
                authStore.login({ 
                    token: data.token, 
                    refreshToken: data.refreshToken,
                    userName: userData.name 
                });
            } catch (e) {
                console.error("Failed to sync auth stores", e);
            }

            // Fetch tenant settings, shift, and branches in background
            try {
                await Promise.allSettled([
                    fetchSettings(),
                    shiftStore.fetchCurrentShift(),
                    fetchAccessibleBranches(),
                    fetchTenantFeatures(true)
                ]);
            } catch (e) {
                console.error("Failed to load initial context on login", e);
            }

            return userData;
        } catch (err) {
            console.error("Login failed:", err);
            const errorMsg = err.response?.data?.message || err.message || "بيانات الدخول غير صحيحة";
            throw new Error(errorMsg);
        } finally {
            loading.value = false;
        }
    }

    function logout() {
        resetBusinessContext();
        user.value = null;
        role.value = "";
        pages.value = [];
        tenantModules.value = null;
        tenantFeatures.value = null;
        cart.value = [];
        settings.value = { ...initialSettings };
        localStorage.removeItem("posUser");
        localStorage.removeItem("posRole");
        localStorage.removeItem("posPages");
        localStorage.removeItem("posModules");
        localStorage.removeItem("posFeatures");
        localStorage.removeItem("posSettings");
        localStorage.removeItem("posCart");
        localStorage.removeItem("activeBranchId");
        localStorage.removeItem("activeBranchName");
        localStorage.removeItem("posCustomerId");
        localStorage.removeItem("accessToken");
        localStorage.removeItem("refreshToken");
        localStorage.removeItem("currentShift");

        try {
            const authStore = useAuthStore();
            authStore.logout();
        } catch (e) {
            window.location.hash = "/login";
        }
    }

    async function fetchTenantFeatures(force = false) {
        if (!force && tenantFeatures.value) {
            return tenantFeatures.value;
        }
        try {
            const res = await apiGet("/TenantFeatures");
            if (res.data) {
                tenantFeatures.value = res.data;
                tenantModules.value = res.data.enabledModules || [];
                localStorage.setItem("posFeatures", JSON.stringify(tenantFeatures.value));
                localStorage.setItem("posModules", JSON.stringify(tenantModules.value));
            }
            return res.data;
        } catch (e) {
            console.error("Failed to fetch tenant features:", e);
        }
    }

    async function updateTenantFeatures(updateDto) {
        try {
            const res = await apiPut("/TenantFeatures", updateDto);
            if (res.data) {
                tenantFeatures.value = res.data;
                tenantModules.value = res.data.enabledModules || [];
                localStorage.setItem("posFeatures", JSON.stringify(tenantFeatures.value));
                localStorage.setItem("posModules", JSON.stringify(tenantModules.value));
            }
            return res.data;
        } catch (e) {
            console.error("Failed to update tenant features:", e);
            throw e;
        }
    }

    async function applyTenantPreset(presetName) {
        try {
            const res = await apiPost(`/TenantFeatures/preset/${presetName}`, {});
            if (res.data) {
                tenantFeatures.value = res.data;
                tenantModules.value = res.data.enabledModules || [];
                localStorage.setItem("posFeatures", JSON.stringify(tenantFeatures.value));
                localStorage.setItem("posModules", JSON.stringify(tenantModules.value));
            }
            return res.data;
        } catch (e) {
            console.error(`Failed to apply preset ${presetName}:`, e);
            throw e;
        }
    }

    // ═══════════════════════════════════════════
    //  BARCODE / CART ACTIONS
    // ═══════════════════════════════════════════
    async function scanBarcode(code) {
        if (!code) return null;
        const cleanCode = code.trim().toLowerCase();
        loading.value = true;
        try {
            // 1. Search locally in loaded products first (fast & offline capable)
            const localDirectMatch = products.value.find(
                (p) => (p.barcode && p.barcode.toLowerCase() === cleanCode) ||
                       (p.sku && p.sku.toLowerCase() === cleanCode)
            );
            if (localDirectMatch) return localDirectMatch;

            for (const p of products.value) {
                const matchedUnit = p.units?.find(
                    (u) => u.barcode && u.barcode.toLowerCase() === cleanCode
                );
                if (matchedUnit) {
                    return {
                        ...p,
                        price: matchedUnit.sellingPrice || matchedUnit.price || (p.price * (matchedUnit.factor || 1)),
                        unit: matchedUnit.name || matchedUnit.unitName || p.unit,
                        selectedUnitId: matchedUnit.id
                    };
                }
            }

            // 2. Try API barcode lookup if not found locally
            try {
                const response = await apiGet(`/Products/barcode/${encodeURIComponent(code.trim())}`);
                const apiProd = response.data;
                if (apiProd) {
                    // Match with local products array by Id if available
                    const localProd = products.value.find(p => p.id === apiProd.id);
                    if (localProd) {
                        const matchedUnit = localProd.units?.find(u =>
                            (u.barcode && u.barcode.toLowerCase() === cleanCode) ||
                            u.id === apiProd.productUnitId
                        );
                        if (matchedUnit) {
                            return {
                                ...localProd,
                                price: matchedUnit.sellingPrice || matchedUnit.price || localProd.price,
                                unit: matchedUnit.name || localProd.unit,
                                selectedUnitId: matchedUnit.id
                            };
                        }
                        return localProd;
                    }

                    // Format from API BarcodeSearchResponseDto
                    const unitPrice = apiProd.sellingPrice ?? apiProd.price ?? 0;
                    return {
                        id: apiProd.id,
                        name: apiProd.name,
                        sku: apiProd.sku || `PROD-${apiProd.id}`,
                        barcode: apiProd.barcode || code,
                        price: unitPrice,
                        unit: apiProd.unit || "قطعة",
                        category: apiProd.category || "عام",
                        isActive: true,
                        units: [
                            {
                                id: apiProd.productUnitId,
                                name: apiProd.unit || "قطعة",
                                barcode: apiProd.barcode || code,
                                factor: 1,
                                price: unitPrice,
                                sellingPrice: unitPrice
                            }
                        ]
                    };
                }
            } catch {
                // Not found on API
            }

            return null;
        } finally {
            loading.value = false;
        }
    }

    function addToCart(product, customUnit = null, initialQty = 1) {
        if (product.isActive === false) {
            useToastStore().addWarningToast(`المنتج "${product.name}" غير نشط ولا يمكن بيعه.`);
            return false;
        }

        const quantityToAdd = parseFloat(initialQty) > 0 ? parseFloat(initialQty) : 1;
        const resolvedUnits = product.units || product.productUnits || [];
        const chosenUnitName = customUnit?.unitName || customUnit?.name || product.unit || "قطعة";
        const chosenPrice = customUnit?.sellingPrice ?? customUnit?.price ?? product.price ?? 0;
        const chosenUnitId = customUnit?.id || customUnit?.productUnitId || product.selectedUnitId;

        const existing = cart.value.find((item) => item.id === product.id && item.unit === chosenUnitName);
        if (existing) {
            existing.qty += quantityToAdd;
        } else {
            cart.value.push({
                id: product.id,
                name: product.name,
                sku: product.sku,
                price: chosenPrice,
                unit: chosenUnitName,
                unitId: chosenUnitId,
                units: resolvedUnits,
                qty: quantityToAdd,
                itemDiscount: product.itemDiscount || 0,
                isActive: product.isActive ?? true
            });
        }
        useToastStore().addInfoToast(`تمت إضافة "${product.name}" (${quantityToAdd} ${chosenUnitName}) إلى السلة`);
        return true;
    }

    function updateCartItemUnit(index, newUnit) {
        if (index < 0 || index >= cart.value.length) return;
        const item = cart.value[index];
        const newUnitName = newUnit.unitName || newUnit.name || "قطعة";
        const newPrice = newUnit.sellingPrice ?? newUnit.price ?? item.price;
        const newUnitId = newUnit.id || newUnit.productUnitId;

        // Check if there is already an entry for this product with the same unit
        const duplicateIndex = cart.value.findIndex((other, idx) => idx !== index && other.id === item.id && other.unit === newUnitName);
        if (duplicateIndex !== -1) {
            cart.value[duplicateIndex].qty += item.qty;
            cart.value.splice(index, 1);
            useToastStore().addInfoToast(`تم دمج الكمية مع "${item.name}" (${newUnitName})`);
        } else {
            item.unit = newUnitName;
            item.price = newPrice;
            item.unitId = newUnitId;
            useToastStore().addInfoToast(`تم تغيير الوحدة إلى "${newUnitName}" (${newPrice} ج.م)`);
        }
    }

    function removeFromCart(indexOrId) {
        if (typeof indexOrId === 'number' && indexOrId < cart.value.length && cart.value[indexOrId]) {
            const item = cart.value[indexOrId];
            cart.value.splice(indexOrId, 1);
            useToastStore().addInfoToast(`تم إزالة "${item.name}" من السلة`);
            return;
        }
        const item = cart.value.find((i) => i.id === indexOrId);
        cart.value = cart.value.filter((i) => i.id !== indexOrId);
        if (item) {
            useToastStore().addInfoToast(`تم إزالة "${item.name}" من السلة`);
        }
    }

    function updateCartQty(indexOrId, qty) {
        let item;
        let index;
        if (typeof indexOrId === 'number' && indexOrId >= 0 && indexOrId < cart.value.length && cart.value[indexOrId]) {
            item = cart.value[indexOrId];
            index = indexOrId;
        } else {
            index = cart.value.findIndex((i) => i.id === indexOrId);
            item = index !== -1 ? cart.value[index] : null;
        }

        if (item) {
            const parsed = parseFloat(qty);
            if (isNaN(parsed) || parsed <= 0) {
                removeFromCart(index !== -1 ? index : item.id);
            } else {
                item.qty = parsed;
            }
        }
    }

    function clearCart(silent = false) {
        if (cart.value.length > 0 && !silent) {
            useToastStore().addInfoToast("تم تفريغ السلة");
        }
        cart.value = [];
    }

    async function checkout(paymentMethod = "cash", customerId = null, paidAmount = null, deliveryOptions = null) {
        loading.value = true;
        try {
            // Map cart items to API format using productUnitId
            const cartItems = cart.value.map(cartItem => {
                // Find the product to resolve the productUnitId
                const product = productStore.products.find(p => p.id === cartItem.id);
                let productUnitId = cartItem.id; // fallback
                if (product && product.units && product.units.length > 0) {
                    // Match by unit name, or default to the base unit (factor=1)
                    const matchedUnit = product.units.find(u => u.name === cartItem.unit)
                        || product.units.find(u => u.factor === 1)
                        || product.units[0];
                    productUnitId = matchedUnit.id;
                }
                return {
                    productUnitId,
                    qty: cartItem.qty,
                    discount: cartItem.itemDiscount || 0,
                    prescriptionId: cartItem.prescriptionId || undefined,
                    overrideReason: cartItem.overrideReason || undefined,
                    patientNationalId: cartItem.patientNationalId || undefined,
                    patientName: cartItem.patientName || undefined,
                    doctorName: cartItem.doctorName || undefined,
                    doctorLicenseNumber: cartItem.doctorLicenseNumber || undefined,
                };
            });

            const isOnline = getIsOnline();

            // ═══ ONLINE: Normal checkout flow ═══
            if (isOnline.value) {
                const order = await orderStore.checkout(cartItems, paymentMethod, 0, customerId, paidAmount, null, activeBranchId.value, deliveryOptions);

                // Refresh inventory to reflect stock changes
                try {
                    await inventoryStore.fetchInventory();
                } catch (e) {
                    console.error("Failed to refresh inventory after checkout", e);
                }

                clearCart(true);
                useToastStore().addSuccessToast("تم إتمام الطلب وطباعة الفاتورة بنجاح");
                return order;
            }

            // ═══ OFFLINE: Save locally to IndexedDB ═══
            const uuid = generateUUID();

            // Build the API payload (same shape as CreateOrderDto)
            const payload = {
                branchId: activeBranchId.value || undefined,
                idempotencyKey: uuid,
                invoiceDiscount: 0,
                paymentMethod,
                customerId: customerId || undefined,
                paidAmount: paidAmount !== null && paidAmount !== undefined ? paidAmount : undefined,
                items: cartItems.map(item => ({
                    productUnitId: item.productUnitId,
                    quantity: item.qty,
                    itemDiscount: item.discount ?? 0,
                    prescriptionId: item.prescriptionId || undefined,
                    overrideReason: item.overrideReason || undefined,
                    patientNationalId: item.patientNationalId || undefined,
                    patientName: item.patientName || undefined,
                    doctorName: item.doctorName || undefined,
                    doctorLicenseNumber: item.doctorLicenseNumber || undefined,
                })),
            };

            // Save the order to IndexedDB
            await addPendingSale({
                uuid,
                branchId: activeBranchId.value,
                payload,
                cartSnapshot: cart.value.map(item => ({ ...item })),
            });

            // Record inventory changes and deduct locally
            const inventoryChanges = [];
            for (const cartItem of cartItems) {
                inventoryChanges.push({
                    productUnitId: cartItem.productUnitId,
                    qty: cartItem.qty,
                });

                // Deduct from local inventory cache so quantities stay accurate offline
                deductLocalInventory(cartItem.productUnitId, cartItem.qty);
            }

            await addPendingInventoryChange({ uuid, changes: inventoryChanges });

            // Update pending count in sync store
            const offlineSyncStore = useOfflineSyncStore();
            await offlineSyncStore.loadPendingCount();

            clearCart(true);
            useToastStore().addInfoToast(
                "تم حفظ الطلب محليًا — سيتم إرساله تلقائيًا عند عودة الاتصال",
                "وضع عدم الاتصال"
            );

            return null; // No server response in offline mode
        } finally {
            loading.value = false;
        }
    }

    /**
     * Deduct stock locally from the inventory cache.
     * This keeps the displayed quantities accurate while offline,
     * preventing overselling beyond locally-known stock.
     */
    function deductLocalInventory(productUnitId, qty) {
        // Find the product that owns this unit
        const product = productStore.products.find(p =>
            p.units?.some(u => u.id === productUnitId)
        );
        if (!product) return;

        const unit = product.units.find(u => u.id === productUnitId);
        const factor = unit?.factor || 1;
        const baseQty = qty * factor;

        // Deduct from inventoryStore's in-memory items
        const invItem = inventoryStore.inventoryItems.find(
            item => item.productId === product.id
        );
        if (invItem) {
            invItem.totalQuantity = Math.max(0, (invItem.totalQuantity || 0) - baseQty);
            invItem.shelfStock = Math.max(0, (invItem.shelfStock || 0) - baseQty);
            if (invItem.quantity !== undefined) {
                invItem.quantity = Math.max(0, invItem.quantity - baseQty);
            }
        }

        // Also persist stock deduction to IndexedDB so refresh keeps accurate counts
        deductCachedInventoryStock(product.id, baseQty, activeBranchId.value);
    }

    // ═══════════════════════════════════════════
    //  PRODUCTS & OPEN PACKS ACTIONS
    // ═══════════════════════════════════════════
    async function fetchOpenedPacks(productId = null) {
        try {
            const url = productId ? `/openedpacks/active?productId=${productId}` : "/openedpacks/active";
            const data = await apiGet(url);
            if (productId) {
                // merge or update
                openedPacks.value = [
                    ...openedPacks.value.filter(p => p.productId !== productId),
                    ...(data || [])
                ];
            } else {
                openedPacks.value = data || [];
            }
            return data;
        } catch (err) {
            console.error("Failed to fetch opened packs:", err);
            return [];
        }
    }

    function getProductOpenPack(productId, unitIdOrName = null) {
        if (!openedPacks.value || openedPacks.value.length === 0) return null;
        return openedPacks.value.find(p => {
            if (p.productId !== productId) return false;
            if (!unitIdOrName) return true;
            if (typeof unitIdOrName === "number") return p.productUnitId === unitIdOrName;
            return p.subUnitName === unitIdOrName;
        });
    }

    async function fetchProducts() {
        const prods = await productStore.fetchProducts();
        await fetchOpenedPacks();
        return prods;
    }

    async function createProduct(product) {
        loading.value = true;
        try {
            const newProduct = await productStore.createProduct(product);
            await inventoryStore.fetchInventory();
            return newProduct;
        } finally {
            loading.value = false;
        }
    }

    async function updateProduct(product) {
        loading.value = true;
        try {
            await productStore.updateProduct(product);
            await inventoryStore.fetchInventory();
        } finally {
            loading.value = false;
        }
    }

    async function deleteProduct(productId) {
        loading.value = true;
        try {
            await productStore.deleteProduct(productId);
            await inventoryStore.fetchInventory();
        } finally {
            loading.value = false;
        }
    }

    // ═══════════════════════════════════════════
    //  INVENTORY ACTIONS
    // ═══════════════════════════════════════════
    async function fetchInventory() {
        return await inventoryStore.fetchInventory();
    }

    async function transferStock(productId, qty, from = "BackWarehouse", to = "StoreShelf") {
        return await inventoryStore.transferStock(productId, qty, from, to);
    }

    // ═══════════════════════════════════════════
    //  SHIFT ACTIONS
    // ═══════════════════════════════════════════
    async function openShift(startingCash) {
        return await shiftStore.openShift(startingCash);
    }

    async function closeShift(actualCash) {
        return await shiftStore.closeShift(actualCash);
    }

    // ═══════════════════════════════════════════
    //  PURCHASES ACTIONS
    // ═══════════════════════════════════════════
    async function addPurchase(supplierData, items) {
        loading.value = true;
        try {
            await purchaseStore.addPurchase(supplierData, items);
            await inventoryStore.fetchInventory();
        } finally {
            loading.value = false;
        }
    }

    // ═══════════════════════════════════════════
    //  ORDERS / RETURNS ACTIONS
    // ═══════════════════════════════════════════
    async function fetchOrders() {
        return await orderStore.fetchOrders();
    }

    async function processReturn(orderId, returnItems) {
        loading.value = true;
        const toastStore = useToastStore();
        try {
            const payload = {
                items: returnItems.map(item => {
                    const q = Number(item.qty || item.quantity || item.returnQty || 0);
                    return {
                        id: item.id || item.orderItemId,
                        name: item.name || item.productName,
                        qty: q,
                        quantity: q,
                        productUnitId: item.productUnitId || undefined,
                        productId: item.productId || undefined,
                        batchId: item.batchId || undefined,
                        batchNumber: item.batchNumber || undefined,
                        action: item.action || "shelf",
                        damageReason: item.damageReason || item.reason || undefined,
                        notes: item.notes || undefined
                    };
                })
            };

            const response = await apiPost(`/orders/${orderId}/return`, payload, false);
            toastStore.addSuccessToast("تم تنفيذ المرتجع بنجاح");

            // Refresh orders and inventory
            await orderStore.fetchOrders();
            await inventoryStore.fetchInventory();

            return response.data;
        } catch (err) {
            console.error("Failed to process return:", err);
            const detail = err.response?.data?.message || err.response?.data?.detail || (typeof err.response?.data === 'string' ? err.response.data : null) || "حدث خطأ أثناء تنفيذ المرتجع";
            toastStore.addErrorToast(typeof detail === "string" ? detail : "حدث خطأ أثناء تنفيذ المرتجع");
            throw err;
        } finally {
            loading.value = false;
        }
    }

    // ═══════════════════════════════════════════
    //  SETTINGS ACTIONS
    // ═══════════════════════════════════════════
    async function fetchSettings() {
        loading.value = true;
        try {
            const response = await apiGet("/Settings");
            if (response.data) {
                const d = response.data;
                const prev = settings.value || initialSettings || {};
                const rawTax = d.taxPercentage !== undefined ? d.taxPercentage : (d.taxRate !== undefined ? d.taxRate : prev.taxRate);
                const parsedTax = (rawTax !== undefined && rawTax !== null && !isNaN(Number(rawTax))) ? Number(rawTax) : 14;
                settings.value = {
                    ...prev,
                    storeName: d.storeName || prev.storeName || "",
                    phone: d.phone ?? prev.phone ?? "",
                    address: d.address ?? prev.address ?? "",
                    taxRate: parsedTax,
                    receiptFooter: d.receiptFooterMessage ?? d.receiptFooter ?? prev.receiptFooter ?? "",
                    receiptHeader: prev.receiptHeader ?? ""
                };
                localStorage.setItem("posSettings", JSON.stringify(settings.value));
                taxRate.value = parsedTax / 100;
            }
        } catch (err) {
            console.error("Failed to fetch settings:", err);
            // Fallback: keep using localStorage values
        } finally {
            loading.value = false;
        }
    }

    async function updateSettings(newSettings) {
        loading.value = true;
        try {
            const rawTax = newSettings.taxRate ?? newSettings.taxPercentage ?? 0;
            const parsedTax = Number(rawTax) || 0;
            const payload = {
                storeName: newSettings.storeName || "",
                phone: newSettings.phone || "",
                address: newSettings.address || "",
                taxPercentage: parsedTax,
                receiptFooterMessage: newSettings.receiptFooter || newSettings.receiptFooterMessage || ""
            };
            await apiPut("/Settings", payload, false);
            settings.value = { ...settings.value, ...newSettings, taxRate: parsedTax };
            localStorage.setItem("posSettings", JSON.stringify(settings.value));
            taxRate.value = parsedTax / 100;
            const toastStore = useToastStore();
            toastStore.addSuccessToast("تم حفظ الإعدادات بنجاح");
        } catch (err) {
            console.error("Failed to update settings:", err);
            const toastStore = useToastStore();
            toastStore.addErrorToast("حدث خطأ أثناء حفظ الإعدادات");
            throw err;
        } finally {
            loading.value = false;
        }
    }

    // ═══════════════════════════════════════════
    //  DEMO HELPERS
    // ═══════════════════════════════════════════
    function resetDemo() {
        localStorage.setItem("posProducts", JSON.stringify(initialProducts));
        localStorage.setItem("posInventory", JSON.stringify(initialInventory));
        localStorage.setItem("posPurchases", JSON.stringify(initialPurchases));
        localStorage.setItem("posOrders", JSON.stringify(initialOrders));
        localStorage.setItem("posSettings", JSON.stringify(initialSettings));

        products.value = [...initialProducts];
        inventory.value = [...initialInventory];
        purchases.value = [...initialPurchases];
        orders.value = [...initialOrders];
        settings.value = { ...initialSettings };
        taxRate.value = initialSettings.taxRate / 100;
        cart.value = [];
    }

    return {
        // Auth
        user, role, isAuthenticated, hasValidAccessToken, login, logout,
        // Shift
        currentShift, isShiftOpen, openShift, closeShift,
        // Cart
        cart, taxRate, cartSubtotal, cartItemDiscountTotal, cartAfterDiscount, cartTax, cartTotal, cartItemCount,
        addToCart, updateCartItemUnit, removeFromCart, updateCartQty, clearCart,
        // Open Pack Tracking
        openedPacks, fetchOpenedPacks, getProductOpenPack,
        // Actions
        scanBarcode, checkout,
        fetchProducts, createProduct, updateProduct, deleteProduct,
        fetchInventory, transferStock,
        addPurchase,
        fetchOrders, processReturn,
        fetchSettings, updateSettings,
        // QZ Tray settings
        useQZTray, qzPrinterName, autoOpenDrawer,
        // Tenant Features & Modules
        tenantModules, tenantFeatures, hasModule, hasFeature,
        fetchTenantFeatures, updateTenantFeatures, applyTenantPreset,
        // Branch Context
        activeBranchId, activeBranchName, accessibleBranches, setActiveBranch, fetchAccessibleBranches,
        // Data
        products, inventory, orders, purchases, settings, loading, pages,
        // Demo
        resetDemo
    };
});
