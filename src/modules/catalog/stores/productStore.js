import { defineStore } from "pinia";
import { ref } from "vue";
import { apiGet, apiPost, apiPut, apiDelete } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";
import { 
    cacheProducts, 
    getCachedProducts, 
    cacheCategories, 
    getCachedCategories 
} from "@/utilities/offlineDb";

export const useProductStore = defineStore("product", () => {
    const products = ref([]);
    const categories = ref([]);
    const loading = ref(false);
    const error = ref(null);
    const toastStore = useToastStore();

    // Map API product DTO to frontend model
    function mapApiProductToFrontend(apiProd) {
        const units = apiProd.productUnits || [];
        const baseUnit = units.find(u => u.conversionFactor === 1) || units[0] || {};

        return {
            id: apiProd.id,
            name: apiProd.name,
            sku: apiProd.sku || `PROD-${apiProd.id}`,
            barcode: baseUnit.barcode || '',
            category: apiProd.categoryName || 'عام',
            categoryId: apiProd.categoryId,
            price: baseUnit.price || 0,
            sellingPrice: baseUnit.sellingPrice || baseUnit.price || 0,
            itemDiscount: baseUnit.itemDiscount ?? 0,
            trackExpiration: apiProd.trackExpiration ?? false,
            trackSerialNumber: apiProd.trackSerialNumber ?? false,
            isActive: apiProd.isActive ?? true,
            imageUrl: apiProd.imageUrl || null,
            units: units.map(u => ({
                id: u.id,
                name: u.unitName,
                barcode: u.barcode || null,
                factor: u.conversionFactor,
                price: u.price,
                sellingPrice: u.sellingPrice || u.price || 0,
                itemDiscount: u.itemDiscount ?? 0,
                isBaseUnit: u.isBaseUnit ?? (u.conversionFactor === 1),
                unitId: u.unitId,
                createdAt: u.createdAt,
                updatedAt: u.updatedAt
            }))
        };
    }

    async function fetchCategories() {
        try {
            const response = await apiGet("/Categories");
            categories.value = response.data || [];
            if (categories.value.length > 0) {
                cacheCategories(categories.value).catch(() => {});
            }
        } catch (err) {
            console.warn("[productStore] Failed to fetch categories from API, attempting offline cache:", err);
            const cached = await getCachedCategories();
            if (cached && cached.length > 0) {
                categories.value = cached;
            }
        }
    }

    async function fetchProducts(filters = {}) {
        if (products.value.length === 0) {
            loading.value = true;
        }
        error.value = null;
        const activeBranchId = filters.branchId || parseInt(localStorage.getItem("activeBranchId") || "0") || null;
        try {
            // Check if we are offline
            if (typeof navigator !== "undefined" && !navigator.onLine) {
                const cachedProds = await getCachedProducts(activeBranchId);
                const cachedCats = await getCachedCategories();
                if (cachedProds && cachedProds.length > 0) {
                    products.value = cachedProds;
                    categories.value = cachedCats || [];
                    return;
                }
            }

            const params = {};
            if (activeBranchId) params.branchId = activeBranchId;

            // Fetch categories and products in parallel for maximum speed
            const [catRes, prodRes] = await Promise.all([
                apiGet("/Categories").catch(() => null),
                apiGet("/Products", { params }).catch(() => null)
            ]);

            if (catRes?.data) {
                categories.value = catRes.data || [];
                cacheCategories(categories.value).catch(() => {});
            }

            if (prodRes?.data) {
                const rawProducts = prodRes.data || [];
                products.value = rawProducts.map(mapApiProductToFrontend);
                if (products.value.length > 0) {
                    cacheProducts(products.value, activeBranchId).catch(() => {});
                }
            }
        } catch (err) {
            console.warn("[productStore] Failed to fetch products from API, attempting offline cache:", err);
            const cachedProds = await getCachedProducts(activeBranchId);
            if (cachedProds && cachedProds.length > 0) {
                products.value = cachedProds;
                const cachedCats = await getCachedCategories();
                if (cachedCats && cachedCats.length > 0) {
                    categories.value = cachedCats;
                }
            } else {
                error.value = err.message || "Failed to load products";
                toastStore.addErrorToast("حدث خطأ أثناء تحميل المنتجات");
            }
        } finally {
            loading.value = false;
        }
    }

    // Helper to resolve category name to ID
    async function getOrCreateCategoryId(categoryName) {
        const trimmedName = (categoryName || "عام").trim();
        let cat = categories.value.find(
            c => c.name.toLowerCase() === trimmedName.toLowerCase()
        );
        if (cat) {
            return cat.id;
        }

        try {
            // Create category if it doesn't exist (disableToast = true)
            const response = await apiPost("/Categories", { name: trimmedName }, false);
            const newCat = response.data;
            if (newCat && newCat.id) {
                categories.value.push(newCat);
                return newCat.id;
            }
        } catch (err) {
            console.error("Failed to create category dynamically:", err);
        }

        // Fallback to 1 if we can't resolve/create
        return 1;
    }

    async function createProduct(product) {
        loading.value = true;
        error.value = null;
        try {
            const categoryId = await getOrCreateCategoryId(product.category);

            // Map units
            const productUnits = (product.units && product.units.length > 0)
                ? product.units.map(u => {
                    const sPrice = u.sellingPrice || u.price || (u.factor ? (product.sellingPrice || product.price) * u.factor : (product.sellingPrice || product.price));
                    return {
                        unitName: u.name || "قطعة",
                        barcode: u.barcode || product.barcode || null,
                        price: sPrice,
                        sellingPrice: sPrice,
                        conversionFactor: u.factor || 1,
                        itemDiscount: u.itemDiscount ?? product.itemDiscount ?? 0
                    };
                })
                : [
                    {
                        unitName: "قطعة",
                        barcode: product.barcode || null,
                        price: product.sellingPrice || product.price || 0,
                        sellingPrice: product.sellingPrice || product.price || 0,
                        conversionFactor: 1,
                        itemDiscount: product.itemDiscount ?? 0
                    }
                ];

            const payload = {
                name: product.name,
                sku: product.sku,
                categoryId: categoryId,
                trackExpiration: product.trackExpiration ?? true,
                trackSerialNumber: product.trackSerialNumber ?? false,
                isActive: product.isActive ?? true,
                imageUrl: product.imageUrl || null,
                productUnits: productUnits
            };

            const response = await apiPost("/Products", payload, false);
            toastStore.addSuccessToast(`تم إضافة المنتج "${product.name}" بنجاح إلى القائمة`, "إضافة منتج جديد");
            await fetchProducts();
            return response.data ? mapApiProductToFrontend(response.data) : null;
        } catch (err) {
            console.error("Failed to create product:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || "حدث خطأ أثناء إضافة المنتج";
            toastStore.addErrorToast(`السبب: ${detail}`, "فشل إضافة المنتج");
            throw err;
        } finally {
            loading.value = false;
        }
    }

    async function updateProduct(product) {
        loading.value = true;
        error.value = null;
        try {
            const categoryId = await getOrCreateCategoryId(product.category);

            // Sync units
            let productUnits = [];
            const baseSellingPrice = product.price ?? product.sellingPrice ?? 0;

            if (product.units && product.units.length > 0) {
                productUnits = product.units.map((u, idx) => {
                    const uSellingPrice = idx === 0
                        ? (product.price ?? product.sellingPrice ?? u.sellingPrice ?? u.price ?? 0)
                        : (u.sellingPrice ?? u.price ?? (baseSellingPrice * (u.factor || 1)));

                    return {
                        id: u.id || 0,
                        unitName: u.name || "قطعة",
                        barcode: (idx === 0 ? (product.barcode || u.barcode) : u.barcode) || null,
                        price: uSellingPrice,
                        sellingPrice: uSellingPrice,
                        conversionFactor: u.factor || 1,
                        itemDiscount: idx === 0 ? (product.itemDiscount ?? u.itemDiscount ?? 0) : (u.itemDiscount ?? 0)
                    };
                });
            } else {
                productUnits = [
                    {
                        id: 0,
                        unitName: "قطعة",
                        barcode: product.barcode || null,
                        price: baseSellingPrice,
                        sellingPrice: baseSellingPrice,
                        conversionFactor: 1,
                        itemDiscount: product.itemDiscount ?? 0
                    }
                ];
            }

            const payload = {
                name: product.name,
                sku: product.sku,
                categoryId: categoryId,
                trackExpiration: product.trackExpiration ?? true,
                trackSerialNumber: product.trackSerialNumber ?? false,
                isActive: product.isActive ?? true,
                imageUrl: product.imageUrl || null,
                productUnits: productUnits
            };

            const response = await apiPut(`/Products/${product.id}`, payload, false);
            toastStore.addSuccessToast(`تم حفظ التعديلات على المنتج "${product.name}" بنجاح`, "تحديث بيانات منتج");
            await fetchProducts();
            return response.data ? mapApiProductToFrontend(response.data) : null;
        } catch (err) {
            console.error("Failed to update product:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || "حدث خطأ أثناء تعديل المنتج";
            toastStore.addErrorToast(`السبب: ${detail}`, "فشل تعديل المنتج");
            throw err;
        } finally {
            loading.value = false;
        }
    }

    async function deleteProduct(productId) {
        loading.value = true;
        error.value = null;
        try {
            const targetProd = products.value.find(p => p.id === productId);
            const pName = targetProd ? targetProd.name : `رقم ${productId}`;
            await apiDelete(`/Products/${productId}`, {}, false);
            toastStore.addSuccessToast(`تم حذف المنتج "${pName}" بنجاح من النظام`, "حذف منتج");
            await fetchProducts();
        } catch (err) {
            console.error("Failed to delete product:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || "حدث خطأ أثناء حذف المنتج";
            toastStore.addErrorToast(`السبب: ${detail}`, "فشل حذف المنتج");
            throw err;
        } finally {
            loading.value = false;
        }
    }

    async function getProductById(id) {
        loading.value = true;
        error.value = null;
        try {
            const response = await apiGet(`/Products/${id}`);
            return response.data ? mapApiProductToFrontend(response.data) : null;
        } catch (err) {
            console.error("Failed to fetch product:", err);
            throw err;
        } finally {
            loading.value = false;
        }
    }

    async function getCategoryById(id) {
        try {
            const response = await apiGet(`/Categories/${id}`);
            return response.data || null;
        } catch (err) {
            console.error("Failed to fetch category:", err);
            throw err;
        }
    }

    async function createCategory(data) {
        try {
            const response = await apiPost("/Categories", data, false);
            toastStore.addSuccessToast("تم إضافة الفئة بنجاح");
            await fetchCategories();
            return response.data;
        } catch (err) {
            console.error("Failed to create category:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || "حدث خطأ أثناء إضافة الفئة";
            toastStore.addErrorToast(detail);
            throw err;
        }
    }

    async function updateCategory(id, data) {
        try {
            await apiPut(`/Categories/${id}`, data, false);
            toastStore.addSuccessToast("تم تعديل الفئة بنجاح");
            await fetchCategories();
        } catch (err) {
            console.error("Failed to update category:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || "حدث خطأ أثناء تعديل الفئة";
            toastStore.addErrorToast(detail);
            throw err;
        }
    }

    async function deleteCategory(id) {
        try {
            await apiDelete(`/Categories/${id}`, {}, false);
            toastStore.addSuccessToast("تم حذف الفئة بنجاح");
            await fetchCategories();
        } catch (err) {
            console.error("Failed to delete category:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || "حدث خطأ أثناء حذف الفئة";
            toastStore.addErrorToast(detail);
            throw err;
        }
    }

    async function fetchUnitConversions(productId) {
        loading.value = true;
        try {
            const response = await apiGet(`/Inventory/explain-conversion/${productId}`);
            return response.data;
        } catch (err) {
            console.error("Failed to fetch unit conversions:", err);
            const detail = err.response?.data?.detail || err.response?.data?.message || "حدث خطأ أثناء تحميل تحويلات الوحدات";
            toastStore.addErrorToast(detail);
            throw err;
        } finally {
            loading.value = false;
        }
    }

    async function importProducts(items) {
        loading.value = true;
        try {
            const response = await apiPost("/Products/import", { products: items }, false);
            const data = response.data;
            toastStore.addSuccessToast(`تم استيراد ${data.totalCreated || items.length} منتج بنجاح`, "استيراد المنتجات");
            await fetchProducts();
            return data;
        } catch (err) {
            console.error("Failed to import products:", err);
            const detail = err.response?.data?.message || err.response?.data?.detail || "حدث خطأ أثناء استيراد المنتجات";
            toastStore.addErrorToast(detail, "فشل الاستيراد");
            throw err;
        } finally {
            loading.value = false;
        }
    }

    async function uploadProductImage(file) {
        loading.value = true;
        try {
            const formData = new FormData();
            formData.append("file", file);

            const response = await apiPost("/Products/upload-image", formData, false);
            return response.data?.imageUrl || null;
        } catch (err) {
            console.error("Failed to upload product image:", err);
            const detail = err.response?.data?.message || err.response?.data?.detail || "حدث خطأ أثناء رفع الصورة";
            toastStore.addErrorToast(detail, "فشل رفع الصورة");
            throw err;
        } finally {
            loading.value = false;
        }
    }

    return {
        products,
        categories,
        loading,
        error,
        fetchCategories,
        fetchProducts,
        createProduct,
        updateProduct,
        deleteProduct,
        importProducts,
        uploadProductImage,
        getProductById,
        getCategoryById,
        createCategory,
        updateCategory,
        deleteCategory,
        fetchUnitConversions
    };
});

