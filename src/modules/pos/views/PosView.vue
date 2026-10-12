<script setup>
import { ref, onMounted, onUnmounted, nextTick, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useWindowSize } from "@vueuse/core";
import { usePosStore } from "@/modules/pos/stores/posStore";
import { useToastStore } from "@/stores/base/toastStore";
import { usePaymentMethodStore } from "@/modules/pos/stores/paymentMethodStore";
import { useBusinessContext } from "@/composables/useBusinessContext";
import { usePharmacyStore } from "@/modules/pharmacy/stores/pharmacyStore";
import { useShortageStore } from "@/modules/inventory/stores/shortageStore";
import { useParkedOrderStore } from "@/modules/sales/stores/parkedOrderStore";
import { useDeliveryStore } from "@/modules/pos/stores/deliveryStore";
import { 
    Barcode, Trash2, Plus, Minus, CreditCard, Banknote, ShoppingCart, 
    XCircle, Search, RotateCcw, Receipt, Package, AlertTriangle, HelpCircle, 
    User, Wallet, Printer, CheckCircle, UserPlus, ArrowRightLeft, ArrowRight, 
    LayoutGrid, Layers, ChevronLeft, ChevronRight, Tag, FileText, Pill, 
    Sparkles, ShieldAlert, ShieldCheck, BookOpen, X, Phone, PauseCircle, PlayCircle, Clock,
    Bike, MapPin, Navigation, Send, Pencil
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";
import DrugSubstitutesModal from "@/modules/pharmacy/components/DrugSubstitutesModal.vue";
import PrescriptionSelectModal from "@/modules/pharmacy/components/PrescriptionSelectModal.vue";
import OverrideReasonModal from "@/modules/pharmacy/components/OverrideReasonModal.vue";
import { apiGet, apiPost } from "@/utilities/fetchApi";
import { getProductImageUrl } from "@/utilities/functions";
import QZService from "@/utilities/qzService";

const { posLabels, isPharmacy, isRestaurant, isSupermarket } = useBusinessContext();
const pharmacyStore = usePharmacyStore();
const shortageStore = useShortageStore();

// ── Quick Shortage (Want Book) Modal State ──
const showQuickShortageModal = ref(false);
const isSavingQuickShortage = ref(false);
const quickShortageForm = ref({
    productId: null,
    quantityRequested: 1,
    priority: "Normal",
    customerName: "",
    customerPhone: "",
    notifyCustomerOnArrival: false,
    notes: ""
});

const openQuickShortage = (product = null) => {
    quickShortageForm.value = {
        productId: product?.id || null,
        quantityRequested: 1,
        priority: "Normal",
        customerName: "",
        customerPhone: "",
        notifyCustomerOnArrival: false,
        notes: searchQuery.value && !product ? `مطلوب بالبحث: ${searchQuery.value}` : ""
    };
    showQuickShortageModal.value = true;
};

const handleSaveQuickShortage = async () => {
    if (!quickShortageForm.value.productId) {
        toastStore.addWarningToast("يرجى اختيار الصنف المطلوب تسجيل نقصه");
        return;
    }

    isSavingQuickShortage.value = true;
    try {
        await shortageStore.createShortage(quickShortageForm.value);
        toastStore.addSuccessToast("تم قيد الصنف في كشكول النواقص بنجاح دون مقاطعة البيع");
        showQuickShortageModal.value = false;
    } catch (e) {
        toastStore.addErrorToast("فشل تسجيل النقص");
    } finally {
        isSavingQuickShortage.value = false;
    }
};

// ── Drug Substitutes & Alternatives State ──
const showSubstitutesModal = ref(false);
const selectedDrugForSubstitutes = ref(null);

const openSubstitutesModal = (product) => {
    selectedDrugForSubstitutes.value = product;
    showSubstitutesModal.value = true;
};

// ── Prescription Selection Modal State (Prescription-Bound Hard Gate) ──
const showPrescriptionModal = ref(false);
const selectedItemForPrescription = ref(null);

const openPrescriptionModal = (cartItem) => {
    selectedItemForPrescription.value = cartItem;
    showPrescriptionModal.value = true;
};

const handlePrescriptionSelected = (data) => {
    if (!selectedItemForPrescription.value) return;
    const item = selectedItemForPrescription.value;
    item.prescriptionId = data.prescriptionId || null;
    item.prescriptionNumber = data.prescriptionNumber || null;
    item.prescribedRemainingQty = data.remainingQty;
    item.overrideReason = data.overrideReason || null;
    item.isManualPaperPrescription = !!data.isManualPaperPrescription;
    item.doctorName = data.doctorName;
    item.doctorLicenseNumber = data.doctorLicenseNumber;
    item.patientName = data.patientName;
    item.patientNationalId = data.patientNationalId;
    if (data.customerId && !selectedCustomerId.value) {
        selectedCustomerId.value = data.customerId;
    }
    if (data.isManualPaperPrescription) {
        toastStore.addSuccessToast(locale.value === 'ar' 
            ? `تم اعتماد المراجعة الورقية بالنظر على مسؤولية الصيدلي للصنف "${item.name}"`
            : `Manual visual inspection approved under pharmacist responsibility for "${item.name}"`);
    } else {
        toastStore.addSuccessToast(locale.value === 'ar'
            ? `تم ربط الروشتة #${data.prescriptionNumber} بنجاح للصنف "${item.name}"`
            : `Prescription #${data.prescriptionNumber} linked for "${item.name}"`);
    }
};

// ── Override Reason Modal State (General Ceiling) ──
const showOverrideModal = ref(false);
const selectedItemForOverride = ref(null);

const openOverrideModal = (cartItem) => {
    selectedItemForOverride.value = cartItem;
    showOverrideModal.value = true;
};

const handleOverrideConfirmed = (data) => {
    if (!selectedItemForOverride.value) return;
    const item = selectedItemForOverride.value;
    item.overrideReason = data.overrideReason;
    if (data.doctorName) item.doctorName = data.doctorName;
    if (data.doctorLicenseNumber) item.doctorLicenseNumber = data.doctorLicenseNumber;
    if (data.patientNationalId) item.patientNationalId = data.patientNationalId;
    toastStore.addSuccessToast(`تم اعتماد مبرر التجاوز للصنف "${item.name}"`);
};

const { width: windowWidth } = useWindowSize();
const isMobilePos = computed(() => windowWidth.value < 1024);
const mobileActiveTab = ref("catalog"); // "catalog" | "cart"

const posStore = usePosStore();
const toastStore = useToastStore();
const paymentMethodStore = usePaymentMethodStore();
const parkedOrderStore = useParkedOrderStore();

// ── Parked / Held Invoices State ──
const showParkConfirmModal = ref(false);
const showParkedOrdersModal = ref(false);
const parkReason = ref("");
const isParkingOrder = ref(false);

const openParkModal = () => {
    if (!posStore.cart || posStore.cart.length === 0) {
        toastStore.addWarningToast("السلة فارغة، لا يوجد ما يمكن تعليقه");
        return;
    }
    parkReason.value = "";
    showParkConfirmModal.value = true;
};

const handleConfirmPark = async () => {
    if (!posStore.cart || posStore.cart.length === 0) return;
    isParkingOrder.value = true;
    try {
        const payload = {
            shiftId: posStore.currentShift?.id || null,
            customerId: selectedCustomerId.value || null,
            customerName: customers.value.find(c => c.id === selectedCustomerId.value)?.name || "",
            holdReason: parkReason.value || "معلقة مؤقتاً للزبون",
            totalAmount: posStore.cartTotal || 0,
            totalItemsCount: posStore.cartItemCount || 0,
            cartDataJson: JSON.stringify(posStore.cart)
        };

        const res = await parkedOrderStore.parkOrder(payload);
        if (res.success) {
            toastStore.addSuccessToast(`تم تعليق الفاتورة بنجاح (${res.data?.parkNumber || ''})`);
            posStore.clearCart();
            selectedCustomerId.value = null;
            showParkConfirmModal.value = false;
        } else {
            toastStore.addErrorToast(res.message || "فشل تعليق الفاتورة");
        }
    } catch (e) {
        console.error("Park error", e);
        toastStore.addErrorToast("حدث خطأ أثناء تعليق الفاتورة");
    } finally {
        isParkingOrder.value = false;
    }
};

const handleResumeParked = async (parkedOrder) => {
    if (!parkedOrder || !parkedOrder.id) {
        toastStore.addWarningToast("معرف الفاتورة المعلقة غير صالح");
        return;
    }

    const currentUserName = posStore.user?.name || posStore.user?.username || "";
    const isOtherUser = parkedOrder.userName && currentUserName && parkedOrder.userName !== currentUserName;

    if (isOtherUser) {
        const confirmed = window.confirm(`تنبيه أمان:\nهذه الفاتورة تم تعليقها بواسطة الزميل (${parkedOrder.userName}).\nهل أنت متأكد من رغبتك في استئنافها واستلامها في سلتك الحالية؟`);
        if (!confirmed) return;
    }

    if (posStore.cart.length > 0) {
        const replaceCart = window.confirm("لديك أصناف في السلة الحالية. استئناف الفاتورة المعلّقة سيستبدل السلة الحالية، هل تود المتابعة؟");
        if (!replaceCart) return;
    }

    const res = await parkedOrderStore.resumeParkedOrder(parkedOrder.id);
    if (res.success && res.data) {
        try {
            const restoredItems = JSON.parse(res.data.cartDataJson || "[]");
            posStore.cart = restoredItems;
            if (res.data.customerId) {
                selectedCustomerId.value = res.data.customerId;
            }
            showParkedOrdersModal.value = false;
            toastStore.addSuccessToast(`تم استئناف الفاتورة (${res.data.parkNumber}) بنجاح`);
        } catch (err) {
            console.error("Failed to parse cart json", err);
            toastStore.addErrorToast("حدث خطأ أثناء استعادة محتويات السلة");
        }
    } else {
        toastStore.addErrorToast(res.message || "فشل استئناف الفاتورة");
    }
};

const handleDeleteParked = async (parkedOrder) => {
    if (!parkedOrder || !parkedOrder.id) {
        toastStore.addWarningToast("معرف الفاتورة المعلقة غير صالح");
        return;
    }

    const currentUserName = posStore.user?.name || posStore.user?.username || "";
    const isOtherUser = parkedOrder.userName && currentUserName && parkedOrder.userName !== currentUserName;

    let msg = `هل أنت متأكد من حذف الفاتورة المعلّقة (${parkedOrder.parkNumber})؟`;
    if (isOtherUser) {
        msg = `⚠️ تحذير أمان: هذه الفاتورة تابعة للزميل (${parkedOrder.userName}) وليست فاتورتك.\nهل أنت متأكد من رغبتك في حذفها نهائياً؟`;
    }

    if (!window.confirm(msg)) return;

    const res = await parkedOrderStore.deleteParkedOrder(parkedOrder.id);
    if (res.success) {
        toastStore.addSuccessToast("تم حذف الفاتورة المعلّقة");
    } else {
        toastStore.addErrorToast(res.message || "فشل حذف الفاتورة");
    }
};

const barcodeInput = ref("");
const barcodeInputRef = ref(null);

// Category and search query
const selectedCategory = ref(null);
const searchQuery = ref("");

// ── POS Mode: 'sell' or 'returns' ──
const posMode = ref("sell");

// ── Unified Customers state & Smart Lookup ──
const customers = ref([]);
const selectedCustomerId = ref(localStorage.getItem("posCustomerId") ? Number(localStorage.getItem("posCustomerId")) : null);
const selectedCustomer = computed(() => customers.value.find(c => c.id === selectedCustomerId.value) || null);
const selectedCustomerName = computed(() => selectedCustomer.value?.name || "");

watch(selectedCustomerId, async (val) => {
    if (val) {
        localStorage.setItem("posCustomerId", String(val));
        const cust = customers.value.find(c => c.id === val);
        if (cust) {
            deliveryForm.value.customerName = cust.name;
            deliveryForm.value.customerPhone = cust.phone || "";
            // Load customer addresses if available
            try {
                const addrs = await deliveryStore.fetchCustomerAddresses(val);
                if (addrs && addrs.length > 0) {
                    const def = addrs.find(a => a.isDefault) || addrs[0];
                    deliveryForm.value.customerAddressId = def.id;
                    deliveryForm.value.streetAddress = def.streetAddress || "";
                    deliveryForm.value.buildingNumber = def.buildingNumber || "";
                    deliveryForm.value.floor = def.floor || "";
                    deliveryForm.value.apartmentNumber = def.apartmentNumber || "";
                    deliveryForm.value.landmark = def.landmark || "";
                    if (def.deliveryZoneId) {
                        deliveryForm.value.deliveryZoneId = def.deliveryZoneId;
                        const z = deliveryStore.zones.find(x => x.id === def.deliveryZoneId);
                        if (z) deliveryForm.value.deliveryFee = z.deliveryFee;
                    }
                }
            } catch (err) {
                console.error("Failed to load customer addresses", err);
            }
        }
    } else {
        localStorage.removeItem("posCustomerId");
    }
});

const showCustomerLookupModal = ref(false);
const customerLookupSearch = ref("");

const filteredCustomers = computed(() => {
    const q = customerLookupSearch.value.toLowerCase().trim();
    if (!q) return customers.value;
    return customers.value.filter(c => 
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.phone && c.phone.includes(q)) ||
        (c.nationalId && c.nationalId.includes(q)) ||
        (c.address && c.address.toLowerCase().includes(q))
    );
});

const selectCustomerFromLookup = (customer) => {
    selectedCustomerId.value = customer.id;
    showCustomerLookupModal.value = false;
    toastStore.addSuccessToast(`تم اختيار العميل: ${customer.name}`);
};

const showAddCustomerDialog = ref(false);
const newCustomerForm = ref({
    name: "",
    phone: "",
    nationalId: "",
    streetAddress: "",
    buildingNumber: "",
    floor: "",
    apartmentNumber: "",
    landmark: "",
    deliveryZoneId: null,
    deliveryNotes: "",
    creditLimit: 0,
    isDebtAllowed: true,
    notes: ""
});

const openAddCustomer = () => {
    newCustomerForm.value = {
        name: deliveryForm.value.customerName || "",
        phone: deliveryForm.value.customerPhone || "",
        nationalId: "",
        streetAddress: deliveryForm.value.streetAddress || "",
        buildingNumber: deliveryForm.value.buildingNumber || "",
        floor: deliveryForm.value.floor || "",
        apartmentNumber: deliveryForm.value.apartmentNumber || "",
        landmark: deliveryForm.value.landmark || "",
        deliveryZoneId: deliveryForm.value.deliveryZoneId || null,
        deliveryNotes: deliveryForm.value.deliveryInstructions || "",
        creditLimit: 0,
        isDebtAllowed: true,
        notes: ""
    };
    showAddCustomerDialog.value = true;
};

// ── Receipt dialog state ──
const showReceiptModal = ref(false);
const completedOrder = ref(null);

const fetchCustomers = async () => {
    try {
        const res = await apiGet("/receivables/customers");
        customers.value = res.data || [];
    } catch (e) {
        console.error("Failed to load customers", e);
    }
};

const handleCreateCustomer = async () => {
    if (!newCustomerForm.value.name.trim()) {
        toastStore.addWarningToast("اسم العميل مطلوب");
        return;
    }
    try {
        const payload = {
            name: newCustomerForm.value.name.trim(),
            phone: newCustomerForm.value.phone?.trim() || null,
            nationalId: newCustomerForm.value.nationalId?.trim() || null,
            address: newCustomerForm.value.streetAddress?.trim() || null,
            streetAddress: newCustomerForm.value.streetAddress?.trim() || null,
            buildingNumber: newCustomerForm.value.buildingNumber?.trim() || null,
            floor: newCustomerForm.value.floor?.trim() || null,
            apartmentNumber: newCustomerForm.value.apartmentNumber?.trim() || null,
            landmark: newCustomerForm.value.landmark?.trim() || null,
            deliveryZoneId: newCustomerForm.value.deliveryZoneId || null,
            deliveryNotes: newCustomerForm.value.deliveryNotes?.trim() || null,
            creditLimit: Number(newCustomerForm.value.creditLimit) || 0,
            isDebtAllowed: newCustomerForm.value.isDebtAllowed,
            notes: newCustomerForm.value.notes?.trim() || null
        };
        const res = await apiPost("/receivables/customers", payload, false);
        const createdCustomer = res.data;

        toastStore.addSuccessToast("تم إضافة العميل وبيانات التوصيل بنجاح");
        await fetchCustomers();
        selectedCustomerId.value = createdCustomer.id;
        showAddCustomerDialog.value = false;
        showCustomerLookupModal.value = false;
    } catch (e) {
        toastStore.addErrorToast("حدث خطأ أثناء إضافة العميل");
    }
};

// ── Delivery Integration State ──
const deliveryStore = useDeliveryStore();
const orderType = ref(isRestaurant?.value ? "dine_in" : "takeaway"); // 'dine_in' | 'takeaway' | 'delivery'
if (isRestaurant) {
    watch(isRestaurant, (val) => {
        if (!val && orderType.value === "dine_in") {
            orderType.value = "takeaway";
        }
    }, { immediate: true });
}

// Delivery 2-Tab State
const deliveryCustomerTab = ref("existing"); // 'existing' | 'new'
const deliverySearchQuery = ref("");
const autoSaveNewCustomer = ref(true);

const deliveryForm = ref({
    customerPhone: "",
    customerName: "",
    deliveryZoneId: null,
    deliveryFee: 0,
    customerAddressId: null,
    streetAddress: "",
    buildingNumber: "",
    floor: "",
    apartmentNumber: "",
    landmark: "",
    deliveryInstructions: "",
    deliveryDriverId: null,
    customerBillAmount: null,
});

const changeDueForDelivery = computed(() => {
    const bill = Number(deliveryForm.value.customerBillAmount) || 0;
    if (bill > effectiveOrderTotal.value) {
        return bill - effectiveOrderTotal.value;
    }
    return 0;
});

const showDeliveryDetailsModal = ref(false);

const deliveryAddressSummary = computed(() => {
    const parts = [
        deliveryForm.value.streetAddress,
        deliveryForm.value.buildingNumber ? `عمارة ${deliveryForm.value.buildingNumber}` : '',
        deliveryForm.value.floor ? `دور ${deliveryForm.value.floor}` : '',
        deliveryForm.value.apartmentNumber ? `شقة ${deliveryForm.value.apartmentNumber}` : '',
        deliveryForm.value.landmark ? `(${deliveryForm.value.landmark})` : ''
    ].filter(Boolean);
    return parts.join(' - ') || 'انقر لإدخال تفاصيل العنوان...';
});

const selectedDriverName = computed(() => {
    if (!deliveryForm.value.deliveryDriverId) return '';
    return deliveryStore.drivers.find(d => d.id === deliveryForm.value.deliveryDriverId)?.name || '';
});

// Matched existing customers in Delivery Tab
const deliveryMatchedCustomers = computed(() => {
    const q = deliverySearchQuery.value.toLowerCase().trim();
    if (!q) {
        return customers.value.slice(0, 6);
    }
    return customers.value.filter(c => 
        (c.phone && c.phone.includes(q)) ||
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.nationalId && c.nationalId.includes(q)) ||
        (c.streetAddress && c.streetAddress.toLowerCase().includes(q)) ||
        (c.address && c.address.toLowerCase().includes(q)) ||
        (c.deliveryZoneName && c.deliveryZoneName.toLowerCase().includes(q))
    ).slice(0, 8);
});

// Detect if typed phone in 'new' tab matches an existing customer
const existingCustomerWithPhone = computed(() => {
    const p = deliveryForm.value.customerPhone?.trim();
    if (!p || p.length < 4) return null;
    return customers.value.find(c => c.phone && (c.phone === p || c.phone.endsWith(p) || p.endsWith(c.phone))) || null;
});

// Select customer in Delivery mode
const selectDeliveryCustomer = async (cust) => {
    if (!cust) return;
    selectedCustomerId.value = cust.id;
    deliveryForm.value.customerName = cust.name || "";
    deliveryForm.value.customerPhone = cust.phone || "";
    deliveryForm.value.streetAddress = cust.streetAddress || cust.address || "";
    deliveryForm.value.buildingNumber = cust.buildingNumber || "";
    deliveryForm.value.floor = cust.floor || "";
    deliveryForm.value.apartmentNumber = cust.apartmentNumber || "";
    deliveryForm.value.landmark = cust.landmark || "";
    deliveryForm.value.deliveryInstructions = cust.deliveryNotes || "";
    
    if (cust.deliveryZoneId) {
        deliveryForm.value.deliveryZoneId = cust.deliveryZoneId;
        const z = deliveryStore.zones.find(x => x.id === cust.deliveryZoneId);
        if (z) deliveryForm.value.deliveryFee = z.deliveryFee;
    }

    try {
        const addrs = await deliveryStore.fetchCustomerAddresses(cust.id);
        if (addrs && addrs.length > 0) {
            const def = addrs.find(a => a.isDefault) || addrs[0];
            deliveryForm.value.customerAddressId = def.id;
            deliveryForm.value.streetAddress = def.streetAddress || deliveryForm.value.streetAddress;
            deliveryForm.value.buildingNumber = def.buildingNumber || deliveryForm.value.buildingNumber;
            deliveryForm.value.floor = def.floor || deliveryForm.value.floor;
            deliveryForm.value.apartmentNumber = def.apartmentNumber || deliveryForm.value.apartmentNumber;
            deliveryForm.value.landmark = def.landmark || deliveryForm.value.landmark;
            if (def.deliveryZoneId) {
                deliveryForm.value.deliveryZoneId = def.deliveryZoneId;
                const z = deliveryStore.zones.find(x => x.id === def.deliveryZoneId);
                if (z) deliveryForm.value.deliveryFee = z.deliveryFee;
            }
        }
    } catch (e) {
        // silent
    }
    
    deliveryCustomerTab.value = "existing";
    toastStore.addSuccessToast(`تم اختيار العميل: ${cust.name}`);
};

// Switch to New Customer Tab from Search Query
const switchToNewCustomerFromSearch = () => {
    const q = deliverySearchQuery.value.trim();
    deliveryCustomerTab.value = "new";
    selectedCustomerId.value = null;
    if (/^[0-9+\-\s]+$/.test(q)) {
        deliveryForm.value.customerPhone = q;
        deliveryForm.value.customerName = "";
    } else {
        deliveryForm.value.customerName = q;
        deliveryForm.value.customerPhone = "";
    }
    deliveryForm.value.streetAddress = "";
    deliveryForm.value.buildingNumber = "";
    deliveryForm.value.floor = "";
    deliveryForm.value.apartmentNumber = "";
    deliveryForm.value.landmark = "";
    deliveryForm.value.deliveryInstructions = "";
    deliveryForm.value.customerAddressId = null;
};

// Clear chosen delivery customer and search for another
const clearDeliveryCustomer = () => {
    selectedCustomerId.value = null;
    deliveryForm.value.customerName = "";
    deliveryForm.value.customerPhone = "";
    deliveryForm.value.customerAddressId = null;
    deliveryForm.value.streetAddress = "";
    deliveryForm.value.buildingNumber = "";
    deliveryForm.value.floor = "";
    deliveryForm.value.apartmentNumber = "";
    deliveryForm.value.landmark = "";
    deliveryForm.value.deliveryInstructions = "";
    deliverySearchQuery.value = "";
};

const isSearchingDeliveryPhone = ref(false);

const handleDeliveryPhoneSearch = async () => {
    const q = (deliverySearchQuery.value || deliveryForm.value.customerPhone || "").trim();
    if (!q || q.length < 3) return;
    
    // First check local list
    const match = customers.value.find(c => 
        (c.phone && (c.phone === q || c.phone.includes(q))) ||
        (c.name && c.name.toLowerCase().includes(q.toLowerCase()))
    );
    if (match) {
        selectDeliveryCustomer(match);
        return;
    }

    isSearchingDeliveryPhone.value = true;
    try {
        const result = await deliveryStore.searchCustomerPhone(q);
        if (result) {
            selectDeliveryCustomer({
                id: result.customerId,
                name: result.name,
                phone: result.phone,
                addresses: result.addresses,
                outstandingBalance: result.outstandingBalance
            });
        } else {
            switchToNewCustomerFromSearch();
            toastStore.addInfoToast("لم يتم العثور على عميل مسجل، يمكنك إدخال البيانات الآن");
        }
    } catch (e) {
        console.error("Phone search error:", e);
    } finally {
        isSearchingDeliveryPhone.value = false;
    }
};

const handleDeliveryZoneChange = () => {
    if (deliveryForm.value.deliveryZoneId) {
        const z = deliveryStore.zones.find(x => x.id === Number(deliveryForm.value.deliveryZoneId));
        if (z) deliveryForm.value.deliveryFee = z.deliveryFee;
    }
};

// ════════════════════════════════════════════════════════
//  DELIVERY ZONE LOOKUP, ADD, EDIT & DELETE
// ════════════════════════════════════════════════════════
const showDeliveryZoneLookupModal = ref(false);
const zoneLookupSearch = ref("");
const showAddZoneQuickForm = ref(false);
const editingZoneId = ref(null);
const isSavingZone = ref(false);
const quickZoneForm = ref({
    name: "",
    deliveryFee: 15,
    estimatedTimeMinutes: 30,
    description: "",
    isActive: true
});

const filteredDeliveryZones = computed(() => {
    const q = zoneLookupSearch.value.toLowerCase().trim();
    if (!q) return deliveryStore.zones;
    return deliveryStore.zones.filter(z =>
        (z.name && z.name.toLowerCase().includes(q)) ||
        (z.description && z.description.toLowerCase().includes(q)) ||
        (z.deliveryFee !== undefined && String(z.deliveryFee).includes(q))
    );
});

const selectZoneFromLookup = (zone) => {
    if (!zone) return;
    deliveryForm.value.deliveryZoneId = zone.id;
    deliveryForm.value.deliveryFee = zone.deliveryFee;
    showDeliveryZoneLookupModal.value = false;
    toastStore.addSuccessToast(`تم اختيار منطقة التوصيل: ${zone.name} (${zone.deliveryFee} ج.م)`);
};

const openAddZoneForm = () => {
    editingZoneId.value = null;
    quickZoneForm.value = {
        name: zoneLookupSearch.value.trim() || "",
        deliveryFee: 15,
        estimatedTimeMinutes: 30,
        description: "",
        isActive: true
    };
    showAddZoneQuickForm.value = true;
};

const openEditZoneForm = (zone) => {
    editingZoneId.value = zone.id;
    quickZoneForm.value = {
        name: zone.name || "",
        deliveryFee: zone.deliveryFee ?? 15,
        estimatedTimeMinutes: zone.estimatedTimeMinutes ?? 30,
        description: zone.description || "",
        isActive: zone.isActive ?? true
    };
    showAddZoneQuickForm.value = true;
};

const handleSaveQuickZone = async () => {
    if (!quickZoneForm.value.name?.trim()) {
        toastStore.addWarningToast("يرجى إدخال اسم منطقة التوصيل");
        return;
    }
    isSavingZone.value = true;
    try {
        const payload = {
            name: quickZoneForm.value.name.trim(),
            deliveryFee: Number(quickZoneForm.value.deliveryFee) || 0,
            estimatedTimeMinutes: Number(quickZoneForm.value.estimatedTimeMinutes) || 30,
            description: quickZoneForm.value.description?.trim() || null,
            isActive: true
        };

        if (editingZoneId.value) {
            await deliveryStore.updateZone(editingZoneId.value, payload);
            if (deliveryForm.value.deliveryZoneId === editingZoneId.value) {
                deliveryForm.value.deliveryFee = payload.deliveryFee;
            }
        } else {
            const created = await deliveryStore.createZone(payload);
            if (created && created.id) {
                selectZoneFromLookup(created);
            } else {
                await deliveryStore.fetchZones();
                const found = deliveryStore.zones.find(z => z.name === payload.name);
                if (found) selectZoneFromLookup(found);
            }
        }
        showAddZoneQuickForm.value = false;
        editingZoneId.value = null;
    } catch (e) {
        console.error("Failed to save zone:", e);
    } finally {
        isSavingZone.value = false;
    }
};

const handleDeleteZone = async (zone) => {
    if (!zone) return;
    const ok = window.confirm(`هل أنت متأكد من رغبتك في حذف منطقة التوصيل "${zone.name}"؟`);
    if (!ok) return;
    try {
        await deliveryStore.deleteZone(zone.id);
        if (deliveryForm.value.deliveryZoneId === zone.id) {
            deliveryForm.value.deliveryZoneId = null;
            deliveryForm.value.deliveryFee = 0;
        }
        if (editingZoneId.value === zone.id) {
            showAddZoneQuickForm.value = false;
            editingZoneId.value = null;
        }
    } catch (e) {
        console.error("Failed to delete zone:", e);
    }
};

const effectiveOrderTotal = computed(() => {
    const deliveryExtra = orderType.value === 'delivery' ? Number(deliveryForm.value.deliveryFee || 0) : 0;
    return posStore.cartTotal + deliveryExtra;
});

const triggerPrintFlow = async (order) => {
    if (!order) return;
    const htmlContent = QZService.generateReceiptHTML(order, posStore.settings);

    if (posStore.useQZTray) {
        try {
            await QZService.printReceipt(posStore.qzPrinterName, htmlContent, posStore.autoOpenDrawer);
            toastStore.addSuccessToast("تمت طباعة الإيصال عبر QZ Tray بنجاح");
            return;
        } catch (err) {
            console.error("QZ Tray print failed, falling back to browser print:", err);
        }
    }

    // Direct, pristine browser print via isolated iframe (NO modals, NO toasts, NO scrollbars, exact 80mm)
    QZService.printViaBrowser(htmlContent);
};

const printReceipt = async () => {
    if (completedOrder.value) {
        await triggerPrintFlow(completedOrder.value);
    }
};

// ── Help Drawer State ──
const showHelp = ref(false);
const posHelpShortcuts = computed(() => [
    { key: 'F1', label: locale.value === 'ar' ? 'حقل الباركود والبحث' : 'Focus Barcode & Search' },
    { key: 'F2', label: locale.value === 'ar' ? 'إتمام الدفع النقدي (الكاش)' : 'Quick Cash Checkout' },
    { key: 'F3', label: locale.value === 'ar' ? 'إتمام الدفع بالبطاقة' : 'Quick Card Checkout' },
    { key: 'F4', label: locale.value === 'ar' ? 'تعليق السلة الحالية' : 'Hold / Park Active Cart' },
    { key: 'F8', label: locale.value === 'ar' ? 'كشكول النواقص الفوري' : 'Quick Shortages (Want Book)' },
    { key: 'F9', label: locale.value === 'ar' ? 'تفريغ ومسح السلة' : 'Clear Current Cart' },
    { key: 'Esc', label: locale.value === 'ar' ? 'إغلاق النوافذ المنبثقة' : 'Close Popups & Modals' }
]);

// ── Returns state ──
const orderSearchQuery = ref("");
const showReturnDialog = ref(false);
const selectedOrder = ref(null);
const returnItems = ref([]);

const shakingCardId = ref(null);

// Focus barcode input on mount and after actions
const focusBarcode = async () => {
    await nextTick();
    barcodeInputRef.value?.$el?.focus();
};

// Global keydown listener for DevTools blocking & auto-focusing barcode scanner search anywhere on POS page
const handleGlobalKeyDown = (e) => {
    // 1. Prevent F12 and DevTools shortcuts
    if (
        e.key === "F12" ||
        (e.ctrlKey && e.shiftKey && ["i", "j", "c", "I", "J", "C"].includes(e.key))
    ) {
        e.preventDefault();
        e.stopPropagation();
        return;
    }

    // 2. Ignore shortcut modifier keys
    if (e.ctrlKey || e.altKey || e.metaKey) return;

    // 3. Do not interfere if user is typing in another input (e.g. modals, textareas)
    const target = e.target;
    const inputEl = barcodeInputRef.value?.$el || barcodeInputRef.value;
    const isOtherInput = target && (
        target.tagName === 'TEXTAREA' ||
        (target.tagName === 'INPUT' && target !== inputEl) ||
        target.isContentEditable
    );
    if (isOtherInput) return;

    // 4. Do not interfere if a modal is open
    if (showAddCustomerDialog.value || showReturnDialog.value || showReceiptModal.value) return;

    // 5. If in sell mode and search input is not currently focused, auto-focus it
    if (posMode.value === 'sell' && inputEl && document.activeElement !== inputEl) {
        if (e.key.length === 1 || e.key === 'Enter') {
            inputEl.focus();
        }
    }
};

onMounted(() => {
    window.addEventListener("keydown", handleGlobalKeyDown);
    posStore.fetchProducts();
    posStore.fetchInventory();
    posStore.fetchOrders();
    paymentMethodStore.fetchPaymentMethods('pos_sale');
    parkedOrderStore.fetchParkedOrders();
    fetchCustomers();
    focusBarcode();
});

onUnmounted(() => {
    window.removeEventListener("keydown", handleGlobalKeyDown);
});

const posPaymentMethods = computed(() => {
    return paymentMethodStore.getMethodsForContext('pos_sale');
});

const directPaymentMethods = computed(() => {
    return posPaymentMethods.value.filter(pm => pm.type !== 'credit' && !pm.requiresCustomer);
});

const creditPaymentMethods = computed(() => {
    return posPaymentMethods.value.filter(pm => pm.type === 'credit' || pm.requiresCustomer);
});

const hasCreditMethod = computed(() => {
    return creditPaymentMethods.value.length > 0;
});

const getShortLabel = (pm) => {
    return paymentMethodStore.getShortLabel(pm);
};

const getPaymentMethodLabel = (method, order = null) => {
    if (order?.paymentMethodName) return order.paymentMethodName;
    return paymentMethodStore.getLabel(method);
};

// Categories list computed dynamically
const categories = computed(() => {
    const prods = posStore.products || [];
    const cats = new Set(prods.map((p) => p.category || "عام"));
    return ["الكل", ...Array.from(cats)];
});

// Detailed category cards for grid view
const categoryCards = computed(() => {
    const prods = posStore.products || [];
    const catCounts = {};
    prods.forEach((p) => {
        const c = p.category || "عام";
        catCounts[c] = (catCounts[c] || 0) + 1;
    });

    const list = Object.keys(catCounts).map((catName) => ({
        name: catName,
        count: catCounts[catName],
        isAll: false
    }));

    return [
        { name: "الكل", count: prods.length, isAll: true },
        ...list
    ];
});

// Aesthetic color palettes generator for category cards
const getCategoryStyle = (index, isAll = false) => {
    if (isAll) {
        return {
            gradient: "linear-gradient(135deg, #247db6 0%, #163d68 100%)",
            lightBg: "#d7edf6",
            iconColor: "#163d68"
        };
    }
    const colorPalettes = [
        { gradient: "linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)", lightBg: "rgba(59, 130, 246, 0.1)", iconColor: "#3b82f6" },
        { gradient: "linear-gradient(135deg, #10b981 0%, #047857 100%)", lightBg: "rgba(16, 185, 129, 0.1)", iconColor: "#10b981" },
        { gradient: "linear-gradient(135deg, #f59e0b 0%, #b45309 100%)", lightBg: "rgba(245, 158, 11, 0.1)", iconColor: "#f59e0b" },
        { gradient: "linear-gradient(135deg, #8b5cf6 0%, #6d28d9 100%)", lightBg: "rgba(139, 92, 246, 0.1)", iconColor: "#8b5cf6" },
        { gradient: "linear-gradient(135deg, #ec4899 0%, #be185d 100%)", lightBg: "rgba(236, 72, 153, 0.1)", iconColor: "#ec4899" },
        { gradient: "linear-gradient(135deg, #14b8a6 0%, #0f766e 100%)", lightBg: "rgba(20, 184, 166, 0.1)", iconColor: "#14b8a6" },
        { gradient: "linear-gradient(135deg, #06b6d4 0%, #0e7490 100%)", lightBg: "rgba(6, 182, 212, 0.1)", iconColor: "#06b6d4" },
        { gradient: "linear-gradient(135deg, #f97316 0%, #c2410c 100%)", lightBg: "rgba(249, 115, 22, 0.1)", iconColor: "#f97316" }
    ];
    return colorPalettes[index % colorPalettes.length];
};

// High performance O(1) shelf stock lookup map
const stockMap = computed(() => {
    const map = Object.create(null);
    const inv = posStore.inventory || [];
    for (let i = 0; i < inv.length; i++) {
        const item = inv[i];
        if (item && item.productId) {
            map[item.productId] = (map[item.productId] || 0) + (item.shelfStock || 0);
        }
    }
    return map;
});

const getShelfStock = (productId) => {
    return stockMap.value[productId] || 0;
};

// High performance O(1) opened packs lookup map
const openPacksMap = computed(() => {
    const map = Object.create(null);
    const packs = posStore.openedPacks || [];
    for (let i = 0; i < packs.length; i++) {
        const p = packs[i];
        if (p && p.productId) {
            map[p.productId] = p;
        }
    }
    return map;
});

const getProductOpenPack = (productId) => {
    return openPacksMap.value[productId] || null;
};

// Filtered products list based on category & text search
const filteredProducts = computed(() => {
    const prods = posStore.products || [];
    const cat = selectedCategory.value;
    const q = searchQuery.value ? searchQuery.value.trim().toLowerCase() : "";

    return prods.filter((p) => {
        if (!p) return false;
        const pCat = p.category || "عام";
        const matchesCategory = !cat || cat === "الكل" || pCat === cat || p.category === cat;
        if (!q) return matchesCategory;

        const matchesName = p.name ? p.name.toLowerCase().includes(q) : false;
        const matchesSku = p.sku ? p.sku.toLowerCase().includes(q) : false;
        const matchesBarcode = p.barcode ? p.barcode.toLowerCase().includes(q) : false;
        const matchesUnitBarcode = Array.isArray(p.units)
            ? p.units.some((u) => u.barcode && u.barcode.toLowerCase().includes(q))
            : false;

        return matchesCategory && (matchesName || matchesSku || matchesBarcode || matchesUnitBarcode);
    });
});

// ── Filtered sale orders for returns ──
const saleOrders = computed(() => {
    const ords = posStore.orders || [];
    return ords.filter((o) => o.type === "sale");
});

const filteredSaleOrders = computed(() => {
    const q = orderSearchQuery.value.trim().toLowerCase();
    if (!q) return saleOrders.value;
    return saleOrders.value.filter((o) =>
        (o.orderNumber && o.orderNumber.toLowerCase().includes(q)) ||
        (o.cashier && o.cashier.toLowerCase().includes(q))
    );
});

// Click card handler
const handleProductClick = (product) => {
    if (product.isActive === false) {
        toastStore.addWarningToast(`المنتج "${product.name}" غير نشط ولا يمكن بيعه.`);
        shakingCardId.value = product.id;
        setTimeout(() => {
            if (shakingCardId.value === product.id) shakingCardId.value = null;
        }, 400);
        return;
    }
    if (!posStore.isShiftOpen) {
        toastStore.addWarningToast("يجب فتح وردية أولاً من صفحة الورديات لتتمكن من إجراء المبيعات وإضافة المنتجات!");
        return;
    }
    const stock = getShelfStock(product.id);
    if (stock <= 0) {
        toastStore.addWarningToast("المنتج غير متوفر على الرف");
        shakingCardId.value = product.id;
        setTimeout(() => {
            if (shakingCardId.value === product.id) shakingCardId.value = null;
        }, 400);
        return;
    }
    posStore.addToCart(product);
    checkAndAlertControlledDrug(product);
    focusBarcode();
};

const checkAndAlertControlledDrug = async (product, cartItem = null) => {
    if (!isPharmacy.value && !posStore.hasFeature?.('controlledSubstances') && !posStore.hasFeature?.('prescriptions')) return;
    try {
        const detail = await pharmacyStore.fetchDrugDetail(product.id);
        if (!detail) return;

        const controlLevel = detail.controlLevel || (detail.isControlledSubstance ? (detail.maxDispenseQuantity > 0 ? "GeneralCeiling" : "PrescriptionBound") : (detail.drugClassification === "PrescriptionOnly" ? "PrescriptionBound" : "None"));

        // Enrich the cart item with control info
        const targetItem = cartItem || posStore.cart.find(i => (i.productId || i.id) === product.id);
        if (targetItem) {
            targetItem.controlLevel = controlLevel;
            targetItem.maxDispenseQuantity = detail.maxDispenseQuantity;
            targetItem.requiresPrescription = controlLevel === 'PrescriptionBound';
        }

        if (controlLevel === 'PrescriptionBound') {
            if (targetItem && !targetItem.prescriptionId && !targetItem.overrideReason) {
                toastStore.addWarningToast(locale.value === 'ar' 
                    ? `🔒 دواء مقيد بروشتة: "${product.name}" يتطلب ربطه بروشتة مسجلة أو تأكيد مراجعتها بالنظر.`
                    : `🔒 Prescription-bound: "${product.name}" requires prescription or visual check.`);
                openPrescriptionModal(targetItem);
            }
        } else if (controlLevel === 'GeneralCeiling') {
            const ceiling = detail.maxDispenseQuantity || 0;
            const currentQty = targetItem?.qty || 1;
            if (ceiling > 0 && currentQty > ceiling) {
                toastStore.addWarningToast(locale.value === 'ar'
                    ? `⚠️ تجاوز سقف الأمان: "${product.name}" الحد الأقصى المسموح به (${ceiling}) عبوة.`
                    : `⚠️ Safety ceiling exceeded: "${product.name}" max allowed is (${ceiling}).`);
                if (targetItem && !targetItem.overrideReason) {
                    openOverrideModal(targetItem);
                }
            }
        }
    } catch (e) {
        console.error("Controlled substance check error", e);
    }
};

// ── Pharmacy Hard Gate & Validation Rules for Cart ──
const pharmacyCartIssues = computed(() => {
    if (!posStore.cart) return [];
    const issues = [];

    for (const item of posStore.cart) {
        if (item.controlLevel === 'PrescriptionBound') {
            if (!item.prescriptionId && !item.overrideReason) {
                issues.push({
                    item,
                    type: 'MISSING_PRESCRIPTION',
                    message: locale.value === 'ar'
                        ? `الصنف "${item.name}" مقيد بروشتة ويتطلب ربطه بروشتة مسجلة أو تأكيد المراجعة بالنظر.`
                        : `Item "${item.name}" requires prescription or visual review.`
                });
            } else if (item.prescriptionId && item.prescribedRemainingQty !== undefined && item.qty > item.prescribedRemainingQty) {
                issues.push({
                    item,
                    type: 'EXCEEDED_PRESCRIPTION',
                    message: locale.value === 'ar'
                        ? `الكمية المطلوبة من "${item.name}" (${item.qty}) تتجاوز الرصيد المتبقي في الروشتة (${item.prescribedRemainingQty}).`
                        : `Requested quantity of "${item.name}" (${item.qty}) exceeds Rx remaining (${item.prescribedRemainingQty}).`
                });
            }
        } else if (item.controlLevel === 'GeneralCeiling') {
            const ceiling = item.maxDispenseQuantity || item.maxAllowedQuantity || 0;
            if (ceiling > 0 && item.qty > ceiling && !item.overrideReason) {
                issues.push({
                    item,
                    type: 'MISSING_OVERRIDE_REASON',
                    message: locale.value === 'ar'
                        ? `الصنف "${item.name}" يتجاوز سقف الأمان (${ceiling}) بدون مبرر مسجل.`
                        : `Item "${item.name}" exceeds safety ceiling (${ceiling}) without override.`
                });
            }
        }
    }

    return issues;
});

const hasBlockingPharmacyIssues = computed(() => {
    return pharmacyCartIssues.value.some(i => i.type === 'MISSING_PRESCRIPTION' || i.type === 'EXCEEDED_PRESCRIPTION');
});

// Scan barcode or submit search (supports quantity multiplier e.g. "5*barcode")
const handleScan = async () => {
    const rawInput = searchQuery.value.trim();
    if (!rawInput) return;

    let qty = 1;
    let code = rawInput;

    // Check for quantity multiplier format like "5*123456" or "10*sku"
    if (rawInput.includes("*")) {
        const parts = rawInput.split("*");
        if (parts.length === 2 && !isNaN(Number(parts[0])) && Number(parts[0]) > 0 && parts[1].trim()) {
            qty = parseFloat(parts[0]);
            code = parts[1].trim();
        }
    }

    try {
        let product = await posStore.scanBarcode(code);
        if (!product && filteredProducts.value.length === 1) {
            product = filteredProducts.value[0];
        }

        if (product) {
            if (product.isActive === false) {
                toastStore.addWarningToast(`المنتج "${product.name}" غير نشط ولا يمكن بيعه.`);
            } else {
                const stock = getShelfStock(product.id);
                if (stock <= 0) {
                    toastStore.addWarningToast("المنتج غير متوفر على الرف");
                } else {
                    posStore.addToCart(product, null, qty);
                    checkAndAlertControlledDrug(product);
                    searchQuery.value = "";
                }
            }
        } else {
            toastStore.addErrorToast("المنتج غير موجود");
        }
    } catch (err) {
        toastStore.addErrorToast("حدث خطأ أثناء مسح الباركود");
    }
    focusBarcode();
};

// Direct quantity editing from cart item input
const handleQtyInputChange = (item, event) => {
    const rawVal = event.target.value;
    const val = parseFloat(rawVal);
    if (isNaN(val) || val <= 0) {
        posStore.updateCartQty(item, 1);
        event.target.value = 1;
    } else {
        posStore.updateCartQty(item, val);
    }
};

// Checkout
const handleCheckout = async (methodCode) => {
    if (posStore.cart.length === 0) return;

    // Hard Gate Check 1: Prescription-Bound Blockers (Hard rejection)
    if (hasBlockingPharmacyIssues.value) {
        const firstIssue = pharmacyCartIssues.value.find(i => i.type === 'MISSING_PRESCRIPTION' || i.type === 'EXCEEDED_PRESCRIPTION');
        toastStore.addErrorToast(`🚫 حظر رقابي صارم: ${firstIssue?.message || "يوجد صنف مقيد بروشتة غير مكتمل الشروط"}`);
        if (firstIssue?.type === 'MISSING_PRESCRIPTION') {
            openPrescriptionModal(firstIssue.item);
        }
        return;
    }

    // Hard Gate Check 2: General Ceiling missing override reason
    const overrideIssue = pharmacyCartIssues.value.find(i => i.type === 'MISSING_OVERRIDE_REASON');
    if (overrideIssue) {
        toastStore.addWarningToast(`⚠️ يلزم إدخال مبرر التجاوز الرقابي للصنف "${overrideIssue.item.name}" قبل إتمام الدفع`);
        openOverrideModal(overrideIssue.item);
        return;
    }

    const pm = posPaymentMethods.value.find(m => m.code.toLowerCase() === methodCode.toLowerCase()) || { code: methodCode, type: methodCode === 'credit' ? 'credit' : 'direct', requiresCustomer: methodCode === 'credit' };

    // Credit payment requires a customer
    if ((pm.type === 'credit' || pm.requiresCustomer || methodCode.toLowerCase() === 'credit') && !selectedCustomerId.value) {
        toastStore.addWarningToast("يجب اختيار عميل أولاً لاستخدام البيع الآجل (على الحساب)");
        return;
    }

    try {
        let custId = selectedCustomerId.value || null;
        if (orderType.value === "delivery" && !custId && autoSaveNewCustomer.value && deliveryForm.value.customerName.trim()) {
            try {
                const newCustRes = await apiPost("/receivables/customers", {
                    name: deliveryForm.value.customerName.trim(),
                    phone: deliveryForm.value.customerPhone?.trim() || null,
                    streetAddress: deliveryForm.value.streetAddress?.trim() || null,
                    buildingNumber: deliveryForm.value.buildingNumber?.trim() || null,
                    floor: deliveryForm.value.floor?.trim() || null,
                    apartmentNumber: deliveryForm.value.apartmentNumber?.trim() || null,
                    landmark: deliveryForm.value.landmark?.trim() || null,
                    deliveryZoneId: deliveryForm.value.deliveryZoneId ? Number(deliveryForm.value.deliveryZoneId) : null,
                    deliveryNotes: deliveryForm.value.deliveryInstructions?.trim() || null,
                    creditLimit: 0,
                    isDebtAllowed: true
                });
                if (newCustRes.data?.id) {
                    custId = newCustRes.data.id;
                    await fetchCustomers();
                }
            } catch (custErr) {
                console.warn("Auto customer save skipped:", custErr);
            }
        }

        const isCredit = pm.type === 'credit' || methodCode.toLowerCase() === 'credit';
        const paidAmount = isCredit ? 0 : null;

        let deliveryOptions = null;
        if (orderType.value === "delivery") {
            const addressParts = [
                deliveryForm.value.streetAddress,
                deliveryForm.value.buildingNumber ? `عمارة ${deliveryForm.value.buildingNumber}` : '',
                deliveryForm.value.floor ? `الدور ${deliveryForm.value.floor}` : '',
                deliveryForm.value.apartmentNumber ? `شقة ${deliveryForm.value.apartmentNumber}` : '',
                deliveryForm.value.landmark ? `(علامة: ${deliveryForm.value.landmark})` : ''
            ].filter(Boolean);

            let instructions = deliveryForm.value.deliveryInstructions?.trim() || "";
            if (changeDueForDelivery.value > 0) {
                const changeNote = `[ورقة العميل: ${deliveryForm.value.customerBillAmount} ج.م - الفكة المطلوبة: ${formatCurrency(changeDueForDelivery.value)}]`;
                instructions = instructions ? `${instructions} | ${changeNote}` : changeNote;
            }

            deliveryOptions = {
                orderType: 2, // Delivery
                deliveryFee: Number(deliveryForm.value.deliveryFee || 0),
                deliveryZoneId: deliveryForm.value.deliveryZoneId ? Number(deliveryForm.value.deliveryZoneId) : null,
                deliveryDriverId: deliveryForm.value.deliveryDriverId ? Number(deliveryForm.value.deliveryDriverId) : null,
                customerAddressId: deliveryForm.value.customerAddressId ? Number(deliveryForm.value.customerAddressId) : null,
                deliveryAddressSnapshot: addressParts.join(" - ") || "توصيل للعميل",
                deliveryCustomerPhone: deliveryForm.value.customerPhone.trim() || undefined,
                deliveryCustomerName: deliveryForm.value.customerName.trim() || selectedCustomerName.value || "عميل دليفري",
                deliveryInstructions: instructions || undefined,
            };
        }

        const order = await posStore.checkout(pm.code, custId, paidAmount, deliveryOptions);
        if (order) {
            completedOrder.value = order;
            showReceiptModal.value = true;
            selectedCustomerId.value = null;
            
            // Reset delivery form
            if (orderType.value === "delivery") {
                deliveryForm.value = {
                    customerPhone: "",
                    customerName: "",
                    deliveryZoneId: null,
                    deliveryFee: 0,
                    customerAddressId: null,
                    streetAddress: "",
                    buildingNumber: "",
                    floor: "",
                    apartmentNumber: "",
                    landmark: "",
                    deliveryInstructions: "",
                    deliveryDriverId: null,
                    customerBillAmount: null,
                };
                orderType.value = "dine_in";
            }

            focusBarcode();

            // Trigger automatic printing flow with fallback
            await triggerPrintFlow(order);
        }
    } catch (err) {
        console.error("Checkout failed", err);
        const detail = err.response?.data?.message || err.response?.data?.detail || (typeof err.response?.data === 'string' ? err.response.data : null) || err.message || "فشلت عملية البيع";
        toastStore.addErrorToast(`🚫 تم رفض العملية من السيرفر: ${detail}`);
    }
};

// ── Returns logic ──
const openReturnDialog = (order) => {
    selectedOrder.value = order;
    returnItems.value = (order.items || []).map((item) => {
        const retQty = item.returnedQuantity ?? 0;
        const remQty = item.remainingReturnableQuantity ?? Math.max(0, (item.qty || item.quantity || 0) - retQty);
        return {
            ...item,
            returnedQty: retQty,
            maxReturnable: remQty,
            returnQty: remQty > 0 ? remQty : 0,
        };
    });
    showReturnDialog.value = true;
};

const selectAllReturns = () => {
    returnItems.value.forEach((item) => {
        item.returnQty = item.maxReturnable > 0 ? item.maxReturnable : 0;
    });
};

const clearAllReturns = () => {
    returnItems.value.forEach((item) => {
        item.returnQty = 0;
    });
};

const totalReturnQuantity = computed(() => {
    if (!returnItems.value) return 0;
    return returnItems.value.reduce((sum, i) => sum + (Number(i.returnQty) || 0), 0);
});

const handleReturn = async () => {
    const itemsToReturn = returnItems.value
        .filter((i) => Number(i.returnQty) > 0)
        .map((i) => ({ id: i.id, name: i.name, price: i.price, qty: Number(i.returnQty) }));

    if (itemsToReturn.length === 0) return;

    await posStore.processReturn(selectedOrder.value.id, itemsToReturn);
    showReturnDialog.value = false;
    selectedOrder.value = null;
};

const returnDialogTotal = computed(() => {
    if (!returnItems.value) return 0;
    return returnItems.value.reduce((sum, i) => sum + ((Number(i.price) || 0) * (Number(i.returnQty) || 0)), 0);
});

// Format currency
const { t, locale } = useI18n();

const formatCurrency = (val) => {
    return new Intl.NumberFormat(locale.value === "ar" ? "ar-EG" : "en-US", {
        style: "currency",
        currency: posStore.settings?.currency || "EGP",
        minimumFractionDigits: 2,
    }).format(val || 0);
};

const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString(locale.value === "ar" ? "ar-EG" : "en-US", {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
};

// Stock classes
const getStockClass = (stock) => {
    if (!stock || stock === 0) return "stock-out";
    if (stock <= 5) return "stock-low";
    return "stock-ok";
};

// ── POS Help Guide Content ──
const posHelpSections = computed(() => {
    const isAr = locale.value === 'ar';
    return [
        {
            title: isAr ? 'عمليات البيع وإدارة السلة' : 'Sales & Cart Operations',
            icon: ShoppingCart,
            color: 'rgba(23, 133, 83, 0.12)',
            iconColor: '#178553',
            steps: [
                {
                    title: isAr ? 'مسح الباركود أو البحث السريع' : 'Barcode Scanning & Quick Search',
                    desc: isAr ? 'استخدم قارئ الباركود أو ابحث باسم الصنف/الباركود. يدعم النظام قراءة باركود الوحدات الصغرى والكبرى تلقائياً.' : 'Scan barcodes or search by name. The system automatically resolves multi-unit and blister barcodes.'
                },
                {
                    title: isAr ? 'اختيار وتغيير الوحدات والعلب المفتوحة' : 'Units & Open-Pack Tracking',
                    desc: isAr ? 'يمكنك التبديل الفوري بين الوحدات (علبة / شريط / قرص) وتتبع العلب المفتوحة آلياً.' : 'Switch instantly between units (Box / Blister / Strip) with automated open pack tracking.'
                },
                {
                    title: isAr ? 'تعليق واستئناف الفواتير (Park Cart)' : 'Hold & Resume Invoices (Park Cart)',
                    desc: isAr ? 'علق سلة المشتريات لخدمة زبون آخر، ثم استأنفها بضغطة زر دون فقدان الأصناف.' : 'Hold active carts to serve another customer and resume later with 1-click.'
                }
            ]
        },
        {
            title: isAr ? 'الرقابة الصيدلانية وبدائل الأدوية' : 'Pharmacy Controls & Drug Substitutes',
            icon: Pill,
            color: 'rgba(236, 72, 153, 0.12)',
            iconColor: '#ec4899',
            steps: [
                {
                    title: isAr ? 'الأدوية المراقبة والروشتات الطبية' : 'Controlled Substances & Prescriptions',
                    desc: isAr ? 'يتطلب الدواء المقيد ربطه بروشتة رقمية مسجلة أو إقرار مراجعة الروشتة الورقية بالنظر على مسؤولية الصيدلي.' : 'Controlled drugs require linking a registered prescription or pharmacist visual inspection confirmation.'
                },
                {
                    title: isAr ? 'البدائل والمثائل الذكية' : 'Smart Drug Substitutes & Equivalents',
                    desc: isAr ? 'اضغط على زر (بدائل) بجانب أي صنف لعرض البدائل المتاحة في المخزون بنفس المادة الفعالة أو الاستخدام.' : 'Click (Substitutes) next to any drug to view available inventory alternatives.'
                },
                {
                    title: isAr ? 'كشكول النواقص الفوري (Want Book)' : 'Quick Shortages (Want Book)',
                    desc: isAr ? 'سجل طلبات الأدوية غير المتوفرة فورا مع اسم المريض وهاتفه لتنبيهه عند وصول الشحنة.' : 'Record missing medicines with patient contact to notify them upon stock arrival.'
                }
            ]
        },
        {
            title: isAr ? 'السداد والطباعة المباشرة' : 'Checkout & Direct Printing',
            icon: Receipt,
            color: 'rgba(14, 165, 233, 0.12)',
            iconColor: '#0ea5e9',
            steps: [
                {
                    title: isAr ? 'طرق الدفع المتعددة والآجل' : 'Payment Methods & Credit Sales',
                    desc: isAr ? 'اختر نقدي، بطاقة، محفظة إلكترونية، أو آجل (يتطلب تحديد العميل).' : 'Choose Cash, Card, Mobile Wallet, or Credit (requires customer selection).'
                },
                {
                    title: isAr ? 'الطباعة الحرارية الصامتة (QZ Tray)' : 'Silent Thermal Printing (QZ Tray)',
                    desc: isAr ? 'طباعة فورية لفواتير مقاس 80mm وفتح درج النقدية تلقائياً دون نوافذ متصفح منبثقة.' : 'Instant 80mm thermal receipt printing and auto drawer-kick via QZ Tray or browser.'
                }
            ]
        }
    ];
});

const posHelpTips = computed(() => {
    return locale.value === 'ar' ? [
        'اضغط على زر تعليق الفاتورة لحفظ حالة السلة مؤقتاً عند حاجة العميل لجلب أغراض أخرى.',
        'يمكن للصيدلي صرف الأدوية المقيدة بمجرد مراجعة الروشتة الورقية بالنظر واعتماد الصرف بمسؤوليته.',
        'يعمل وضع البيع في نقطة البيع حتى في حال انقطاع الإنترنت وسيقوم بالمزامنة تلقائياً عند عودة الاتصال.'
    ] : [
        'Use Hold Cart to pause transactions when customers need to pick up additional items.',
        'Pharmacists can dispense prescription-bound medications via visual paper review under professional responsibility.',
        'POS continues to work offline and synchronizes sales automatically when connection is restored.'
    ];
});

onMounted(async () => {
    await fetchCustomers();
    try {
        await deliveryStore.fetchZones();
        await deliveryStore.fetchDrivers();
    } catch (e) {
        console.error("Failed to load delivery data in POS", e);
    }
});
</script>

<template>
    <div class="pos-container">
        <!-- Help Drawer -->
        <HelpDrawer
            v-model="showHelp"
            :page-title="locale === 'ar' ? 'شاشة نقطة البيع (POS)' : 'Point of Sale (POS)'"
            :page-subtitle="locale === 'ar' ? 'دليل البيع المباشر، السلة، وإجراءات الرقابة الصيدلانية' : 'Direct sales, cart operations, and pharmacy workflows'"
            :page-icon="ShoppingCart"
            header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
            :sections="posHelpSections"
            :tips="posHelpTips"
            :shortcuts="posHelpShortcuts"
        />

        <!-- Mobile View Mode Switcher -->
        <div v-if="isMobilePos" class="pos-mobile-nav-bar">
            <button
                type="button"
                class="mobile-nav-tab cursor-pointer"
                :class="{ 'tab-active': mobileActiveTab === 'catalog' }"
                @click="mobileActiveTab = 'catalog'"
            >
                <LayoutGrid :size="16" />
                <span>{{ locale === 'ar' ? 'الكتالوج والأصناف' : 'Catalog & Items' }}</span>
            </button>
            <button
                type="button"
                class="mobile-nav-tab cursor-pointer"
                :class="{ 'tab-active': mobileActiveTab === 'cart' }"
                @click="mobileActiveTab = 'cart'"
            >
                <ShoppingCart :size="16" />
                <span>{{ $t('pos.cart') }}</span>
                <span v-if="posStore.cartItemCount > 0" class="mobile-nav-badge font-mono">
                    {{ posStore.cartItemCount }}
                </span>
            </button>
        </div>

        <!-- ═══ LEFT PANEL: Cart & Checkout ═══ -->
        <div class="pos-cart-panel" :class="{ 'mobile-hidden': isMobilePos && mobileActiveTab !== 'cart' }">
            <!-- Mobile Back Button inside Cart -->
            <div v-if="isMobilePos" class="pos-cart-mobile-back cursor-pointer" @click="mobileActiveTab = 'catalog'">
                <ArrowRight :size="15" />
                <span>{{ locale === 'ar' ? 'العودة لإضافة منتجات من الكتالوج' : 'Back to Catalog' }}</span>
            </div>

            <!-- Cart Header -->
            <div class="pos-cart-header">
                <div class="cart-header-left">
                    <div class="cart-icon-wrap">
                        <ShoppingCart :size="20" />
                    </div>
                    <div class="cart-header-info">
                        <h2 class="cart-header-title">{{ $t('pos.cart') }}</h2>
                        <span class="cart-header-count font-mono" v-if="posStore.cartItemCount > 0">
                            {{ posStore.cartItemCount }} {{ locale === 'ar' ? 'عنصر' : 'items' }}
                        </span>
                        <span class="cart-header-count empty" v-else>{{ locale === 'ar' ? 'فارغة' : 'Empty' }}</span>
                    </div>
                </div>
                <div class="cart-header-actions flex items-center gap-1.5">
                    <!-- Held Invoices Button with Count Badge -->
                    <button
                        type="button"
                        class="pos-held-btn relative px-2 py-1 text-xs font-bold rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/60 flex items-center gap-1 transition-all cursor-pointer"
                        @click="showParkedOrdersModal = true"
                        :title="locale === 'ar' ? 'عرض واستئناف الفواتير المعلقة' : 'View & Resume Parked Orders'"
                    >
                        <PauseCircle :size="14" />
                        <span>{{ locale === 'ar' ? 'معلّقة' : 'Parked' }}</span>
                        <span v-if="parkedOrderStore.parkedOrders.length > 0" class="inline-flex items-center justify-center px-1.5 py-0.2 text-[10px] font-black rounded-full bg-amber-500 text-white min-w-[16px] font-mono">
                            {{ parkedOrderStore.parkedOrders.length }}
                        </span>
                    </button>

                    <!-- Hold/Park Current Cart Button -->
                    <button
                        v-if="posStore.cart.length > 0"
                        type="button"
                        class="pos-hold-action-btn px-2 py-1 text-xs font-bold rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 flex items-center gap-1 transition-all cursor-pointer"
                        @click="openParkModal"
                        :title="locale === 'ar' ? 'تعليق سلة المبيعات الحالية لخدمة زبون آخر' : 'Park Current Cart'"
                    >
                        <PauseCircle :size="14" />
                        <span>{{ locale === 'ar' ? 'تعليق' : 'Park' }}</span>
                    </button>

                    <button
                        class="pos-help-btn cursor-pointer"
                        @click="showHelp = true"
                        :title="$t('common.info')"
                    >
                        <HelpCircle :size="16" />
                    </button>
                    <button
                        v-if="posStore.cart.length > 0"
                        class="pos-clear-btn cursor-pointer"
                        @click="posStore.clearCart()"
                        :title="$t('pos.clearCart')"
                    >
                        <XCircle :size="14" />
                        <span>{{ $t('pos.clearCart') }}</span>
                    </button>
                </div>
            </div>

            <!-- Cart Items List -->
            <div class="pos-cart-items-wrap">
                <div v-if="posStore.cart.length === 0" class="cart-empty-state">
                    <div class="cart-empty-icon">
                        <ShoppingCart :size="40" />
                    </div>
                    <p class="cart-empty-text">{{ $t('pos.cart') }}</p>
                    <p class="cart-empty-hint">{{ $t('pos.emptyCart') }}</p>
                </div>

                <TransitionGroup v-else name="cart-item" tag="div" class="cart-items-list">
                    <div
                        v-for="(item, index) in posStore.cart"
                        :key="item.id"
                        class="cart-item-card"
                    >
                        <div class="cart-item-index">{{ index + 1 }}</div>
                        <div class="cart-item-info flex-1 min-w-0">
                            <div class="flex items-center gap-1.5 justify-between">
                                <span class="cart-item-name truncate">{{ item.name }}</span>
                                <button
                                    v-if="posStore.hasFeature('prescriptions') || isPharmacy"
                                    type="button"
                                    @click.stop="openSubstitutesModal(item)"
                                    title="بحث عن بدائل ومثائل لهذا الصنف"
                                    class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/80 text-emerald-700 dark:text-emerald-300 flex items-center gap-0.5 border border-emerald-200 dark:border-emerald-800 transition-all cursor-pointer shrink-0"
                                >
                                    <Sparkles :size="10" />
                                    <span>بدائل</span>
                                </button>
                            </div>
                            <div class="flex items-center gap-2 mt-0.5 flex-wrap">
                                <span class="cart-item-sku">{{ item.sku }}</span>
                                <!-- Multi-unit / Blister selector -->
                                <div v-if="item.units && item.units.length > 1" class="flex items-center gap-1">
                                    <button
                                        v-for="u in item.units"
                                        :key="u.id || u.productUnitId"
                                        type="button"
                                        @click="posStore.updateCartItemUnit(index, u)"
                                        class="text-[10px] px-1.5 py-0.5 rounded font-bold transition-all cursor-pointer"
                                        :class="(item.unit === (u.name || u.unitName)) 
                                            ? 'bg-primary-600 text-white shadow-xs' 
                                            : 'bg-surface-200 dark:bg-surface-700 text-surface-700 dark:text-surface-300 hover:bg-surface-300'"
                                        :title="`تغيير الوحدة إلى ${u.name || u.unitName} (${formatCurrency(u.sellingPrice || u.price)})`"
                                    >
                                        {{ u.name || u.unitName }}
                                    </button>
                                </div>
                                <span v-else class="text-[10px] px-1.5 py-0.5 rounded bg-surface-100 dark:bg-surface-800 text-surface-500 font-medium">
                                    {{ item.unit }}
                                </span>
                            </div>

                            <!-- Open Pack Tracking / Auto-Unpack Notice -->
                            <div v-if="item.units?.some(u => (u.name || u.unitName) === item.unit && u.conversionFactor < 1)" class="mt-1">
                                <div v-if="posStore.getProductOpenPack(item.id, item.unit)" class="p-1 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex items-center gap-1 border border-emerald-500/20">
                                    <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
                                    <span>علبة مفتوحة: متبقي {{ posStore.getProductOpenPack(item.id, item.unit).remainingSubUnits }} {{ posStore.getProductOpenPack(item.id, item.unit).subUnitName }} (تشغيلة: {{ posStore.getProductOpenPack(item.id, item.unit).batchNumber }})</span>
                                </div>
                                <div v-else class="p-1 rounded bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[10px] font-medium flex items-center gap-1 border border-sky-500/20">
                                    <span>ℹ️ سيتم فتح علبة جديدة وتتبعها تلقائيًا</span>
                                </div>
                            </div>

                            <!-- Pharmacy Controlled Badges & Prescription Info -->
                            <div v-if="item.controlLevel === 'PrescriptionBound'" class="mt-2 space-y-1">
                                <div v-if="!item.prescriptionId && !item.overrideReason" class="p-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 flex items-center justify-between text-[11px]">
                                    <span class="text-rose-700 dark:text-rose-300 font-bold flex items-center gap-1">
                                        <ShieldAlert :size="12" />
                                        {{ locale === 'ar' ? 'يلزم ربط روشتة أو مراجعتها بالنظر' : 'Rx / Visual check required' }}
                                    </span>
                                    <button
                                        type="button"
                                        @click.stop="openPrescriptionModal(item)"
                                        class="px-2 py-0.5 rounded-md bg-rose-600 hover:bg-rose-700 text-white font-bold transition text-[10px] shadow-xs cursor-pointer"
                                    >
                                        {{ locale === 'ar' ? 'مراجعة / اختيار' : 'Verify / Link' }}
                                    </button>
                                </div>
                                <div v-else-if="item.prescriptionId" class="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex items-center justify-between text-[11px]">
                                    <div class="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300 font-semibold">
                                        <ShieldCheck :size="12" />
                                        <span>{{ locale === 'ar' ? 'روشتة:' : 'Rx:' }} <strong class="font-mono font-bold">{{ item.prescriptionNumber }}</strong></span>
                                        <span class="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">({{ locale === 'ar' ? 'المتبقي:' : 'Rem:' }} {{ item.prescribedRemainingQty }})</span>
                                    </div>
                                    <button
                                        type="button"
                                        @click.stop="openPrescriptionModal(item)"
                                        class="text-[10px] text-emerald-700 dark:text-emerald-300 hover:underline font-bold cursor-pointer"
                                    >
                                        {{ locale === 'ar' ? 'تغيير' : 'Change' }}
                                    </button>
                                </div>
                                <div v-else-if="item.overrideReason || item.isManualPaperPrescription" class="p-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800/60 flex items-center justify-between text-[11px]">
                                    <div class="flex items-center gap-1.5 text-teal-700 dark:text-teal-300 font-semibold truncate">
                                        <Eye :size="12" />
                                        <span>{{ locale === 'ar' ? 'روشتة ورقية معتمدة بالنظر' : 'Paper Rx Verified' }}</span>
                                    </div>
                                    <button
                                        type="button"
                                        @click.stop="openPrescriptionModal(item)"
                                        class="text-[10px] text-teal-700 dark:text-teal-300 hover:underline font-bold cursor-pointer shrink-0"
                                    >
                                        {{ locale === 'ar' ? 'تعديل' : 'Edit' }}
                                    </button>
                                </div>
                                <div v-if="item.prescriptionId && item.prescribedRemainingQty !== undefined && item.qty > item.prescribedRemainingQty" class="p-1 rounded bg-rose-500/10 text-rose-600 dark:text-rose-400 text-[10px] font-bold flex items-center gap-1">
                                    <AlertTriangle :size="11" />
                                    <span>{{ locale === 'ar' ? `الكمية المطلوبة (${item.qty}) تتجاوز رصيد الروشتة (${item.prescribedRemainingQty})!` : `Requested qty (${item.qty}) exceeds Rx balance (${item.prescribedRemainingQty})!` }}</span>
                                </div>
                            </div>

                            <div v-else-if="item.controlLevel === 'GeneralCeiling' && (item.maxDispenseQuantity || item.maxAllowedQuantity) && item.qty > (item.maxDispenseQuantity || item.maxAllowedQuantity)" class="mt-2 space-y-1">
                                <div v-if="!item.overrideReason" class="p-1.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between text-[11px]">
                                    <span class="text-amber-700 dark:text-amber-300 font-bold flex items-center gap-1">
                                        <AlertTriangle :size="12" />
                                        تجاوز سقف الأمان ({{ item.maxDispenseQuantity || item.maxAllowedQuantity }})
                                    </span>
                                    <button
                                        type="button"
                                        @click.stop="openOverrideModal(item)"
                                        class="px-2 py-0.5 rounded-md bg-amber-600 hover:bg-amber-700 text-white font-bold transition text-[10px] shadow-xs cursor-pointer"
                                    >
                                        توثيق المبرر
                                    </button>
                                </div>
                                <div v-else class="p-1.5 rounded-lg bg-amber-50/50 dark:bg-amber-950/30 border border-amber-200/60 text-[11px] text-amber-700 dark:text-amber-300 flex items-center justify-between">
                                    <span class="truncate max-w-[200px]" :title="item.overrideReason">
                                        مبرر التجاوز: {{ item.overrideReason }}
                                    </span>
                                    <button
                                        type="button"
                                        @click.stop="openOverrideModal(item)"
                                        class="text-[10px] text-amber-600 dark:text-amber-400 hover:underline font-bold cursor-pointer"
                                    >
                                        تعديل
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div class="cart-item-qty-controls">
                            <button
                                type="button"
                                class="qty-btn qty-btn-minus"
                                @click.stop="posStore.updateCartQty(item, item.qty - 1)"
                                title="تقليل العدد"
                            >
                                <Minus :size="14" />
                            </button>
                            <input
                                type="number"
                                min="1"
                                step="any"
                                class="qty-input"
                                :value="item.qty"
                                @focus="$event.target.select()"
                                @change="handleQtyInputChange(item, $event)"
                                @keydown.enter="$event.target.blur()"
                                @click.stop
                                title="انقر لتعديل العدد مباشرة"
                            />
                            <button
                                type="button"
                                class="qty-btn qty-btn-plus"
                                @click.stop="posStore.updateCartQty(item, item.qty + 1)"
                                title="زيادة العدد"
                            >
                                <Plus :size="14" />
                            </button>
                        </div>
                        <div class="cart-item-total-col">
                            <template v-if="item.itemDiscount > 0">
                                <span class="cart-item-original">{{ formatCurrency(item.price * item.qty) }}</span>
                                <span class="cart-item-discount-badge">-{{ formatCurrency(item.itemDiscount * item.qty) }}</span>
                                <span class="cart-item-net">{{ formatCurrency((item.price - item.itemDiscount) * item.qty) }}</span>
                            </template>
                            <span v-else class="cart-item-net">{{ formatCurrency(item.price * item.qty) }}</span>
                        </div>
                        <button class="cart-item-remove" @click="posStore.removeFromCart(item.id)" :title="$t('common.delete')">
                            <Trash2 :size="14" />
                        </button>
                    </div>
                </TransitionGroup>
            </div>

            <!-- Summary & Payment -->
            <div class="pos-checkout-section">
                <!-- ═══ Order Type Switcher (Restaurant: صالة / سفري / دليفري) vs (Supermarket/Retail/Pharmacy: بيع مباشر / دليفري) ═══ -->
                <div v-if="isRestaurant" class="grid grid-cols-3 gap-1.5 p-1 bg-surface-100 dark:bg-surface-800/80 rounded-xl mb-3 border border-surface-200 dark:border-surface-700">
                    <button
                        type="button"
                        :class="[
                            'py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer',
                            orderType === 'dine_in'
                                ? 'bg-primary-600 text-white shadow-xs'
                                : 'text-surface-600 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-700'
                        ]"
                        @click="orderType = 'dine_in'"
                    >
                        <span>🍽️ صالة</span>
                    </button>
                    <button
                        type="button"
                        :class="[
                            'py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer',
                            orderType === 'takeaway'
                                ? 'bg-primary-600 text-white shadow-xs'
                                : 'text-surface-600 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-700'
                        ]"
                        @click="orderType = 'takeaway'"
                    >
                        <span>🛍️ سفري</span>
                    </button>
                    <button
                        type="button"
                        :class="[
                            'py-1.5 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1 cursor-pointer',
                            orderType === 'delivery'
                                ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-2 ring-amber-400/30'
                                : 'text-surface-600 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-700'
                        ]"
                        @click="orderType = 'delivery'"
                    >
                        <Bike :size="14" />
                        <span>🛵 دليفري</span>
                    </button>
                </div>

                <!-- Supermarket / Retail / Pharmacy / General Store Mode -->
                <div v-else class="grid grid-cols-2 gap-2 p-1 bg-surface-100 dark:bg-surface-800/80 rounded-xl mb-3 border border-surface-200 dark:border-surface-700">
                    <button
                        type="button"
                        :class="[
                            'py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                            orderType === 'takeaway'
                                ? 'bg-primary-600 text-white shadow-xs font-black'
                                : 'text-surface-600 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-700'
                        ]"
                        @click="orderType = 'takeaway'"
                    >
                        <ShoppingCart :size="14" />
                        <span>🛒 بيع مباشر في المتجر</span>
                    </button>
                    <button
                        type="button"
                        :class="[
                            'py-2 text-xs font-bold rounded-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer',
                            orderType === 'delivery'
                                ? 'bg-amber-500 text-slate-950 font-black shadow-xs ring-2 ring-amber-400/30'
                                : 'text-surface-600 dark:text-surface-400 hover:bg-surface-200 dark:hover:bg-surface-700'
                        ]"
                        @click="orderType = 'delivery'"
                    >
                        <Bike :size="14" />
                        <span>🛵 دليفري وتوصيل منزلي</span>
                    </button>
                </div>

                <!-- Customer Selection Bar (Only for In-Store / Dine-in / Takeaway Orders) -->
                <div v-if="orderType !== 'delivery'" class="customer-select-bar mb-3 p-2.5 rounded-xl border border-surface-200 dark:border-surface-700 bg-surface-50 dark:bg-surface-800/80 space-y-1.5">
                    <div class="flex items-center justify-between">
                        <label class="text-xs font-bold text-surface-700 dark:text-surface-300 flex items-center gap-1.5">
                            <User :size="14" class="text-primary-500" />
                            <span>العميل (كاش / آجل):</span>
                        </label>
                        <div class="flex items-center gap-2">
                            <button
                                type="button"
                                class="text-xs text-indigo-600 dark:text-indigo-400 font-bold hover:underline flex items-center gap-1 cursor-pointer bg-indigo-50 dark:bg-indigo-950/50 px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-800"
                                @click="showCustomerLookupModal = true"
                            >
                                <Search :size="12" />
                                <span>بحث ذكي</span>
                            </button>
                            <button
                                type="button"
                                class="text-xs text-emerald-600 dark:text-emerald-400 font-bold hover:underline flex items-center gap-1 cursor-pointer bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800"
                                @click="openAddCustomer"
                            >
                                <UserPlus :size="12" />
                                <span>+ عميل جديد</span>
                            </button>
                        </div>
                    </div>

                    <div class="flex items-center gap-1.5">
                        <Select
                            v-model="selectedCustomerId"
                            :options="customers"
                            optionLabel="name"
                            optionValue="id"
                            :placeholder="$t('pos.walkInCustomer')"
                            showClear
                            filter
                            fluid
                            size="small"
                            class="w-full text-xs font-bold"
                        />
                    </div>

                    <!-- Customer Info & Balance pill if selected -->
                    <div v-if="selectedCustomer" class="flex flex-wrap items-center justify-between text-[11px] bg-white dark:bg-surface-900 p-2 rounded-lg border border-surface-200 dark:border-surface-700">
                        <span class="font-bold text-surface-800 dark:text-surface-200 flex items-center gap-1">
                            <span>📞 {{ selectedCustomer.phone || 'بدون هاتف' }}</span>
                            <span v-if="selectedCustomer.nationalId" class="text-surface-400">| بطاقة: {{ selectedCustomer.nationalId }}</span>
                        </span>
                        <div class="flex items-center gap-2">
                            <span v-if="selectedCustomer.outstandingBalance > 0 || selectedCustomer.currentBalance > 0" class="text-rose-600 dark:text-rose-400 font-bold">
                                رصيد سابق: {{ formatCurrency(selectedCustomer.outstandingBalance || selectedCustomer.currentBalance) }}
                            </span>
                            <span v-if="selectedCustomer.creditLimit > 0" class="text-slate-500 font-mono text-[10px]">
                                (سقف الآجل: {{ formatCurrency(selectedCustomer.creditLimit) }})
                            </span>
                        </div>
                    </div>
                </div>

                <!-- ══════════════════════════════════════════════
                     DELIVERY SECTION (COMPACT ZERO-SCROLL SMART HUB)
                     ══════════════════════════════════════════════ -->
                <div v-if="orderType === 'delivery'" class="mb-2 p-2 rounded-xl border border-amber-400/80 dark:border-amber-600/70 bg-gradient-to-b from-amber-50/80 to-white dark:from-amber-950/30 dark:to-surface-900 shadow-2xs space-y-1.5">
                    
                    <!-- Case A: Selected Customer State -->
                    <div v-if="selectedCustomer" class="space-y-1.5">
                        <!-- Row 1: Customer header & quick actions -->
                        <div class="flex items-center justify-between gap-1 text-xs">
                            <div class="flex items-center gap-1.5 min-w-0">
                                <span class="font-black text-surface-900 dark:text-surface-100 flex items-center gap-1 truncate">
                                    <User :size="13" class="text-emerald-600 shrink-0" />
                                    {{ selectedCustomer.name }}
                                </span>
                                <span class="text-[10px] font-mono text-surface-500 font-bold shrink-0">📞 {{ selectedCustomer.phone || '—' }}</span>
                                <a
                                    v-if="selectedCustomer.phone"
                                    :href="`https://wa.me/20${selectedCustomer.phone.replace(/^0+/, '')}`"
                                    target="_blank"
                                    class="text-emerald-600 hover:text-emerald-700 text-xs shrink-0"
                                    title="WhatsApp"
                                >
                                    💬
                                </a>
                            </div>
                            <div class="flex items-center gap-1 shrink-0">
                                <button
                                    type="button"
                                    @click="clearDeliveryCustomer"
                                    class="text-[10px] font-bold text-surface-500 hover:text-red-600 bg-surface-100 dark:bg-surface-800 px-1.5 py-0.5 rounded border border-surface-200 dark:border-surface-700 cursor-pointer"
                                    title="تغيير العميل"
                                >
                                    🔄 تغيير
                                </button>
                            </div>
                        </div>

                        <!-- Row 2: Zone & Delivery Fee inline (2 cols) with Smart Lookup -->
                        <div class="grid grid-cols-2 gap-1.5">
                            <div class="flex items-center gap-1 bg-white dark:bg-surface-850 px-1.5 py-1 rounded-lg border border-surface-200 dark:border-surface-700 shadow-2xs">
                                <span class="text-[10px] text-surface-500 shrink-0 font-bold">المنطقة:</span>
                                <select
                                    v-model="deliveryForm.deliveryZoneId"
                                    @change="handleDeliveryZoneChange"
                                    class="w-full bg-transparent text-[11px] font-bold outline-none cursor-pointer text-surface-800 dark:text-surface-200 truncate"
                                >
                                    <option :value="null">-- بدون تحديد --</option>
                                    <option v-for="z in deliveryStore.zones" :key="z.id" :value="z.id">
                                        {{ z.name }} ({{ z.deliveryFee }} ج)
                                    </option>
                                </select>
                                <button
                                    type="button"
                                    @click="showDeliveryZoneLookupModal = true"
                                    class="p-1 text-amber-600 dark:text-amber-400 hover:text-amber-700 hover:bg-amber-100 dark:hover:bg-amber-950/60 rounded-md cursor-pointer shrink-0 transition-colors"
                                    title="دليل وبحث مناطق التوصيل وإضافة مناطق جديدة"
                                >
                                    <Search :size="12" />
                                </button>
                            </div>
                            <div class="flex items-center gap-1 bg-white dark:bg-surface-850 px-1.5 py-1 rounded-lg border border-surface-200 dark:border-surface-700 shadow-2xs">
                                <span class="text-[10px] text-surface-500 shrink-0 font-bold">التوصيل:</span>
                                <input
                                    v-model.number="deliveryForm.deliveryFee"
                                    type="number"
                                    min="0"
                                    class="w-full bg-transparent text-[11px] font-bold text-indigo-600 dark:text-indigo-400 font-mono outline-none"
                                />
                                <span class="text-[9px] text-surface-400 font-bold shrink-0">ج.م</span>
                            </div>
                        </div>

                        <!-- Row 3: Address summary & full details button -->
                        <div
                            @click="showDeliveryDetailsModal = true"
                            class="flex items-center justify-between p-1.5 bg-white/90 dark:bg-surface-850 rounded-lg border border-dashed border-amber-300 dark:border-amber-700 hover:border-amber-500 cursor-pointer transition-all text-[11px] group shadow-2xs"
                        >
                            <div class="flex items-center gap-1.5 min-w-0 flex-1">
                                <MapPin :size="12" class="text-amber-600 shrink-0" />
                                <span class="truncate font-medium text-surface-800 dark:text-surface-200 text-[10px]">
                                    {{ deliveryAddressSummary }}
                                </span>
                            </div>
                            <span class="text-[9px] font-bold text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-900/60 group-hover:bg-amber-500 group-hover:text-slate-950 px-1.5 py-0.5 rounded transition-colors shrink-0 flex items-center gap-0.5">
                                <span>✏️ تفاصيل العنوان / الكابتن</span>
                            </span>
                        </div>
                    </div>

                    <!-- Case B: No Customer Selected State (Instant Search & Inline Switch) -->
                    <div v-else class="space-y-1.5">
                        <div class="flex items-center gap-1">
                            <div class="relative flex-1">
                                <Search :size="12" class="absolute start-2 top-1/2 -translate-y-1/2 text-surface-400" />
                                <input
                                    v-model="deliverySearchQuery"
                                    type="text"
                                    placeholder="بحث برقم الهاتف أو الاسم أو العنوان..."
                                    @keydown.enter.prevent="handleDeliveryPhoneSearch"
                                    class="w-full ps-7 pe-6 py-1 bg-white dark:bg-surface-900 border border-surface-300 dark:border-surface-600 rounded-lg text-xs font-bold focus:outline-none focus:ring-1 focus:ring-amber-500"
                                />
                                <button
                                    v-if="deliverySearchQuery"
                                    type="button"
                                    @click="deliverySearchQuery = ''"
                                    class="absolute end-1.5 top-1/2 -translate-y-1/2 text-surface-400 p-0.5 cursor-pointer"
                                >
                                    <X :size="10" />
                                </button>
                            </div>
                            <button
                                type="button"
                                @click="showDeliveryDetailsModal = true; deliveryCustomerTab = 'new'"
                                class="px-2 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] rounded-lg shrink-0 flex items-center gap-1 cursor-pointer shadow-2xs"
                                title="تسجيل عميل جديد مباشرة"
                            >
                                <UserPlus :size="11" />
                                <span>+ عميل جديد</span>
                            </button>
                        </div>

                        <!-- Live Matched Dropdown List when typing -->
                        <div v-if="deliverySearchQuery.trim() && deliveryMatchedCustomers.length > 0" class="max-h-32 overflow-y-auto space-y-1 p-1 bg-white dark:bg-surface-900 rounded-lg border border-amber-200 dark:border-amber-800 shadow-md">
                            <div
                                v-for="c in deliveryMatchedCustomers"
                                :key="c.id"
                                @click="selectDeliveryCustomer(c); deliverySearchQuery = ''"
                                class="px-2 py-1 hover:bg-amber-50 dark:hover:bg-amber-950/40 rounded flex items-center justify-between text-[11px] cursor-pointer"
                            >
                                <span class="font-bold text-surface-800 dark:text-surface-200 truncate">{{ c.name }}</span>
                                <span class="font-mono text-[10px] text-surface-500 shrink-0">📞 {{ c.phone }}</span>
                            </div>
                        </div>

                        <div v-else-if="deliverySearchQuery.trim()" class="p-1.5 bg-amber-100/50 dark:bg-amber-950/30 rounded text-center text-[10px] text-amber-900 dark:text-amber-200 flex items-center justify-between">
                            <span>لم يتم العثور على عميل</span>
                            <button
                                type="button"
                                @click="switchToNewCustomerFromSearch(); showDeliveryDetailsModal = true"
                                class="text-emerald-700 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
                            >
                                تسجيل كعميل جديد 👈
                            </button>
                        </div>
                    </div>
                </div>

                <div class="checkout-summary">
                    <div class="summary-row">
                        <span class="summary-label">{{ $t('common.subtotal') }}</span>
                        <span class="summary-value">{{ formatCurrency(posStore.cartSubtotal) }}</span>
                    </div>
                    <div class="summary-row" v-if="posStore.cartItemDiscountTotal > 0">
                        <span class="summary-label discount-label">{{ $t('common.discount') }}</span>
                        <span class="summary-value discount-value">-{{ formatCurrency(posStore.cartItemDiscountTotal) }}</span>
                    </div>
                    <div class="summary-row">
                        <span class="summary-label">{{ $t('common.tax') }} ({{ (posStore.taxRate * 100).toFixed(0) }}%)</span>
                        <span class="summary-value">{{ formatCurrency(posStore.cartTax) }}</span>
                    </div>
                    <div class="summary-row" v-if="orderType === 'delivery'">
                        <span class="summary-label text-indigo-600 dark:text-indigo-400 font-bold flex items-center gap-1">
                            <Bike :size="13" />
                            <span>رسوم التوصيل</span>
                        </span>
                        <span class="summary-value text-indigo-600 dark:text-indigo-400 font-bold">+{{ formatCurrency(deliveryForm.deliveryFee || 0) }}</span>
                    </div>
                    <div class="summary-divider"></div>
                    <div class="summary-row total-row">
                        <span class="summary-label total-label">{{ $t('common.total') }}</span>
                        <span class="summary-value total-value">{{ formatCurrency(effectiveOrderTotal) }}</span>
                    </div>
                </div>

                <div class="checkout-actions">
                    <!-- Pharmacy Hard Gate Block Warning Banner -->
                    <div v-if="hasBlockingPharmacyIssues" class="mb-2 p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800/80 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2 animate-pulse">
                        <ShieldAlert :size="16" class="shrink-0 text-rose-600 dark:text-rose-400" />
                        <span class="font-bold">الدفع معطل: يوجد أصناف خاضعة للرقابة المشددة تتطلب ربط روشتة سارية برصيد كافٍ.</span>
                    </div>

                    <!-- Direct Payment Methods Row -->
                    <div class="pay-row pay-row-direct">
                        <button
                            v-for="pm in directPaymentMethods"
                            :key="pm.code"
                            class="pay-btn"
                            :class="{
                                'pay-cash': pm.code.toLowerCase() === 'cash',
                                'pay-card': pm.code.toLowerCase() === 'card',
                                'pay-transfer': pm.code.toLowerCase() === 'banktransfer' || pm.code.toLowerCase() === 'bank_transfer'
                            }"
                            :disabled="posStore.cart.length === 0 || posStore.loading || !posStore.isShiftOpen || hasBlockingPharmacyIssues"
                            @click="handleCheckout(pm.code)"
                            :title="hasBlockingPharmacyIssues ? 'يجب استيفاء شروط الروشتة للأدوية المقيدة' : pm.name"
                        >
                            <Banknote v-if="pm.code.toLowerCase() === 'cash'" :size="20" />
                            <CreditCard v-else-if="pm.code.toLowerCase() === 'card'" :size="20" />
                            <ArrowRightLeft v-else :size="20" />
                            <span class="pay-btn-label">{{ getShortLabel(pm) }}</span>
                        </button>
                    </div>
                    <!-- Credit / On-Account Row -->
                    <div v-if="hasCreditMethod" class="pay-row pay-row-credit">
                        <button
                            v-for="pm in creditPaymentMethods"
                            :key="pm.code"
                            class="pay-btn pay-credit"
                            :disabled="posStore.cart.length === 0 || posStore.loading || !posStore.isShiftOpen || !selectedCustomerId || hasBlockingPharmacyIssues"
                            @click="handleCheckout(pm.code)"
                            :title="!selectedCustomerId ? $t('pos.customer') : (hasBlockingPharmacyIssues ? 'يجب استيفاء شروط الروشتة للأدوية المقيدة' : pm.name)"
                        >
                            <Wallet :size="18" />
                            <span class="pay-btn-label">{{ getShortLabel(pm) }}</span>
                            <span v-if="!selectedCustomerId" class="pay-credit-lock">🔒</span>
                        </button>
                    </div>
                    <div v-if="hasCreditMethod && !selectedCustomerId" class="credit-hint">
                        <span>⚠ {{ $t('pos.receivableCredit') }}</span>
                    </div>
                </div>

                <div v-if="!posStore.isShiftOpen" class="shift-warning">
                    <AlertTriangle :size="16" />
                    <span>{{ $t('shifts.openShift') }}</span>
                </div>
            </div>
        </div>

        <!-- ═══ RIGHT PANEL: Mode Toggle + Content ═══ -->
        <div class="pos-catalog-panel" :class="{ 'mobile-hidden': isMobilePos && mobileActiveTab !== 'catalog' }">
            <!-- Mode Toggle (Segmented Control) -->
            <div class="pos-mode-bar">
                <div class="mode-segmented">
                    <div class="mode-slider" :class="{ 'mode-slider-returns': posMode === 'returns' }"></div>
                    <button
                        class="mode-btn"
                        :class="{ 'mode-active': posMode === 'sell' }"
                        @click="posMode = 'sell'"
                    >
                        <ShoppingCart :size="16" />
                        <span>{{ $t('pos.title') }}</span>
                    </button>
                    <button
                        class="mode-btn"
                        :class="{ 'mode-active': posMode === 'returns' }"
                        @click="posMode = 'returns'"
                    >
                        <RotateCcw :size="16" />
                        <span>{{ $t('returns.title') }}</span>
                    </button>
                </div>
            </div>


            <!-- ═══ SELL MODE ═══ -->
            <template v-if="posMode === 'sell'">
                <!-- Unified Search & Scan Topbar -->
                <div class="pos-search-bar flex items-center gap-2">
                    <form @submit.prevent="handleScan" class="search-group flex-1">
                        <div class="search-field" style="width: 100%;">
                            <Search :size="16" class="search-icon" />
                            <InputText
                                ref="barcodeInputRef"
                                v-model="searchQuery"
                                :placeholder="$t('pos.scanBarcode')"
                                autocomplete="off"
                                size="small"
                                fluid
                                class="search-input"
                            />
                        </div>
                    </form>
                    <button
                        type="button"
                        @click="openQuickShortage()"
                        class="px-3 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-bold flex items-center gap-1.5 transition-all shrink-0 cursor-pointer shadow-xs"
                        :title="locale === 'ar' ? 'تسجيل صنف ناقص في كشكول النواقص' : 'Record Shortage (Want Book)'"
                    >
                        <BookOpen :size="14" />
                        <span class="hidden sm:inline">{{ locale === 'ar' ? 'كشكول النواقص' : 'Want Book' }}</span>
                    </button>
                </div>

                <div class="pos-main-catalog-container flex-1 min-h-0 flex flex-col">
                    <!-- ═══ 1. CATEGORY GRID VIEW (Initial Default View) ═══ -->
                    <div v-if="!selectedCategory && !searchQuery.trim()" key="category-grid" class="pos-category-selection-view">
                        <div class="category-view-header">
                            <div class="category-view-title flex items-center gap-2">
                                <LayoutGrid :size="20" class="text-primary-500" />
                                <h3 class="font-extrabold text-base text-surface-800 dark:text-surface-100">{{ $t('products.categories') }}</h3>
                                <span class="category-count-badge font-mono">{{ categoryCards.length }}</span>
                            </div>
                            <p class="text-xs text-surface-500">{{ $t('pos.quickProducts') }}</p>
                        </div>

                        <div class="category-grid">
                            <div
                                v-for="(cat, idx) in categoryCards"
                                :key="cat.name"
                                class="cat-card cursor-pointer"
                                :style="{ '--cat-accent': getCategoryStyle(idx, cat.isAll).iconColor }"
                                @click="selectedCategory = cat.name"
                            >
                                <div class="cat-card-header" :style="{ background: getCategoryStyle(idx, cat.isAll).gradient }">
                                    <div class="cat-card-icon-wrap">
                                        <LayoutGrid v-if="cat.isAll" :size="26" />
                                        <Package v-else :size="26" />
                                    </div>
                                </div>
                                <div class="cat-card-body">
                                    <h4 class="cat-card-title">{{ cat.name }}</h4>
                                    <div class="cat-card-meta">
                                        <span class="cat-card-count font-mono">{{ cat.count }} {{ locale === 'ar' ? 'منتج' : 'products' }}</span>
                                        <span class="cat-card-arrow">
                                            <ChevronLeft :size="14" />
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- ═══ 2. PRODUCT GRID VIEW (When Category or Search Selected) ═══ -->
                    <div v-else key="product-grid" class="pos-products-view flex flex-col flex-1 min-h-0">
                        <!-- Navigation Bar (Back button, Breadcrumb & Quick Filter) -->
                        <div class="product-view-nav flex items-center justify-between gap-3 px-4 py-2 bg-surface-0 dark:bg-surface-900 border-b border-surface-200 dark:border-surface-800 flex-shrink-0">
                            <div class="flex items-center gap-3">
                                <button
                                    class="back-to-cats-btn flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-extrabold text-xs bg-primary-50 dark:bg-primary-950/60 hover:bg-primary-100 dark:hover:bg-primary-900/80 text-primary-700 dark:text-primary-300 border border-primary-200 dark:border-primary-800 transition-all cursor-pointer shadow-sm"
                                    @click="selectedCategory = null; searchQuery = ''"
                                    :title="locale === 'ar' ? 'العودة لجميع الفئات' : 'Back to Categories'"
                                >
                                    <ArrowRight :size="16" />
                                    <span>{{ locale === 'ar' ? 'العودة للفئات' : 'Categories' }}</span>
                                </button>

                                <div class="breadcrumb flex items-center gap-1.5 text-xs font-semibold text-surface-500">
                                    <span class="cursor-pointer hover:text-primary-600 dark:hover:text-primary-400" @click="selectedCategory = null; searchQuery = ''">{{ $t('products.categories') }}</span>
                                    <ChevronLeft :size="13" class="text-surface-400" />
                                    <span class="font-extrabold text-surface-900 dark:text-surface-100 bg-surface-100 dark:bg-surface-800 px-2 py-0.5 rounded text-xs border border-surface-200 dark:border-surface-700">
                                        {{ searchQuery.trim() ? (locale === 'ar' ? 'نتائج البحث' : 'Search Results') : selectedCategory }}
                                    </span>
                                </div>
                            </div>

                            <!-- Quick Cat Filter Pills -->
                            <div class="categories-scroll-inline flex items-center gap-1.5 overflow-x-auto max-w-[50%]">
                                <button
                                    v-for="cat in categories"
                                    :key="cat"
                                    class="cat-pill-sm cursor-pointer"
                                    :class="{ active: selectedCategory === cat }"
                                    @click="selectedCategory = cat"
                                >
                                    {{ cat }}
                                </button>
                            </div>
                        </div>

                        <!-- Products Grid Wrap -->
                        <div class="pos-grid-wrap flex-1 overflow-y-auto p-3">
                            <div v-if="filteredProducts.length === 0" class="pos-empty-state py-12 flex flex-col items-center justify-center text-surface-400 gap-2">
                                <Package :size="48" class="empty-icon text-surface-300 dark:text-surface-600" />
                                <span class="font-bold text-sm">{{ locale === 'ar' ? 'لا توجد منتجات مطابقة في هذا التصنيف' : 'No matching products found' }}</span>
                                <button
                                    v-if="selectedCategory !== 'الكل' && selectedCategory !== 'All'"
                                    @click="selectedCategory = locale === 'ar' ? 'الكل' : 'All'"
                                    class="mt-2 text-xs text-primary-600 dark:text-primary-400 font-bold hover:underline cursor-pointer"
                                >
                                    {{ locale === 'ar' ? 'عرض كل المنتجات' : 'View All Products' }}
                                </button>
                            </div>
                            <div v-else class="product-grid">
                                <div
                                    v-for="prod in filteredProducts"
                                    :key="prod.id"
                                    class="p-card cursor-pointer"
                                    :class="{
                                        'p-card-disabled': prod.isActive === false || getShelfStock(prod.id) === 0 || !posStore.isShiftOpen,
                                        'p-card-oos': getShelfStock(prod.id) === 0 || prod.isActive === false,
                                        'shake': shakingCardId === prod.id
                                    }"
                                    @click="handleProductClick(prod)"
                                >
                                    <div class="p-card-cat-strip">
                                        <span>{{ prod.category || 'عام' }}</span>
                                    </div>
                                    <div v-if="prod.imageUrl" class="p-card-img-wrap">
                                        <img :src="getProductImageUrl(prod.imageUrl)" :alt="prod.name" class="p-card-img" @error="(e) => { e.target.parentElement.style.display = 'none'; }" />
                                    </div>
                                    <div class="p-card-body">
                                        <h4 class="p-card-name">{{ prod.name }}</h4>
                                        <span class="p-card-sku">{{ prod.sku }}</span>
                                    </div>
                                    <div class="p-card-footer">
                                        <div class="flex flex-col flex-1 min-w-0">
                                            <span class="p-card-price">{{ formatCurrency(prod.price) }}</span>
                                            <!-- Multi-unit Quick Badges for selling fractional units / blisters -->
                                            <div v-if="prod.units && prod.units.length > 1" class="flex items-center gap-1 mt-1 flex-wrap" @click.stop>
                                                <button
                                                    v-for="u in prod.units"
                                                    :key="u.id"
                                                    type="button"
                                                    @click="posStore.addToCart(prod, u)"
                                                    class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-surface-100 hover:bg-primary-50 hover:text-primary-700 dark:bg-surface-800 dark:hover:bg-primary-950 text-surface-700 dark:text-surface-300 border border-surface-200 dark:border-surface-700 transition-all cursor-pointer shadow-2xs"
                                                    :title="`إضافة وحدة ${u.name || u.unitName} (${formatCurrency(u.sellingPrice || u.price)})`"
                                                >
                                                    + {{ u.name || u.unitName }} ({{ formatCurrency(u.sellingPrice || u.price) }})
                                                </button>
                                            </div>
                                            <!-- Open Pack Indicator Badge -->
                                            <div v-if="getProductOpenPack(prod.id)" class="mt-1 flex items-center gap-1 text-[9px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded border border-emerald-200 dark:border-emerald-800/60 w-fit">
                                                <span class="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                                                <span>علبة مفتوحة: باقي {{ getProductOpenPack(prod.id).remainingSubUnits }} {{ getProductOpenPack(prod.id).subUnitName }}</span>
                                            </div>
                                        </div>
                                        <span class="p-card-stock self-start" :class="prod.isActive === false ? 'stock-danger' : getStockClass(getShelfStock(prod.id))">
                                            {{ prod.isActive === false ? 'غير نشط' : (getShelfStock(prod.id) > 0 ? getShelfStock(prod.id) : 'نفذ') }}
                                        </span>
                                    </div>
                                    <div v-if="prod.isActive === false" class="p-card-oos-overlay" style="background: rgba(239, 68, 68, 0.15);">
                                        <span style="background: #ef4444; color: white;">غير نشط</span>
                                    </div>
                                    <div v-else-if="getShelfStock(prod.id) === 0" class="p-card-oos-overlay flex flex-col items-center justify-center gap-2 p-2">
                                        <span class="text-xs font-bold">نفذ المخزون</span>
                                        <button
                                            v-if="posStore.hasFeature?.('prescriptions') || isPharmacy"
                                            type="button"
                                            @click.stop="openSubstitutesModal(prod)"
                                            class="px-2.5 py-1 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-md flex items-center gap-1 cursor-pointer transition-all active:scale-95 z-20"
                                        >
                                            <Sparkles :size="12" />
                                            <span>البدائل والمثائل</span>
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </template>

            <!-- ═══ RETURNS MODE ═══ -->
            <template v-else>
                <div class="pos-search-bar">
                    <div class="search-field" style="flex:1">
                        <Search :size="16" class="search-icon" />
                        <InputText
                            v-model="orderSearchQuery"
                            placeholder="ابحث برقم الفاتورة أو الكاشير..."
                            autocomplete="off"
                            size="small"
                            fluid
                            class="search-input"
                        />
                    </div>
                </div>

                <div class="returns-wrap">
                    <Transition name="fade" mode="out-in">
                        <div v-if="filteredSaleOrders.length === 0" class="pos-empty-state">
                            <Receipt :size="48" class="empty-icon" />
                            <span>لا توجد فواتير بيع مسجلة</span>
                        </div>
                        <TransitionGroup v-else name="grid" tag="div" class="returns-grid">
                            <div
                                v-for="order in filteredSaleOrders"
                                :key="order.id"
                                class="return-card"
                                @click="openReturnDialog(order)"
                            >
                                <div class="return-card-header">
                                    <div class="return-card-id">
                                        <Receipt :size="14" />
                                        <span>{{ order.orderNumber }}</span>
                                    </div>
                                    <span class="return-card-date">{{ formatDate(order.date) }}</span>
                                </div>
                                <div class="return-card-items">
                                    <span
                                        v-for="(item, idx) in order.items.slice(0, 3)"
                                        :key="idx"
                                        class="return-item-chip"
                                    >
                                        {{ item.name }} × {{ item.qty }}
                                    </span>
                                    <span v-if="order.items.length > 3" class="return-item-chip more">
                                        +{{ order.items.length - 3 }}
                                    </span>
                                </div>
                                <div class="return-card-footer">
                                    <span class="return-card-cashier">{{ order.cashier || '—' }}</span>
                                    <span class="return-card-total">{{ formatCurrency(order.total) }}</span>
                                </div>
                                <div class="return-card-action">
                                    <RotateCcw :size="13" />
                                    <span>اختيار أصناف للإرجاع</span>
                                </div>
                            </div>
                        </TransitionGroup>
                    </Transition>
                </div>
            </template>

            <!-- Mobile Floating Cart Summary Bar -->
            <div
                v-if="isMobilePos && posStore.cart.length > 0"
                class="pos-floating-cart-bar"
                @click="mobileActiveTab = 'cart'"
            >
                <div class="flex items-center gap-2.5">
                    <div class="floating-cart-icon-circle">
                        <ShoppingCart :size="18" />
                        <span class="floating-cart-badge">{{ posStore.cartItemCount }}</span>
                    </div>
                    <div class="flex flex-col text-right">
                        <span class="text-[10px] text-white/80 font-medium leading-none">الإجمالي</span>
                        <span class="text-sm font-extrabold text-white leading-tight font-mono">{{ formatCurrency(posStore.cartTotal) }}</span>
                    </div>
                </div>
                <div class="floating-cart-action-btn">
                    <span>عرض السلة والدفع</span>
                    <ChevronLeft :size="16" />
                </div>
            </div>
        </div>

        <!-- ═══ RETURN DIALOG ═══ -->
        <Dialog
            v-model:visible="showReturnDialog"
            :header="locale === 'ar' ? 'معالجة مرتجع الفاتورة' : 'Process Sales Return'"
            :style="{ width: '95vw', maxWidth: '560px' }"
            modal
            dismissableMask
        >
            <div class="return-dialog-content" v-if="selectedOrder">
                <div class="return-dialog-order-info flex items-center justify-between">
                    <div class="flex items-center gap-2">
                        <Receipt :size="16" class="text-primary-500" />
                        <span>{{ locale === 'ar' ? 'فاتورة رقم:' : 'Invoice #:' }} <strong class="font-mono text-surface-900 dark:text-surface-50">{{ selectedOrder.orderNumber }}</strong></span>
                        <span class="return-dialog-order-date font-mono">{{ formatDate(selectedOrder.date) }}</span>
                    </div>
                    <div class="flex items-center gap-1.5">
                        <button
                            type="button"
                            class="px-2.5 py-1 text-xs font-bold rounded-lg bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900/80 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800 transition-all cursor-pointer"
                            @click="selectAllReturns"
                            :title="locale === 'ar' ? 'تحديد كل الأصناف والكميات المتاحة للإرجاع' : 'Select all returnable items'"
                        >
                            {{ locale === 'ar' ? 'تحديد الكل' : 'Select All' }}
                        </button>
                        <button
                            type="button"
                            class="px-2.5 py-1 text-xs font-bold rounded-lg bg-surface-100 hover:bg-surface-200 dark:bg-surface-800 dark:hover:bg-surface-700 text-surface-700 dark:text-surface-300 border border-surface-300 dark:border-surface-700 transition-all cursor-pointer"
                            @click="clearAllReturns"
                            :title="locale === 'ar' ? 'تصفير الكميات' : 'Clear'"
                        >
                            {{ locale === 'ar' ? 'تصفير' : 'Clear' }}
                        </button>
                    </div>
                </div>

                <!-- Guidance Note for Stock Routing -->
                <div class="px-3 py-2 rounded-lg bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2 mb-2">
                    <Info :size="14" class="flex-shrink-0 text-amber-600" />
                    <span>{{ locale === 'ar' ? 'حدد الكميات المسترجعة. بعد تأكيد المرتجع، يمكنك توجيه البضاعة (للرف للبيع الفوري، أو المستودع، أو التالف) من شاشة المرتجعات.' : 'Specify refund qty per item. After confirming, you can route stock to Shelf, Warehouse, or Damaged via the Returns screen.' }}</span>
                </div>

                <div class="return-dialog-items">
                    <div
                        v-for="(item, idx) in returnItems"
                        :key="idx"
                        class="return-dialog-item"
                        :class="{ 'opacity-60': item.maxReturnable <= 0 }"
                    >
                        <div class="return-dialog-item-info flex-1">
                            <div class="flex items-center gap-2">
                                <span class="return-dialog-item-name font-bold">{{ item.name }}</span>
                                <Tag v-if="item.maxReturnable <= 0" :value="locale === 'ar' ? 'مسترجع بالكامل' : 'Fully Returned'" severity="danger" size="small" />
                                <Tag v-else-if="item.returnedQty > 0" :value="(locale === 'ar' ? 'مرتجع: ' : 'Returned: ') + item.returnedQty" severity="warn" size="small" />
                            </div>
                            <span class="return-dialog-item-meta text-xs">
                                {{ locale === 'ar' ? 'السعر:' : 'Price:' }} {{ formatCurrency(item.price) }} · {{ locale === 'ar' ? 'المتاح للإرجاع:' : 'Returnable:' }} <strong class="text-emerald-600 dark:text-emerald-400 font-bold font-mono">{{ item.maxReturnable }}</strong> ({{ locale === 'ar' ? `من أصل ${item.qty}` : `of ${item.qty}` }})
                            </span>
                        </div>
                        <div class="return-dialog-item-qty">
                            <label class="return-qty-label">{{ locale === 'ar' ? 'المستردة' : 'Refund Qty' }}</label>
                            <InputNumber
                                v-if="item.maxReturnable > 0"
                                v-model="item.returnQty"
                                :min="0"
                                :max="item.maxReturnable"
                                fluid
                                showButtons
                                buttonLayout="horizontal"
                                :inputStyle="{ width: '3.5rem', textAlign: 'center' }"
                            />
                            <span v-else class="text-xs text-red-500 font-bold block text-center">{{ locale === 'ar' ? 'غير متاح' : 'Unavailable' }}</span>
                        </div>
                    </div>
                </div>

                <div class="return-dialog-summary mt-2" v-if="totalReturnQuantity > 0">
                    <div class="flex justify-between items-center w-full">
                        <span>{{ locale === 'ar' ? 'إجمالي الأصناف المرتجعة:' : 'Total Returned Items:' }} <strong class="text-primary-600 font-bold font-mono">{{ totalReturnQuantity }}</strong></span>
                        <span>{{ locale === 'ar' ? 'إجمالي القيمة المستردة:' : 'Total Refund Amount:' }} <strong class="return-dialog-summary-total font-mono text-base font-extrabold text-amber-600 dark:text-amber-400">{{ formatCurrency(returnDialogTotal) }}</strong></span>
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="flex gap-2 justify-end w-full">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showReturnDialog = false" />
                    <Button
                        :label="locale === 'ar' ? 'تأكيد المرتجع' : 'Confirm Return'"
                        severity="warn"
                        @click="handleReturn"
                        :loading="posStore.loading"
                        :disabled="totalReturnQuantity <= 0"
                    />
                </div>
            </template>
        </Dialog>

        <!-- ═══ UNIFIED SMART CUSTOMER LOOKUP MODAL ═══ -->
        <Dialog
            v-model:visible="showCustomerLookupModal"
            :header="locale === 'ar' ? '🔍 دليل وبحث العملاء الشامل (كاش / آجل / دليفري)' : 'Customer Directory & Lookup'"
            :style="{ width: '95vw', maxWidth: '680px' }"
            modal
            dismissableMask
        >
            <div class="flex flex-col gap-3 py-2">
                <!-- Search Bar & Action -->
                <div class="flex items-center gap-2">
                    <div class="relative flex-1">
                        <InputText
                            v-model="customerLookupSearch"
                            :placeholder="locale === 'ar' ? 'ابحث بالاسم، رقم الهاتف، الرقم القومي، أو العنوان...' : 'Search by name, phone, national ID, address...'"
                            fluid
                            size="small"
                            autofocus
                        />
                        <button
                            v-if="customerLookupSearch"
                            type="button"
                            @click="customerLookupSearch = ''"
                            class="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
                        >
                            ✕
                        </button>
                    </div>
                    <Button
                        :label="locale === 'ar' ? '+ عميل جديد' : '+ New Customer'"
                        severity="success"
                        size="small"
                        @click="openAddCustomer"
                    >
                        <template #icon><UserPlus :size="14" class="me-1" /></template>
                    </Button>
                </div>

                <!-- Customers List -->
                <div class="max-h-[380px] overflow-y-auto space-y-2 border border-surface-200 dark:border-surface-700 rounded-xl p-2 bg-surface-50/50 dark:bg-surface-900/50">
                    <div
                        v-if="filteredCustomers.length === 0"
                        class="text-center py-8 text-surface-400 text-xs space-y-2"
                    >
                        <div>لا توجد نتائج مطابقة لبحثك "{{ customerLookupSearch }}"</div>
                        <Button
                            :label="locale === 'ar' ? 'إضافة عميل جديد بهذا الاسم' : 'Add new customer'"
                            size="small"
                            severity="primary"
                            outlined
                            @click="openAddCustomer"
                        />
                    </div>

                    <div
                        v-for="c in filteredCustomers"
                        :key="c.id"
                        class="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 hover:border-indigo-400 hover:shadow-sm transition-all gap-2"
                    >
                        <div class="flex flex-col gap-0.5 flex-1 min-w-0">
                            <div class="flex items-center gap-2">
                                <span class="font-bold text-sm text-surface-900 dark:text-surface-100 truncate">{{ c.name }}</span>
                                <span v-if="selectedCustomerId === c.id" class="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                                    المحدد حالياً
                                </span>
                            </div>
                            <div class="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-surface-500">
                                <span v-if="c.phone" class="font-mono">📞 {{ c.phone }}</span>
                                <span v-if="c.nationalId" class="font-mono">🪪 {{ c.nationalId }}</span>
                                <span v-if="c.address" class="truncate max-w-[200px]">📍 {{ c.address }}</span>
                            </div>
                        </div>

                        <!-- Financial / Credit stats -->
                        <div class="flex items-center gap-3 shrink-0">
                            <div class="text-left hidden sm:flex flex-col text-xs">
                                <span v-if="c.currentBalance !== undefined" :class="c.currentBalance > 0 ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-emerald-600 dark:text-emerald-400 font-bold'">
                                    رصيد: {{ formatCurrency(c.currentBalance) }}
                                </span>
                                <span v-if="c.creditLimit > 0" class="text-[10px] text-surface-400 font-mono">
                                    سقف: {{ formatCurrency(c.creditLimit) }}
                                </span>
                            </div>

                            <Button
                                :label="locale === 'ar' ? 'اختيار' : 'Select'"
                                size="small"
                                :severity="selectedCustomerId === c.id ? 'secondary' : 'primary'"
                                @click="selectCustomerFromLookup(c)"
                            />
                        </div>
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="flex justify-between items-center w-full">
                    <span class="text-xs text-surface-400 font-medium">إجمالي العملاء: {{ customers.length }}</span>
                    <Button :label="$t('common.close')" text severity="secondary" @click="showCustomerLookupModal = false" />
                </div>
            </template>
        </Dialog>

        <!-- ═══ ENHANCED ADD CUSTOMER DIALOG ═══ -->
        <Dialog
            v-model:visible="showAddCustomerDialog"
            :header="locale === 'ar' ? 'إضافة وتعديل بيانات عميل شامل (كاش / آجل / دليفري)' : 'Add Comprehensive Customer'"
            :style="{ width: '95vw', maxWidth: '520px' }"
            modal
            dismissableMask
        >
            <div class="flex flex-col gap-3 py-2">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div class="flex flex-col gap-1">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'اسم العميل' : 'Customer Name' }} <span class="text-red-500">*</span></label>
                        <InputText v-model="newCustomerForm.name" :placeholder="locale === 'ar' ? 'أدخل اسم العميل' : 'Enter customer name'" fluid size="small" />
                    </div>
                    <div class="flex flex-col gap-1">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'رقم الهاتف' : 'Phone Number' }}</label>
                        <InputText v-model="newCustomerForm.phone" placeholder="01xxxxxxxxx" fluid size="small" class="font-mono" />
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div class="flex flex-col gap-1">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'الرقم القومي / الهوية' : 'National ID' }}</label>
                        <InputText v-model="newCustomerForm.nationalId" placeholder="14 رقم" fluid size="small" class="font-mono" />
                    </div>
                    <div class="flex flex-col gap-1">
                        <label class="font-bold text-xs">{{ locale === 'ar' ? 'سقف الائتمان / الآجل (ج.م)' : 'Credit Limit' }}</label>
                        <InputText v-model.number="newCustomerForm.creditLimit" type="number" min="0" placeholder="0.00" fluid size="small" class="font-mono" />
                    </div>
                </div>

                <!-- Debt Allowance Toggle -->
                <div class="flex items-center justify-between p-2.5 bg-surface-50 dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded-lg">
                    <div class="text-xs">
                        <span class="font-bold block">{{ locale === 'ar' ? 'السماح بالبيع الآجل للعميل' : 'Allow Credit Sales' }}</span>
                        <span class="text-[11px] text-surface-500">{{ locale === 'ar' ? 'يمكن للعميل الشراء بالآجل أو تسجيل مديونيات' : 'Customer can buy on credit' }}</span>
                    </div>
                    <input type="checkbox" v-model="newCustomerForm.isDebtAllowed" class="w-4 h-4 rounded text-primary cursor-pointer" />
                </div>

                <!-- Address & Delivery Zone -->
                <div class="p-3 bg-surface-50 dark:bg-surface-900/60 border border-surface-200 dark:border-surface-700 rounded-xl space-y-2">
                    <div class="text-xs font-bold text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                        <MapPin :size="13" />
                        <span>بيانات العنوان ومنطقة التوصيل (خاص بالدليفري)</span>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                            <label class="text-[11px] font-bold text-surface-600 dark:text-surface-300 block mb-0.5">الشارع / العنوان</label>
                            <InputText v-model="newCustomerForm.streetAddress" placeholder="اسم الشارع والمنطقة..." fluid size="small" />
                        </div>
                        <div>
                            <label class="text-[11px] font-bold text-surface-600 dark:text-surface-300 block mb-0.5">منطقة التوصيل</label>
                            <select
                                v-model="newCustomerForm.deliveryZoneId"
                                class="w-full px-2 py-1.5 bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded-lg text-xs font-bold"
                            >
                                <option :value="null">-- بدون تحديد منطقة --</option>
                                <option v-for="z in deliveryStore.zones" :key="z.id" :value="z.id">
                                    {{ z.name }} ({{ z.deliveryFee }} ج.م)
                                </option>
                            </select>
                        </div>
                    </div>

                    <div class="grid grid-cols-3 gap-2">
                        <div>
                            <label class="text-[10px] text-surface-500 block mb-0.5">رقم/اسم العمارة</label>
                            <InputText v-model="newCustomerForm.buildingNumber" placeholder="عمارة..." fluid size="small" />
                        </div>
                        <div>
                            <label class="text-[10px] text-surface-500 block mb-0.5">الدور / الطابق</label>
                            <InputText v-model="newCustomerForm.floor" placeholder="الدور..." fluid size="small" />
                        </div>
                        <div>
                            <label class="text-[10px] text-surface-500 block mb-0.5">رقم الشقة</label>
                            <InputText v-model="newCustomerForm.apartmentNumber" placeholder="شقة..." fluid size="small" />
                        </div>
                    </div>

                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                            <label class="text-[10px] text-surface-500 block mb-0.5">علامة مميزة قريبة</label>
                            <InputText v-model="newCustomerForm.landmark" placeholder="بجوار مدرسة، مسجد..." fluid size="small" />
                        </div>
                        <div>
                            <label class="text-[10px] text-surface-500 block mb-0.5">تعليمات خاصة للدليفري</label>
                            <InputText v-model="newCustomerForm.deliveryNotes" placeholder="رن الجرس، ترك عند الباب..." fluid size="small" />
                        </div>
                    </div>
                </div>

                <div class="flex flex-col gap-1">
                    <label class="font-bold text-xs">{{ locale === 'ar' ? 'ملاحظات عامة' : 'General Notes' }}</label>
                    <InputText v-model="newCustomerForm.notes" :placeholder="locale === 'ar' ? 'أي ملاحظات إضافية عن العميل...' : 'Any additional notes'" fluid size="small" />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2 w-full">
                    <Button :label="$t('common.cancel')" outlined severity="secondary" @click="showAddCustomerDialog = false" />
                    <Button :label="locale === 'ar' ? 'حفظ العميل' : 'Save Customer'" severity="primary" @click="handleCreateCustomer" :disabled="!newCustomerForm.name.trim()" />
                </div>
            </template>
        </Dialog>

        <!-- Thermal Receipt Modal -->
        <Dialog
            v-model:visible="showReceiptModal"
            :header="locale === 'ar' ? 'إيصال فاتورة البيع' : 'Sales Receipt'"
            :style="{ width: '95vw', maxWidth: '420px' }"
            modal
            dismissableMask
        >
            <div class="receipt-printable-area" v-if="completedOrder">
                <!-- Receipt Header -->
                <div class="receipt-header">
                    <h2 class="receipt-store-name">{{ posStore.settings.storeName || (locale === 'ar' ? 'نقطة البيع' : 'POS System') }}</h2>
                    <p class="receipt-subtitle">{{ locale === 'ar' ? 'فاتورة بيع إلكترونية مبسطة' : 'Simplified Electronic Sales Receipt' }}</p>
                    <div class="receipt-meta-grid">
                        <div class="meta-item">
                            <span class="meta-label">{{ locale === 'ar' ? 'رقم الفاتورة:' : 'Invoice #:' }}</span>
                            <span class="meta-val font-mono font-bold">{{ completedOrder.orderNumber }}</span>
                        </div>
                        <div class="meta-item">
                            <span class="meta-label">{{ locale === 'ar' ? 'التاريخ:' : 'Date:' }}</span>
                            <span class="meta-val font-mono">{{ formatDate(completedOrder.date) }}</span>
                        </div>
                    </div>
                </div>

                <div class="receipt-divider"></div>

                <!-- Receipt Items Table -->
                <table class="receipt-items-table">
                    <thead>
                        <tr>
                            <th class="col-item">{{ locale === 'ar' ? 'الصنف' : 'Item' }}</th>
                            <th class="col-qty">{{ locale === 'ar' ? 'الكمية' : 'Qty' }}</th>
                            <th class="col-price">{{ locale === 'ar' ? 'السعر' : 'Price' }}</th>
                            <th class="col-total">{{ locale === 'ar' ? 'الإجمالي' : 'Total' }}</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="item in completedOrder.items" :key="item.id">
                            <td class="col-item">
                                <span class="item-name">{{ item.name }}</span>
                            </td>
                            <td class="col-qty font-mono">{{ item.qty }}</td>
                            <td class="col-price font-mono">{{ (item.price || 0).toFixed(2) }}</td>
                            <td class="col-total font-mono font-bold">{{ (item.total || 0).toFixed(2) }}</td>
                        </tr>
                    </tbody>
                </table>

                <div class="receipt-divider"></div>

                <!-- Receipt Financial Summary -->
                <div class="receipt-summary-box">
                    <div class="summary-line">
                        <span>{{ locale === 'ar' ? 'المجموع الفرعي:' : 'Subtotal:' }}</span>
                        <span class="font-mono">{{ formatCurrency(completedOrder.subtotal) }}</span>
                    </div>
                    <div class="summary-line text-red-600" v-if="completedOrder.discount > 0">
                        <span>{{ locale === 'ar' ? 'الخصم:' : 'Discount:' }}</span>
                        <span class="font-mono">-{{ formatCurrency(completedOrder.discount) }}</span>
                    </div>
                    <div class="summary-line" v-if="completedOrder.tax > 0">
                        <span>{{ locale === 'ar' ? 'الضريبة:' : 'Tax:' }}</span>
                        <span class="font-mono">{{ formatCurrency(completedOrder.tax) }}</span>
                    </div>
                    <div class="receipt-divider my-1"></div>
                    <div class="summary-line grand-total">
                        <span>{{ locale === 'ar' ? 'الإجمالي الكلي:' : 'Total Amount:' }}</span>
                        <span class="grand-total-val font-mono">{{ formatCurrency(completedOrder.total) }}</span>
                    </div>
                </div>

                <div class="receipt-divider"></div>

                <!-- Payment Info & Footer -->
                <div class="receipt-footer">
                    <div class="payment-badge-wrap">
                        <span class="payment-label">{{ locale === 'ar' ? 'طريقة الدفع:' : 'Payment Method:' }}</span>
                        <span class="payment-badge">{{ getPaymentMethodLabel(completedOrder.paymentMethod, completedOrder) }}</span>
                    </div>
                    <p class="receipt-thanks">{{ locale === 'ar' ? 'شكراً لزيارتكم ونتطلع لخدمتكم دائماً!' : 'Thank you for your business!' }}</p>
                </div>
            </div>
            <template #footer>
                <div class="flex gap-2 justify-between w-full no-print">
                    <Button :label="$t('common.close')" outlined severity="secondary" @click="showReceiptModal = false" class="flex-1" />
                    <Button :label="locale === 'ar' ? 'طباعة الفاتورة' : 'Print Receipt'" severity="primary" @click="printReceipt" class="flex-1">
                        <template #icon><Printer :size="16" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- Pharmacy Drug Substitutes & Equivalents Modal -->
        <DrugSubstitutesModal
            :is-open="showSubstitutesModal"
            :target-drug="selectedDrugForSubstitutes"
            @close="showSubstitutesModal = false"
        />

        <!-- Prescription Selection Modal (Hard Gate & Manual Visual Verification) -->
        <PrescriptionSelectModal
            :is-open="showPrescriptionModal"
            :item="selectedItemForPrescription"
            :customer-id="selectedCustomerId"
            :customer-name="selectedCustomerName"
            @select="handlePrescriptionSelected"
            @close="showPrescriptionModal = false"
        />

        <!-- Override Reason Modal (General Safety Ceiling) -->
        <OverrideReasonModal
            :is-open="showOverrideModal"
            :item="selectedItemForOverride"
            @confirm="handleOverrideConfirmed"
            @close="showOverrideModal = false"
        />

        <!-- Quick Shortage (Want Book) Modal -->
        <div v-if="showQuickShortageModal" class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div class="bg-white dark:bg-slate-800 rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl border border-slate-200 dark:border-slate-700">
                <div class="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-3">
                    <div class="flex items-center gap-2">
                        <div class="p-2 bg-amber-50 text-amber-600 rounded-xl">
                            <BookOpen :size="18" />
                        </div>
                        <div>
                            <h3 class="text-sm font-bold text-slate-900 dark:text-white">{{ locale === 'ar' ? 'تسجيل صنف في كشكول النواقص' : 'Record in Shortages Book' }}</h3>
                            <p class="text-[11px] text-slate-400">{{ locale === 'ar' ? 'تسجيل سريع دون مقاطعة جلسة البيع الحالية' : 'Quick entry without interrupting sale' }}</p>
                        </div>
                    </div>
                    <button @click="showQuickShortageModal = false" class="p-1 text-slate-400 hover:text-slate-600 rounded-lg cursor-pointer">
                        <X :size="18" />
                    </button>
                </div>

                <div class="space-y-3">
                    <div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{{ locale === 'ar' ? 'الصنف المطلوب *' : 'Requested Item *' }}</label>
                        <Select
                            v-model="quickShortageForm.productId"
                            :options="posStore.allProducts"
                            optionLabel="name"
                            optionValue="id"
                            filter
                            fluid
                            :placeholder="locale === 'ar' ? 'اختر الصنف من الكتالوج...' : 'Select item from catalog...'"
                        />
                    </div>

                    <div class="grid grid-cols-2 gap-2">
                        <div>
                            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{{ locale === 'ar' ? 'الكمية المطلوبة *' : 'Quantity *' }}</label>
                            <input v-model.number="quickShortageForm.quantityRequested" type="number" min="1" class="w-full px-3 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none font-mono" />
                        </div>
                        <div>
                            <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{{ locale === 'ar' ? 'درجة الأولوية' : 'Priority' }}</label>
                            <Select
                                v-model="quickShortageForm.priority"
                                :options="[
                                    { label: locale === 'ar' ? 'عادي' : 'Normal', value: 'Normal' },
                                    { label: locale === 'ar' ? 'عاجل جداً' : 'Urgent', value: 'Urgent' },
                                    { label: locale === 'ar' ? 'منخفض' : 'Low', value: 'Low' }
                                ]"
                                optionLabel="label"
                                optionValue="value"
                                fluid
                                :placeholder="locale === 'ar' ? 'درجة الأولوية' : 'Priority'"
                            />
                        </div>
                    </div>

                    <div class="border-t border-slate-100 dark:border-slate-700 pt-2 space-y-2">
                        <div class="text-[11px] font-bold text-slate-700 dark:text-slate-300">{{ locale === 'ar' ? 'بيانات العميل (اختياري)' : 'Customer Details (Optional)' }}</div>
                        <div class="grid grid-cols-2 gap-2">
                            <input v-model="quickShortageForm.customerName" type="text" :placeholder="locale === 'ar' ? 'اسم العميل' : 'Customer Name'" class="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none" />
                            <input v-model="quickShortageForm.customerPhone" type="text" :placeholder="locale === 'ar' ? 'رقم الهاتف' : 'Phone Number'" class="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none font-mono" />
                        </div>
                        <label class="flex items-center gap-1.5 text-[11px] text-slate-600 dark:text-slate-400 cursor-pointer">
                            <input v-model="quickShortageForm.notifyCustomerOnArrival" type="checkbox" class="w-3.5 h-3.5 rounded text-amber-600" />
                            <span>{{ locale === 'ar' ? 'إبلاغ العميل هاتفياً عند الاستلام' : 'Notify customer upon arrival' }}</span>
                        </label>
                    </div>

                    <div>
                        <label class="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{{ locale === 'ar' ? 'ملاحظات إضافية' : 'Additional Notes' }}</label>
                        <input v-model="quickShortageForm.notes" type="text" :placeholder="locale === 'ar' ? 'مثال: مطلوب لروشتة عاجلة...' : 'e.g. Urgent prescription...'" class="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs outline-none" />
                    </div>
                </div>

                <div class="flex justify-end gap-2 border-t border-slate-100 dark:border-slate-700 pt-3">
                    <button @click="showQuickShortageModal = false" class="px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">{{ locale === 'ar' ? 'إلغاء' : 'Cancel' }}</button>
                    <button @click="handleSaveQuickShortage" :disabled="isSavingQuickShortage" class="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs cursor-pointer disabled:opacity-50">{{ locale === 'ar' ? 'قيد في النواقص' : 'Save to Shortages' }}</button>
                </div>
            </div>
        </div>

        <!-- ═══ PARK / HOLD CART CONFIRMATION MODAL ═══ -->
        <Dialog
            v-model:visible="showParkConfirmModal"
            :header="locale === 'ar' ? 'تعليق سلة المبيعات (Hold Invoice)' : 'Park / Hold Cart'"
            :style="{ width: '92vw', maxWidth: '440px' }"
            modal
            dismissableMask
        >
            <div class="flex flex-col gap-4 py-2">
                <div class="p-3 bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 rounded-xl text-xs text-indigo-900 dark:text-indigo-200 flex items-center gap-2.5">
                    <PauseCircle :size="20" class="text-indigo-600 shrink-0" />
                    <span>{{ locale === 'ar' ? `سيتم تجميد السلة الحالية بالكامل (${posStore.cartItemCount} أصناف بإجمالي ${formatCurrency(posStore.cartTotal)}) لخدمة زبون آخر.` : `Current cart will be held (${posStore.cartItemCount} items, total ${formatCurrency(posStore.cartTotal)}) to serve another customer.` }}</span>
                </div>

                <div class="flex flex-col gap-1.5">
                    <label class="font-bold text-xs text-surface-700 dark:text-surface-300">{{ locale === 'ar' ? 'سبب التعليق أو ملاحظة سريعة (اختياري)' : 'Hold Reason / Note (Optional)' }}</label>
                    <InputText v-model="parkReason" :placeholder="locale === 'ar' ? 'مثال: الزبون ذهب لإحضار النقود...' : 'e.g. Customer getting cash...'" fluid size="small" @keyup.enter="handleConfirmPark" />
                </div>
            </div>
            <template #footer>
                <div class="flex justify-end gap-2 w-full">
                    <Button :label="$t('common.cancel')" text severity="secondary" @click="showParkConfirmModal = false" />
                    <Button :label="locale === 'ar' ? 'تأكيد تعليق السلة' : 'Confirm Hold Cart'" severity="primary" @click="handleConfirmPark" :loading="isParkingOrder">
                        <template #icon><PauseCircle :size="16" class="me-1" /></template>
                    </Button>
                </div>
            </template>
        </Dialog>

        <!-- ═══ PARKED / HELD INVOICES LIST MODAL ═══ -->
        <Dialog
            v-model:visible="showParkedOrdersModal"
            :header="locale === 'ar' ? 'فواتير البيع المعلّقة (Parked Invoices)' : 'Parked Invoices'"
            :style="{ width: '95vw', maxWidth: '720px' }"
            modal
            dismissableMask
        >
            <div class="flex flex-col gap-3 py-1">
                <div class="flex items-center justify-between text-xs text-surface-500 pb-2 border-b border-surface-200 dark:border-surface-800">
                    <span>{{ locale === 'ar' ? 'قائمة الفواتير المحفوظة مؤقتاً بالفرع (مشتركة لكافة الكاشيرية)' : 'Held carts saved for this branch (shared across cashiers)' }}</span>
                    <Button :label="locale === 'ar' ? 'تحديث' : 'Refresh'" text size="small" @click="parkedOrderStore.fetchParkedOrders" :loading="parkedOrderStore.loading">
                        <template #icon><RotateCcw :size="13" class="me-1" /></template>
                    </Button>
                </div>

                <div v-if="parkedOrderStore.loading" class="p-8 text-center text-surface-400 font-bold">
                    {{ locale === 'ar' ? 'جاري تحميل الفواتير المعلّقة...' : 'Loading held invoices...' }}
                </div>

                <div v-else-if="parkedOrderStore.parkedOrders.length === 0" class="py-10 text-center flex flex-col items-center justify-center gap-2">
                    <PauseCircle :size="36" class="text-surface-300 dark:text-surface-700" />
                    <span class="font-bold text-sm text-surface-600 dark:text-surface-400">{{ locale === 'ar' ? 'لا توجد فواتير معلّقة حالياً' : 'No parked invoices found' }}</span>
                    <span class="text-xs text-surface-400">{{ locale === 'ar' ? 'يمكنك تعليق أي سلة نشطة بالضغط على زر "تعليق" في رأس السلة.' : 'You can park any active cart by clicking "Hold" in cart header.' }}</span>
                </div>

                <div v-else class="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[55vh] overflow-y-auto p-1">
                    <div 
                        v-for="po in parkedOrderStore.parkedOrders" 
                        :key="po.id"
                        class="p-3.5 rounded-2xl bg-surface-50 dark:bg-surface-900 border border-surface-200 dark:border-surface-800 flex flex-col justify-between gap-3 hover:border-primary-400 transition-all shadow-xs"
                    >
                        <div class="flex items-start justify-between">
                            <div class="flex items-center gap-2">
                                <span class="px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 font-mono font-black text-xs">
                                    {{ po.parkNumber }}
                                </span>
                                <span class="text-xs font-bold text-surface-900 dark:text-surface-100">
                                    {{ po.customerName || (locale === 'ar' ? 'عميل نقدي' : 'Cash Customer') }}
                                </span>
                            </div>
                            <span class="text-[10px] font-mono text-surface-400 flex items-center gap-1">
                                <Clock :size="11" />
                                {{ formatDate(po.createdAtUtc) }}
                            </span>
                        </div>

                        <div class="text-xs text-surface-600 dark:text-surface-400 bg-surface-100 dark:bg-surface-950/50 p-2 rounded-xl">
                            <div class="flex justify-between items-center mb-1">
                                <span>{{ locale === 'ar' ? 'الكاشير:' : 'Cashier:' }} <strong class="text-surface-900 dark:text-surface-200">{{ po.userName }}</strong></span>
                                <span>{{ locale === 'ar' ? 'الأصناف:' : 'Items:' }} <strong class="text-primary-600 font-mono font-bold">{{ po.totalItemsCount }}</strong></span>
                            </div>
                            <div v-if="po.holdReason" class="text-[11px] text-surface-500 truncate">
                                📝 {{ po.holdReason }}
                            </div>
                        </div>

                        <div class="flex items-center justify-between pt-1 border-t border-surface-200 dark:border-surface-800/60">
                            <span class="font-extrabold text-sm text-emerald-600 dark:text-emerald-400 font-mono">
                                {{ formatCurrency(po.totalAmount) }}
                            </span>
                            <div class="flex items-center gap-1.5">
                                <Button 
                                    icon="pi pi-trash" 
                                    text 
                                    severity="danger" 
                                    size="small" 
                                    @click="handleDeleteParked(po)" 
                                    :title="locale === 'ar' ? 'حذف الفاتورة المعلّقة' : 'Delete parked invoice'"
                                >
                                    <template #icon><Trash2 :size="14" /></template>
                                </Button>
                                <Button 
                                    :label="locale === 'ar' ? 'استئناف' : 'Resume'" 
                                    size="small" 
                                    severity="primary" 
                                    @click="handleResumeParked(po)"
                                >
                                    <template #icon><PlayCircle :size="14" class="me-1" /></template>
                                </Button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </Dialog>

        <!-- ═══ COMPREHENSIVE DELIVERY & ADDRESS DETAILS MODAL ═══ -->
        <Dialog
            v-model:visible="showDeliveryDetailsModal"
            :header="locale === 'ar' ? 'بيانات التوصيل والعنوان التفصيلي والكابتن' : 'Delivery & Detailed Address Hub'"
            :style="{ width: '95vw', maxWidth: '540px' }"
            modal
            dismissableMask
        >
            <div class="space-y-3 py-1">
                <!-- Customer Quick Details / New Customer Inputs -->
                <div class="p-3 bg-surface-50 dark:bg-surface-900 rounded-xl border border-surface-200 dark:border-surface-700 space-y-2">
                    <div class="text-xs font-bold text-surface-800 dark:text-surface-200 flex items-center gap-1.5">
                        <User :size="14" class="text-primary-500" />
                        <span>بيانات العميل المستلم</span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                            <label class="text-[11px] font-bold text-surface-600 dark:text-surface-300 block mb-0.5">اسم العميل *</label>
                            <input
                                v-model="deliveryForm.customerName"
                                type="text"
                                placeholder="اسم العميل..."
                                class="w-full px-2.5 py-1.5 bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded-lg text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary-500"
                            />
                        </div>
                        <div>
                            <label class="text-[11px] font-bold text-surface-600 dark:text-surface-300 block mb-0.5">رقم الهاتف *</label>
                            <input
                                v-model="deliveryForm.customerPhone"
                                type="text"
                                placeholder="01xxxxxxxxx"
                                class="w-full px-2.5 py-1.5 bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded-lg text-xs font-mono font-bold focus:outline-none focus:ring-1 focus:ring-primary-500"
                            />
                        </div>
                    </div>
                </div>

                <!-- Zone & Fee with Lookup -->
                <div class="grid grid-cols-2 gap-2">
                    <div>
                        <div class="flex items-center justify-between mb-0.5">
                            <label class="text-[11px] font-bold text-surface-600 dark:text-surface-300">منطقة التوصيل</label>
                            <button
                                type="button"
                                @click="showDeliveryZoneLookupModal = true"
                                class="text-[10px] text-amber-600 dark:text-amber-400 hover:underline font-bold flex items-center gap-0.5 cursor-pointer"
                            >
                                <Search :size="11" />
                                <span>دليل وبحث المناطق</span>
                            </button>
                        </div>
                        <select
                            v-model="deliveryForm.deliveryZoneId"
                            @change="handleDeliveryZoneChange"
                            class="w-full px-2.5 py-1.5 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary-500"
                        >
                            <option :value="null">-- بدون تحديد منطقة --</option>
                            <option v-for="z in deliveryStore.zones" :key="z.id" :value="z.id">
                                {{ z.name }} ({{ z.deliveryFee }} ج.م)
                            </option>
                        </select>
                    </div>
                    <div>
                        <label class="text-[11px] font-bold text-surface-600 dark:text-surface-300 block mb-0.5">رسوم التوصيل (ج.م)</label>
                        <input
                            v-model.number="deliveryForm.deliveryFee"
                            type="number"
                            min="0"
                            class="w-full px-2.5 py-1.5 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg text-xs font-bold text-indigo-600 font-mono focus:outline-none focus:ring-1 focus:ring-primary-500"
                        />
                    </div>
                </div>

                <!-- Address Breakdown -->
                <div class="p-3 bg-surface-50 dark:bg-surface-900 rounded-xl border border-surface-200 dark:border-surface-700 space-y-2">
                    <div class="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                        <MapPin :size="14" class="text-amber-600" />
                        <span>تفاصيل العنوان الدقيقة</span>
                    </div>
                    <div>
                        <label class="text-[10px] font-bold text-surface-500 block mb-0.5">اسم الشارع / الحي *</label>
                        <input
                            v-model="deliveryForm.streetAddress"
                            type="text"
                            placeholder="الشارع، الحي، المنطقة..."
                            class="w-full px-2.5 py-1.5 bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-primary-500"
                        />
                    </div>
                    <div class="grid grid-cols-3 gap-2">
                        <div>
                            <label class="text-[10px] font-bold text-surface-500 block mb-0.5">عمارة / مبنى</label>
                            <input v-model="deliveryForm.buildingNumber" type="text" placeholder="عمارة..." class="w-full px-2 py-1 bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded text-xs" />
                        </div>
                        <div>
                            <label class="text-[10px] font-bold text-surface-500 block mb-0.5">الدور / الطابق</label>
                            <input v-model="deliveryForm.floor" type="text" placeholder="الدور..." class="w-full px-2 py-1 bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded text-xs" />
                        </div>
                        <div>
                            <label class="text-[10px] font-bold text-surface-500 block mb-0.5">رقم الشقة</label>
                            <input v-model="deliveryForm.apartmentNumber" type="text" placeholder="شقة..." class="w-full px-2 py-1 bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded text-xs" />
                        </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                            <label class="text-[10px] font-bold text-surface-500 block mb-0.5">علامة مميزة</label>
                            <input v-model="deliveryForm.landmark" type="text" placeholder="بجوار مسجد، مدرسة..." class="w-full px-2 py-1 bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded text-xs" />
                        </div>
                        <div>
                            <label class="text-[10px] font-bold text-surface-500 block mb-0.5">تعليمات خاصة للطيار</label>
                            <input v-model="deliveryForm.deliveryInstructions" type="text" placeholder="ملاحظات التسليم..." class="w-full px-2 py-1 bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded text-xs" />
                        </div>
                    </div>
                </div>

                <!-- Driver & Cash Change -->
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                        <label class="text-[11px] font-bold text-surface-600 dark:text-surface-300 block mb-0.5">تعيين كابتن التوصيل (اختياري)</label>
                        <select
                            v-model="deliveryForm.deliveryDriverId"
                            class="w-full px-2.5 py-1.5 bg-white dark:bg-surface-800 border border-surface-200 dark:border-surface-700 rounded-lg text-xs font-bold focus:outline-none focus:ring-1 focus:ring-primary-500"
                        >
                            <option :value="null">-- الإرسال لاحقاً من الرادار --</option>
                            <option v-for="d in deliveryStore.drivers" :key="d.id" :value="d.id">
                                {{ d.name }} ({{ d.statusName }})
                            </option>
                        </select>
                    </div>
                    <div class="p-2 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-2">
                        <div class="flex-1">
                            <label class="text-[10px] font-bold text-amber-950 dark:text-amber-200 block mb-0.5">ورقة دفع العميل</label>
                            <input
                                v-model.number="deliveryForm.customerBillAmount"
                                type="number"
                                min="0"
                                placeholder="مثال: 500"
                                class="w-full px-2 py-0.5 bg-white dark:bg-surface-900 border border-amber-300 dark:border-amber-700 rounded text-xs font-mono font-bold"
                            />
                        </div>
                        <div class="text-end">
                            <span class="text-[9px] text-amber-800 dark:text-amber-300 font-bold block">الفكة المطلوبة:</span>
                            <span class="font-mono text-xs font-black text-amber-700 dark:text-amber-300">
                                {{ changeDueForDelivery > 0 ? formatCurrency(changeDueForDelivery) : 'لا توجد فكة' }}
                            </span>
                        </div>
                    </div>
                </div>

                <!-- Auto-save as customer -->
                <div v-if="!selectedCustomerId" class="flex items-center gap-2 p-2 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg">
                    <input type="checkbox" v-model="autoSaveNewCustomer" class="w-4 h-4 rounded text-emerald-600 cursor-pointer" />
                    <span class="text-xs font-bold text-emerald-900 dark:text-emerald-200">
                        حفظ هذا العميل وعنوانه كعميل دائم في قاعدة البيانات
                    </span>
                </div>
            </div>
            <template #footer>
                <div class="flex justify-between items-center w-full">
                    <Button :label="$t('common.close')" text severity="secondary" @click="showDeliveryDetailsModal = false" />
                    <Button label="حفظ وتأكيد البيانات ✔️" severity="primary" @click="showDeliveryDetailsModal = false" />
                </div>
            </template>
        </Dialog>

        <!-- ═══ SMART DELIVERY ZONE LOOKUP & QUICK ADD MODAL ═══ -->
        <Dialog
            v-model:visible="showDeliveryZoneLookupModal"
            :header="locale === 'ar' ? '🗺️ دليل وبحث مناطق التوصيل والرسوم' : 'Delivery Zones Directory & Lookup'"
            :style="{ width: '95vw', maxWidth: '640px' }"
            modal
            dismissableMask
        >
            <div class="flex flex-col gap-3 py-1">
                <!-- Search & Add Action Header -->
                <div class="flex items-center gap-2">
                    <div class="relative flex-1">
                        <Search :size="14" class="absolute start-3 top-1/2 -translate-y-1/2 text-surface-400" />
                        <InputText
                            v-model="zoneLookupSearch"
                            :placeholder="locale === 'ar' ? 'ابحث باسم المنطقة أو قيمة التوصيل أو الأحياء المغطاة...' : 'Search by zone name, fee, coverage...'"
                            fluid
                            size="small"
                            class="ps-9 font-bold"
                            autofocus
                        />
                        <button
                            v-if="zoneLookupSearch"
                            type="button"
                            @click="zoneLookupSearch = ''"
                            class="absolute end-2.5 top-1/2 -translate-y-1/2 text-surface-400 hover:text-surface-600 text-xs p-0.5 cursor-pointer"
                        >
                            ✕
                        </button>
                    </div>
                    <Button
                        :label="showAddZoneQuickForm ? (locale === 'ar' ? 'إغلاق' : 'Close') : (locale === 'ar' ? '+ منطقة جديدة' : '+ New Zone')"
                        :severity="showAddZoneQuickForm ? 'secondary' : 'success'"
                        size="small"
                        @click="showAddZoneQuickForm = !showAddZoneQuickForm; if (showAddZoneQuickForm) openAddZoneForm()"
                    >
                        <template #icon>
                            <Plus v-if="!showAddZoneQuickForm" :size="14" class="me-1" />
                            <X v-else :size="14" class="me-1" />
                        </template>
                    </Button>
                </div>

                <!-- Quick Inline Zone Creation / Editing Form -->
                <div v-if="showAddZoneQuickForm" class="p-3 bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-700/80 rounded-xl space-y-2.5">
                    <div class="text-xs font-black text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
                        <span class="flex items-center gap-1">
                            <Pencil v-if="editingZoneId" :size="13" class="text-amber-600" />
                            <Plus v-else :size="13" class="text-emerald-600" />
                            <span>{{ editingZoneId ? 'تعديل بيانات منطقة التوصيل' : 'إضافة منطقة توصيل جديدة وحفظها فوراً' }}</span>
                        </span>
                        <span class="text-[10px] text-emerald-700 dark:text-emerald-300">
                            {{ editingZoneId ? 'تعديل الرسوم والوقت والاسم' : 'ستكون متاحة فوراً لهذا الطلب وللمستقبل' }}
                        </span>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div class="sm:col-span-2">
                            <label class="text-[11px] font-bold text-surface-700 dark:text-surface-300 block mb-0.5">اسم المنطقة / الحي *</label>
                            <input
                                v-model="quickZoneForm.name"
                                type="text"
                                placeholder="مثال: المعادي - دجلة"
                                class="w-full px-2.5 py-1.5 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg text-xs font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                        </div>
                        <div>
                            <label class="text-[11px] font-bold text-surface-700 dark:text-surface-300 block mb-0.5">رسوم التوصيل (ج.م) *</label>
                            <input
                                v-model.number="quickZoneForm.deliveryFee"
                                type="number"
                                min="0"
                                class="w-full px-2.5 py-1.5 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg text-xs font-bold text-indigo-600 font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                        </div>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                            <label class="text-[11px] font-bold text-surface-700 dark:text-surface-300 block mb-0.5">الوقت التقديري (بالدقائق)</label>
                            <input
                                v-model.number="quickZoneForm.estimatedTimeMinutes"
                                type="number"
                                min="5"
                                placeholder="مثال: 30"
                                class="w-full px-2.5 py-1.5 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                        </div>
                        <div class="sm:col-span-2">
                            <label class="text-[11px] font-bold text-surface-700 dark:text-surface-300 block mb-0.5">ملاحظات / نطاق التغطية (اختياري)</label>
                            <input
                                v-model="quickZoneForm.description"
                                type="text"
                                placeholder="مثال: تشمل شوارع 9 و10 وميدان الحرية..."
                                class="w-full px-2.5 py-1.5 bg-white dark:bg-surface-900 border border-surface-200 dark:border-surface-700 rounded-lg text-xs focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                        </div>
                    </div>
                    <div class="flex justify-end gap-2 pt-1 border-t border-emerald-200/60 dark:border-emerald-800/60">
                        <Button label="إلغاء" text size="small" severity="secondary" @click="showAddZoneQuickForm = false; editingZoneId = null" />
                        <Button
                            :label="editingZoneId ? 'تحديث وحفظ التعديلات ✔️' : 'حفظ واختيار هذه المنطقة ✔️'"
                            size="small"
                            severity="success"
                            :loading="isSavingZone"
                            @click="handleSaveQuickZone"
                        />
                    </div>
                </div>

                <!-- Zones Directory Cards List -->
                <div class="max-h-[380px] overflow-y-auto space-y-2 border border-surface-200 dark:border-surface-700 rounded-xl p-2 bg-surface-50/50 dark:bg-surface-900/50">
                    <!-- Empty State -->
                    <div v-if="filteredDeliveryZones.length === 0" class="text-center py-8 text-surface-400 text-xs space-y-2">
                        <MapPin :size="32" class="mx-auto text-surface-300 dark:text-surface-600 opacity-60" />
                        <div>لا توجد مناطق توصيل مطابقة لـ "{{ zoneLookupSearch }}"</div>
                        <Button
                            :label="locale === 'ar' ? '+ إضافة هذه المنطقة الآن' : '+ Add this zone now'"
                            size="small"
                            severity="primary"
                            outlined
                            @click="openAddZoneForm"
                        />
                    </div>

                    <!-- Zones Grid -->
                    <div
                        v-for="z in filteredDeliveryZones"
                        :key="z.id"
                        class="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-surface-850 border border-surface-200 dark:border-surface-700 hover:border-amber-400 hover:shadow-xs transition-all gap-3"
                        :class="{ 'ring-2 ring-amber-400/80 bg-amber-50/30 dark:bg-amber-950/20': deliveryForm.deliveryZoneId === z.id }"
                    >
                        <div class="flex flex-col gap-0.5 flex-1 min-w-0">
                            <div class="flex items-center gap-2 flex-wrap">
                                <span class="font-bold text-sm text-surface-900 dark:text-surface-100 flex items-center gap-1">
                                    <MapPin :size="14" class="text-amber-600 shrink-0" />
                                    {{ z.name }}
                                </span>
                                <span v-if="deliveryForm.deliveryZoneId === z.id" class="px-2 py-0.5 text-[10px] font-bold rounded-full bg-amber-500 text-slate-950">
                                    المحددة حالياً ✔️
                                </span>
                            </div>
                            <div class="flex items-center gap-3 text-xs text-surface-500 mt-0.5 flex-wrap">
                                <span class="flex items-center gap-1 font-mono text-[11px] text-indigo-600 dark:text-indigo-400 font-bold bg-indigo-50 dark:bg-indigo-950/60 px-1.5 py-0.5 rounded">
                                    💰 {{ formatCurrency(z.deliveryFee) }}
                                </span>
                                <span v-if="z.estimatedTimeMinutes" class="flex items-center gap-1 font-mono text-[11px] text-surface-600 dark:text-surface-400">
                                    <Clock :size="11" class="text-surface-400" />
                                    {{ z.estimatedTimeMinutes }} دقيقة
                                </span>
                                <span v-if="z.description" class="text-surface-400 text-[11px] truncate max-w-[200px]">
                                    {{ z.description }}
                                </span>
                            </div>
                        </div>

                        <div class="flex items-center gap-1.5 shrink-0">
                            <!-- Edit Button -->
                            <button
                                type="button"
                                @click.stop="openEditZoneForm(z)"
                                class="p-1.5 rounded-lg text-surface-500 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-surface-800 transition-colors cursor-pointer border border-transparent hover:border-amber-200 dark:hover:border-amber-800"
                                title="تعديل بيانات المنطقة والرسوم"
                            >
                                <Pencil :size="14" />
                            </button>

                            <!-- Delete Button -->
                            <button
                                type="button"
                                @click.stop="handleDeleteZone(z)"
                                class="p-1.5 rounded-lg text-surface-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-surface-800 transition-colors cursor-pointer border border-transparent hover:border-rose-200 dark:hover:border-rose-800"
                                title="حذف منطقة التوصيل"
                            >
                                <Trash2 :size="14" />
                            </button>

                            <!-- Select Button -->
                            <Button
                                :label="deliveryForm.deliveryZoneId === z.id ? (locale === 'ar' ? 'مختارة' : 'Selected') : (locale === 'ar' ? 'اختيار' : 'Select')"
                                size="small"
                                :severity="deliveryForm.deliveryZoneId === z.id ? 'secondary' : 'primary'"
                                @click="selectZoneFromLookup(z)"
                            />
                        </div>
                    </div>
                </div>
            </div>
            <template #footer>
                <div class="flex justify-between items-center w-full">
                    <span class="text-xs text-surface-400 font-medium">إجمالي مناطق التوصيل: {{ deliveryStore.zones.length }}</span>
                    <Button :label="$t('common.close')" text severity="secondary" @click="showDeliveryZoneLookupModal = false" />
                </div>
            </template>
        </Dialog>
    </div>
</template>

<style scoped>
/* ══════════════════════════════════════════════
   POS CONTAINER
   ══════════════════════════════════════════════ */
.pos-container {
    display: flex;
    height: calc(100vh - 3.5rem);
    overflow: hidden;
    background: var(--p-surface-50);
}

.dark .pos-container {
    background: var(--p-surface-950);
}

/* ══════════════════════════════════════════════
   LEFT PANEL — CART
   ══════════════════════════════════════════════ */
.pos-cart-panel {
    width: clamp(360px, 28vw, 480px);
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    background: var(--p-surface-0);
    border-inline-end: 1px solid var(--p-surface-200);
    box-shadow: 4px 0 24px -8px rgba(0, 0, 0, 0.06);
    z-index: 2;
}

.dark .pos-cart-panel {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: 4px 0 24px -8px rgba(0, 0, 0, 0.3);
}

/* ── Cart Header ── */
.pos-cart-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1rem 1.25rem;
    background: linear-gradient(135deg, var(--p-primary-500), var(--p-primary-600));
    flex-shrink: 0;
}

.cart-header-left {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.cart-icon-wrap {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 0.75rem;
    background: rgba(255, 255, 255, 0.2);
    backdrop-filter: blur(8px);
    color: white;
}

.cart-header-info {
    display: flex;
    flex-direction: column;
}

.cart-header-title {
    font-size: 1rem;
    font-weight: 800;
    color: white;
    margin: 0;
    line-height: 1.2;
}

.cart-header-count {
    font-size: 0.75rem;
    font-weight: 600;
    color: rgba(255, 255, 255, 0.8);
}

.cart-header-count.empty {
    opacity: 0.6;
}

.cart-header-actions {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.pos-help-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 30px;
    height: 30px;
    border-radius: 50%;
    border: 1px solid rgba(255, 255, 255, 0.35);
    background: rgba(255, 255, 255, 0.15);
    backdrop-filter: blur(8px);
    color: white;
    cursor: pointer;
    transition: all 0.2s;
}

.pos-help-btn:hover {
    background: rgba(255, 255, 255, 0.3);
    transform: scale(1.1);
}

.pos-clear-btn {
    display: flex;
    align-items: center;
    gap: 0.375rem;
    font-size: 0.75rem;
    font-weight: 700;
    padding: 0.375rem 0.75rem;
    border-radius: 0.5rem;
    border: 1px solid rgba(255, 255, 255, 0.3);
    background: rgba(255, 255, 255, 0.15);
    backdrop-filter: blur(8px);
    color: white;
    cursor: pointer;
    transition: all 0.2s;
}

.pos-clear-btn:hover {
    background: rgba(239, 68, 68, 0.9);
    border-color: transparent;
}

/* ── Cart Items ── */
.pos-cart-items-wrap {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
}

.pos-cart-items-wrap::-webkit-scrollbar {
    width: 4px;
}

.pos-cart-items-wrap::-webkit-scrollbar-thumb {
    background: var(--p-surface-300);
    border-radius: 2px;
}

.dark .pos-cart-items-wrap::-webkit-scrollbar-thumb {
    background: var(--p-surface-700);
}

.cart-empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 100%;
    gap: 0.5rem;
    padding: 2rem;
}

.cart-empty-icon {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 5rem;
    height: 5rem;
    border-radius: 50%;
    background: var(--p-surface-100);
    color: var(--p-surface-300);
    margin-bottom: 0.5rem;
}

.dark .cart-empty-icon {
    background: var(--p-surface-800);
    color: var(--p-surface-600);
}

.cart-empty-text {
    font-size: 1rem;
    font-weight: 700;
    color: var(--p-surface-400);
    margin: 0;
}

.cart-empty-hint {
    font-size: 0.8rem;
    color: var(--p-surface-350);
    margin: 0;
}

.cart-items-list {
    display: flex;
    flex-direction: column;
}

.cart-item-card {
    display: flex;
    align-items: center;
    gap: 0.625rem;
    padding: 0.75rem 1rem;
    border-bottom: 1px solid var(--p-surface-100);
    transition: background 0.15s;
}

.dark .cart-item-card {
    border-color: var(--p-surface-800);
}

.cart-item-card:hover {
    background: var(--p-surface-50);
}

.dark .cart-item-card:hover {
    background: var(--p-surface-850);
}

.cart-item-index {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 50%;
    background: var(--p-surface-100);
    color: var(--p-surface-500);
    font-size: 0.65rem;
    font-weight: 800;
    flex-shrink: 0;
}

.dark .cart-item-index {
    background: var(--p-surface-800);
    color: var(--p-surface-400);
}

.cart-item-info {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
}

.cart-item-name {
    font-size: 0.825rem;
    font-weight: 700;
    color: var(--p-surface-800);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    line-height: 1.3;
}

.dark .cart-item-name {
    color: var(--p-surface-100);
}

.cart-item-sku {
    font-size: 0.65rem;
    font-family: monospace;
    color: var(--p-surface-400);
}

/* ── Qty Controls ── */
.cart-item-qty-controls {
    display: flex;
    align-items: center;
    gap: 0.125rem;
    flex-shrink: 0;
}

.qty-btn {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.375rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    color: var(--p-surface-500);
    cursor: pointer;
    transition: all 0.15s;
}

.dark .qty-btn {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-400);
}

.qty-btn-minus:hover {
    background: #fef2f2;
    border-color: #fecaca;
    color: #ef4444;
}

.dark .qty-btn-minus:hover {
    background: rgba(239, 68, 68, 0.15);
    border-color: rgba(239, 68, 68, 0.3);
    color: #f87171;
}

.qty-btn-plus:hover {
    background: var(--p-primary-50);
    border-color: var(--p-primary-300);
    color: var(--p-primary-600);
}

.dark .qty-btn-plus:hover {
    background: rgba(99, 102, 241, 0.15);
    border-color: rgba(99, 102, 241, 0.3);
    color: var(--p-primary-400);
}

.qty-input {
    width: 2.75rem;
    height: 1.75rem;
    text-align: center;
    font-size: 0.875rem;
    font-weight: 800;
    color: var(--p-surface-900);
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-200);
    border-radius: 0.375rem;
    padding: 0 0.25rem;
    outline: none;
    transition: all 0.15s ease;
    -moz-appearance: textfield;
}

.qty-input::-webkit-outer-spin-button,
.qty-input::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
}

.qty-input:hover {
    border-color: var(--p-primary-300);
    background: var(--p-surface-0);
}

.qty-input:focus {
    border-color: var(--p-primary-500);
    background: var(--p-surface-0);
    box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.2);
}

.dark .qty-input {
    background: var(--p-surface-900);
    border-color: var(--p-surface-700);
    color: var(--p-surface-100);
}

.dark .qty-input:hover {
    border-color: var(--p-primary-600);
    background: var(--p-surface-800);
}

.dark .qty-input:focus {
    border-color: var(--p-primary-400);
    background: var(--p-surface-800);
}

/* ── Cart Item Total ── */
.cart-item-total-col {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    flex-shrink: 0;
    min-width: 5rem;
    gap: 1px;
}

.cart-item-original {
    font-size: 0.65rem;
    color: var(--p-surface-400);
    text-decoration: line-through;
}

.cart-item-discount-badge {
    font-size: 0.6rem;
    color: #ef4444;
    font-weight: 700;
}

.cart-item-net {
    font-size: 0.8rem;
    font-weight: 800;
    color: var(--p-surface-800);
}

.dark .cart-item-net {
    color: var(--p-surface-100);
}

.cart-item-remove {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 0.375rem;
    border: none;
    background: transparent;
    color: var(--p-surface-350);
    cursor: pointer;
    transition: all 0.2s;
    flex-shrink: 0;
}

.cart-item-remove:hover {
    background: #fef2f2;
    color: #ef4444;
}

.dark .cart-item-remove:hover {
    background: rgba(239, 68, 68, 0.12);
    color: #f87171;
}

/* Cart Item Transitions */
.cart-item-enter-active { transition: all 0.3s ease; }
.cart-item-leave-active { transition: all 0.2s ease; }
.cart-item-enter-from { opacity: 0; transform: translateX(20px); }
.cart-item-leave-to { opacity: 0; transform: translateX(-20px); }

/* ══════════════════════════════════════════════
   CHECKOUT SECTION
   ══════════════════════════════════════════════ */
.pos-checkout-section {
    flex-shrink: 0;
    padding: 0.75rem 1rem 1rem;
    background: var(--p-surface-0);
    border-top: 1px solid var(--p-surface-200);
    box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.04);
}

.dark .pos-checkout-section {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: 0 -4px 16px rgba(0, 0, 0, 0.2);
}

.checkout-summary {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    margin-bottom: 0.75rem;
}

.summary-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.summary-label {
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--p-surface-500);
}

.summary-value {
    font-size: 0.85rem;
    font-weight: 700;
    color: var(--p-surface-700);
}

.dark .summary-value {
    color: var(--p-surface-300);
}

.discount-label,
.discount-value {
    color: #ef4444 !important;
}

.summary-divider {
    border-top: 2px dashed var(--p-surface-200);
    margin: 0.25rem 0;
}

.dark .summary-divider {
    border-color: var(--p-surface-700);
}

.total-label {
    font-size: 1.05rem !important;
    font-weight: 900 !important;
    color: var(--p-surface-800) !important;
}

.dark .total-label {
    color: var(--p-surface-100) !important;
}

.total-value {
    font-size: 1.35rem !important;
    font-weight: 900 !important;
    color: var(--p-primary-600) !important;
    letter-spacing: -0.02em;
}

.dark .total-value {
    color: var(--p-primary-400) !important;
}

/* ── Payment Buttons ── */
.checkout-actions {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
}

.pay-row {
    display: flex;
    gap: 0.5rem;
}

.pay-row-direct {
    /* Direct payment methods row */
}

.pay-row-credit {
    /* Credit / On-Account row */
}

.pay-btn {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0.875rem 0.75rem;
    border-radius: 0.75rem;
    border: none;
    font-size: 0.9rem;
    font-weight: 800;
    cursor: pointer;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    position: relative;
    overflow: hidden;
    color: white;
    letter-spacing: 0.01em;
}

.pay-btn::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(135deg, rgba(255,255,255,0.15) 0%, transparent 50%);
    pointer-events: none;
}

.pay-btn:disabled {
    opacity: 0.35;
    cursor: not-allowed;
    transform: none !important;
}

.pay-btn:not(:disabled):hover {
    transform: translateY(-2px);
}

.pay-btn:not(:disabled):active {
    transform: translateY(0) scale(0.98);
}

/* Cash */
.pay-cash {
    background: linear-gradient(135deg, #22c55e, #16a34a);
}
.pay-cash:not(:disabled):hover {
    box-shadow: 0 6px 20px rgba(34, 197, 94, 0.35);
}

/* Card */
.pay-card {
    background: linear-gradient(135deg, #3b82f6, #2563eb);
}
.pay-card:not(:disabled):hover {
    box-shadow: 0 6px 20px rgba(59, 130, 246, 0.35);
}

/* Bank Transfer */
.pay-transfer {
    background: linear-gradient(135deg, #8b5cf6, #7c3aed);
}
.pay-transfer:not(:disabled):hover {
    box-shadow: 0 6px 20px rgba(139, 92, 246, 0.35);
}

/* Credit / On-Account (آجل) */
.pay-credit {
    background: linear-gradient(135deg, #f59e0b, #d97706);
    font-size: 0.85rem;
    padding: 0.65rem 0.75rem;
}
.pay-credit:not(:disabled):hover {
    box-shadow: 0 6px 20px rgba(245, 158, 11, 0.35);
}
.pay-credit:disabled {
    opacity: 0.3;
}

.pay-credit-lock {
    position: relative;
    z-index: 1;
    font-size: 0.7rem;
    margin-inline-start: 0.15rem;
}

.pay-btn-label {
    position: relative;
    z-index: 1;
}

/* ── Shift Warning ── */
.shift-warning {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    margin-top: 0.75rem;
    padding: 0.625rem;
    border-radius: 0.5rem;
    font-size: 0.75rem;
    font-weight: 700;
    background: linear-gradient(135deg, #fef3c7, #fde68a);
    color: #92400e;
    border: 1px solid #fcd34d;
}

.dark .shift-warning {
    background: linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(245, 158, 11, 0.08));
    color: #fbbf24;
    border-color: rgba(245, 158, 11, 0.25);
}

/* ── Credit Hint ── */
.credit-hint {
    display: flex;
    align-items: center;
    justify-content: center;
    margin-top: 0.5rem;
    padding: 0.5rem 0.75rem;
    border-radius: 0.5rem;
    font-size: 0.7rem;
    font-weight: 700;
    background: linear-gradient(135deg, #fce7f3, #fbcfe8);
    color: #9d174d;
    border: 1px solid #f9a8d4;
    animation: fadeIn 0.3s ease;
}

.dark .credit-hint {
    background: linear-gradient(135deg, rgba(236, 72, 153, 0.12), rgba(236, 72, 153, 0.08));
    color: #f472b6;
    border-color: rgba(236, 72, 153, 0.25);
}

@keyframes fadeIn {
    from { opacity: 0; transform: translateY(-4px); }
    to { opacity: 1; transform: translateY(0); }
}

/* ══════════════════════════════════════════════
   RIGHT PANEL — CATALOG
   ══════════════════════════════════════════════ */
.pos-catalog-panel {
    flex: 1;
    display: flex;
    flex-direction: column;
    background: var(--p-surface-50);
    min-width: 0;
}

.dark .pos-catalog-panel {
    background: var(--p-surface-950);
}

/* ── Mode Toggle ── */
.pos-mode-bar {
    padding: 0.75rem 1.25rem;
    background: var(--p-surface-0);
    border-bottom: 1px solid var(--p-surface-200);
    flex-shrink: 0;
}

.dark .pos-mode-bar {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.mode-segmented {
    display: flex;
    position: relative;
    background: var(--p-surface-150, var(--p-surface-200));
    border-radius: 0.625rem;
    padding: 0.25rem;
    gap: 0.25rem;
}

.dark .mode-segmented {
    background: var(--p-surface-800);
}

.mode-slider {
    position: absolute;
    top: 0.25rem;
    bottom: 0.25rem;
    inset-inline-start: 0.25rem;
    width: calc(50% - 0.375rem);
    border-radius: 0.5rem;
    background: linear-gradient(135deg, var(--p-primary-500), var(--p-primary-600));
    box-shadow: 0 2px 8px rgba(99, 102, 241, 0.3);
    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    z-index: 0;
}

.mode-slider-returns {
    inset-inline-start: calc(50% + 0.125rem);
    background: linear-gradient(135deg, #f59e0b, #d97706);
    box-shadow: 0 2px 8px rgba(245, 158, 11, 0.3);
}

.mode-btn {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    padding: 0.625rem;
    border: none;
    border-radius: 0.5rem;
    background: transparent;
    color: var(--p-surface-700);
    font-size: 0.875rem;
    font-weight: 800;
    cursor: pointer;
    transition: all 0.25s ease;
    position: relative;
    z-index: 1;
}

.dark .mode-btn {
    color: var(--p-surface-300);
}

.mode-btn:hover:not(.mode-active) {
    color: var(--p-surface-900);
}

.dark .mode-btn:hover:not(.mode-active) {
    color: var(--p-surface-100);
}

.mode-btn.mode-active {
    color: white;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.15);
}

/* ── Search Bar ── */
.pos-search-bar {
    display: flex;
    gap: 0.75rem;
    padding: 0.875rem 1.25rem;
    background: var(--p-surface-0);
    border-bottom: 1px solid var(--p-surface-200);
    flex-shrink: 0;
}

.dark .pos-search-bar {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.search-group {
    flex: 1;
}

.search-field {
    position: relative;
    flex: 1;
}

.search-icon {
    position: absolute;
    right: 0.75rem;
    top: 50%;
    transform: translateY(-50%);
    color: var(--p-surface-400);
    z-index: 1;
    pointer-events: none;
}

.search-input {
    padding-right: 2.75rem !important;
}

/* ── Categories ── */
.pos-categories {
    background: var(--p-surface-0);
    border-bottom: 1px solid var(--p-surface-200);
    flex-shrink: 0;
}

.dark .pos-categories {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.categories-scroll {
    display: flex;
    gap: 0.5rem;
    padding: 0.625rem 1.25rem;
    overflow-x: auto;
    mask-image: linear-gradient(to left, transparent, black 3%, black 97%, transparent);
    -webkit-mask-image: linear-gradient(to left, transparent, black 3%, black 97%, transparent);
}

.categories-scroll::-webkit-scrollbar {
    height: 3px;
}

.categories-scroll::-webkit-scrollbar-thumb {
    background: var(--p-surface-300);
    border-radius: 2px;
}

.cat-pill {
    padding: 0.375rem 1rem;
    border-radius: 9999px;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    color: var(--p-surface-600);
    font-size: 0.8rem;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.2s ease;
}

.dark .cat-pill {
    border-color: var(--p-surface-700);
    background: var(--p-surface-800);
    color: var(--p-surface-400);
}

.cat-pill:hover {
    background: var(--p-surface-100);
    border-color: var(--p-surface-300);
    color: var(--p-surface-700);
}

.dark .cat-pill:hover {
    background: var(--p-surface-700);
    color: var(--p-surface-200);
}

.cat-pill.active {
    background: linear-gradient(135deg, var(--p-primary-500), var(--p-primary-600));
    color: white;
    border-color: transparent;
    box-shadow: 0 2px 8px rgba(99, 102, 241, 0.25);
}

/* ══════════════════════════════════════════════
   PRODUCT GRID
   ══════════════════════════════════════════════ */
.pos-grid-wrap {
    flex: 1;
    overflow-y: auto;
    padding: 1.25rem;
}

.pos-grid-wrap::-webkit-scrollbar {
    width: 5px;
}

.pos-grid-wrap::-webkit-scrollbar-thumb {
    background: var(--p-surface-300);
    border-radius: 3px;
}

.pos-empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    height: 50%;
    gap: 0.75rem;
    color: var(--p-surface-400);
    font-size: 0.95rem;
    font-weight: 600;
}

.empty-icon {
    color: var(--p-surface-250);
}

.product-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(165px, 1fr));
    gap: 0.875rem;
}

/* ── Product Card ── */
.p-card {
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    border-radius: 0.875rem;
    cursor: pointer;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    user-select: none;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    position: relative;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.03);
}

.dark .p-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: none;
}

.p-card:not(.p-card-disabled):hover {
    transform: translateY(-4px);
    box-shadow: 0 12px 24px -4px rgba(0, 0, 0, 0.1), 0 0 0 1px var(--p-primary-400);
    border-color: var(--p-primary-400);
}

.dark .p-card:not(.p-card-disabled):hover {
    box-shadow: 0 12px 24px -4px rgba(0, 0, 0, 0.4), 0 0 0 1px var(--p-primary-500);
    border-color: var(--p-primary-500);
}

.p-card:not(.p-card-disabled):active {
    transform: translateY(-1px) scale(0.98);
}

.p-card-cat-strip {
    padding: 0.375rem 0.875rem;
    background: linear-gradient(135deg, var(--p-primary-500), var(--p-primary-600));
    color: white;
    font-size: 0.625rem;
    font-weight: 800;
    letter-spacing: 0.04em;
    text-transform: uppercase;
}

.p-card-img-wrap {
    width: 100%;
    height: 85px;
    background: var(--p-surface-100);
    overflow: hidden;
    position: relative;
    border-bottom: 1px solid var(--p-surface-200);
}

.dark .p-card-img-wrap {
    background: var(--p-surface-800);
    border-color: var(--p-surface-750);
}

.p-card-img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
    transition: transform 0.3s ease;
}

.p-card:not(.p-card-disabled):hover .p-card-img {
    transform: scale(1.06);
}

.p-card-body {
    padding: 0.75rem 0.875rem 0.5rem;
    flex: 1;
    display: flex;
    flex-direction: column;
}

.p-card-name {
    font-size: 0.875rem;
    font-weight: 800;
    color: var(--p-surface-800);
    margin: 0;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
    line-height: 1.35;
    min-height: 2.4em;
}

.dark .p-card-name {
    color: var(--p-surface-100);
}

.p-card-sku {
    font-size: 0.65rem;
    font-family: monospace;
    color: var(--p-surface-400);
    margin-top: 0.25rem;
}

.p-card-footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.625rem 0.875rem;
    border-top: 1px solid var(--p-surface-100);
    margin-top: auto;
}

.dark .p-card-footer {
    border-color: var(--p-surface-800);
}

.p-card-price {
    font-size: 0.9rem;
    font-weight: 900;
    color: var(--p-surface-900);
}

.dark .p-card-price {
    color: var(--p-surface-50);
}

.p-card-stock {
    font-size: 0.675rem;
    font-weight: 800;
    padding: 0.2rem 0.5rem;
    border-radius: 9999px;
    line-height: 1.2;
}

.stock-ok {
    background: #dcfce7;
    color: #15803d;
}

.dark .stock-ok {
    background: rgba(34, 197, 94, 0.12);
    color: #4ade80;
}

.stock-low {
    background: #fef3c7;
    color: #92400e;
}

.dark .stock-low {
    background: rgba(245, 158, 11, 0.12);
    color: #fbbf24;
}

.stock-out {
    background: #fee2e2;
    color: #991b1b;
}

.dark .stock-out {
    background: rgba(239, 68, 68, 0.12);
    color: #f87171;
}

/* ── Out of Stock Card ── */
.p-card-disabled {
    cursor: not-allowed;
}

.p-card-oos {
    opacity: 0.6;
}

.p-card-oos .p-card-cat-strip {
    background: linear-gradient(135deg, var(--p-surface-400), var(--p-surface-500));
}

.p-card-oos-overlay {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    background: rgba(255, 255, 255, 0.5);
    backdrop-filter: blur(1px);
    pointer-events: none;
}

.dark .p-card-oos-overlay {
    background: rgba(0, 0, 0, 0.4);
}

.p-card-oos-overlay span {
    padding: 0.375rem 1rem;
    border-radius: 0.375rem;
    background: rgba(239, 68, 68, 0.9);
    color: white;
    font-size: 0.75rem;
    font-weight: 800;
    transform: rotate(-8deg);
}

/* ══════════════════════════════════════════════
   RETURNS SECTION
   ══════════════════════════════════════════════ */
.returns-wrap {
    flex: 1;
    overflow-y: auto;
    padding: 1.25rem;
}

.returns-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: 0.875rem;
}

.return-card {
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    border-radius: 0.875rem;
    cursor: pointer;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    overflow: hidden;
    border-inline-start: 3px solid var(--p-surface-300);
}

.dark .return-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    border-inline-start-color: var(--p-surface-600);
}

.return-card:hover {
    border-inline-start-color: #f59e0b;
    transform: translateY(-3px);
    box-shadow: 0 8px 24px rgba(245, 158, 11, 0.12);
}

.dark .return-card:hover {
    box-shadow: 0 8px 24px rgba(245, 158, 11, 0.08);
}

.return-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.875rem 1rem 0.5rem;
}

.return-card-id {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    font-size: 0.875rem;
    font-weight: 800;
    color: var(--p-surface-800);
    font-family: monospace;
}

.return-card-id svg {
    color: var(--p-primary-500);
}

.dark .return-card-id {
    color: var(--p-surface-100);
}

.return-card-date {
    font-size: 0.7rem;
    color: var(--p-surface-400);
}

.return-card-items {
    display: flex;
    flex-wrap: wrap;
    gap: 0.375rem;
    padding: 0.25rem 1rem 0.5rem;
}

.return-item-chip {
    display: inline-block;
    padding: 0.2rem 0.625rem;
    border-radius: 9999px;
    background: var(--p-surface-100);
    color: var(--p-surface-600);
    font-size: 0.7rem;
    font-weight: 700;
}

.dark .return-item-chip {
    background: var(--p-surface-800);
    color: var(--p-surface-300);
}

.return-item-chip.more {
    background: var(--p-primary-50);
    color: var(--p-primary-600);
}

.dark .return-item-chip.more {
    background: rgba(99, 102, 241, 0.15);
    color: var(--p-primary-400);
}

.return-card-footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.5rem 1rem;
    border-top: 1px solid var(--p-surface-100);
}

.dark .return-card-footer {
    border-color: var(--p-surface-800);
}

.return-card-cashier {
    font-size: 0.7rem;
    color: var(--p-surface-400);
}

.return-card-total {
    font-size: 1rem;
    font-weight: 900;
    color: var(--p-surface-800);
    font-family: monospace;
}

.dark .return-card-total {
    color: var(--p-surface-100);
}

.return-card-action {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.375rem;
    padding: 0.5rem;
    background: linear-gradient(135deg, #fef3c7, #fde68a);
    color: #92400e;
    font-size: 0.75rem;
    font-weight: 800;
    transition: all 0.2s;
}

.dark .return-card-action {
    background: linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(245, 158, 11, 0.05));
    color: #fbbf24;
}

.return-card:hover .return-card-action {
    background: linear-gradient(135deg, #fde68a, #fcd34d);
}

.dark .return-card:hover .return-card-action {
    background: linear-gradient(135deg, rgba(245, 158, 11, 0.18), rgba(245, 158, 11, 0.1));
}

/* ══════════════════════════════════════════════
   RETURN DIALOG
   ══════════════════════════════════════════════ */
.return-dialog-content {
    display: flex;
    flex-direction: column;
    gap: 1.25rem;
}

.return-dialog-order-info {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.875rem 1rem;
    background: var(--p-surface-50);
    border-radius: 0.75rem;
    border: 1px solid var(--p-surface-200);
    font-size: 0.9rem;
    color: var(--p-surface-700);
}

.dark .return-dialog-order-info {
    background: var(--p-surface-950);
    border-color: var(--p-surface-850);
    color: var(--p-surface-300);
}

.return-dialog-order-date {
    margin-inline-start: auto;
    font-size: 0.75rem;
    color: var(--p-surface-450);
}

.return-dialog-items {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    max-height: 320px;
    overflow-y: auto;
    padding-inline-end: 0.25rem;
}

.return-dialog-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 1rem;
    padding: 0.875rem 1rem;
    border-radius: 0.75rem;
    background: var(--p-surface-50);
    border: 1px solid var(--p-surface-200);
}

.dark .return-dialog-item {
    background: var(--p-surface-950);
    border-color: var(--p-surface-850);
}

.return-dialog-item-info {
    display: flex;
    flex-direction: column;
    flex: 1;
}

.return-dialog-item-name {
    font-size: 0.9rem;
    font-weight: 750;
    color: var(--p-surface-800);
}

.dark .return-dialog-item-name {
    color: var(--p-surface-100);
}

.return-dialog-item-meta {
    font-size: 0.75rem;
    color: var(--p-surface-450);
    margin-top: 0.125rem;
}

.return-dialog-item-qty {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    min-width: 140px;
}

.return-qty-label {
    font-size: 0.7rem;
    font-weight: 700;
    color: var(--p-surface-500);
}

.return-dialog-summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.875rem 1.25rem;
    border-radius: 0.75rem;
    background: linear-gradient(135deg, #fef3c7, #fde68a);
    border: 1px solid #fde68a;
    font-size: 0.95rem;
    font-weight: 800;
    color: #92400e;
}

.dark .return-dialog-summary {
    background: linear-gradient(135deg, rgba(245, 158, 11, 0.12), rgba(245, 158, 11, 0.06));
    border-color: rgba(245, 158, 11, 0.2);
    color: #fbbf24;
}

.return-dialog-summary-total {
    font-size: 1.15rem;
}

/* ══════════════════════════════════════════════
   CATEGORY SELECTION GRID & UX
   ══════════════════════════════════════════════ */
.pos-category-selection-view {
    flex: 1;
    overflow-y: auto;
    padding: 1.25rem;
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

.category-view-header {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    margin-bottom: 0.25rem;
}

.category-count-badge {
    font-size: 0.7rem;
    font-weight: 800;
    padding: 0.2rem 0.6rem;
    border-radius: 9999px;
    background: var(--p-primary-50);
    color: var(--p-primary-600);
    border: 1px solid var(--p-primary-200);
}

.dark .category-count-badge {
    background: rgba(99, 102, 241, 0.15);
    color: var(--p-primary-400);
    border-color: rgba(99, 102, 241, 0.3);
}

.category-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
    gap: 1rem;
}

.cat-card {
    background: var(--p-surface-0);
    border: 1px solid var(--p-surface-200);
    border-radius: 1rem;
    cursor: pointer;
    transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
    user-select: none;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
    min-height: 140px;
}

.dark .cat-card {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

.cat-card:hover {
    transform: translateY(-4px);
    box-shadow: 0 12px 24px -4px rgba(0, 0, 0, 0.12), 0 0 0 2px var(--cat-accent, var(--p-primary-500));
    border-color: transparent;
}

.dark .cat-card:hover {
    box-shadow: 0 12px 24px -4px rgba(0, 0, 0, 0.4), 0 0 0 2px var(--cat-accent, var(--p-primary-500));
}

.cat-card:active {
    transform: translateY(-1px) scale(0.98);
}

.cat-card-header {
    height: 70px;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
}

.cat-card-icon-wrap {
    width: 3rem;
    height: 3rem;
    border-radius: 0.75rem;
    background: rgba(255, 255, 255, 0.25);
    backdrop-filter: blur(8px);
    color: white;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    transition: transform 0.25s ease;
}

.cat-card:hover .cat-card-icon-wrap {
    transform: scale(1.1);
}

.cat-card-body {
    padding: 0.875rem 1rem;
    display: flex;
    flex-direction: column;
    gap: 0.375rem;
    flex: 1;
    justify-content: space-between;
}

.cat-card-title {
    font-size: 0.95rem;
    font-weight: 800;
    color: var(--p-surface-800);
    margin: 0;
    line-height: 1.3;
}

.dark .cat-card-title {
    color: var(--p-surface-100);
}

.cat-card-meta {
    display: flex;
    align-items: center;
    justify-content: space-between;
}

.cat-card-count {
    font-size: 0.75rem;
    font-weight: 700;
    color: var(--p-surface-500);
}

.dark .cat-card-count {
    color: var(--p-surface-400);
}

.cat-card-arrow {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 1.5rem;
    height: 1.5rem;
    border-radius: 50%;
    background: var(--p-surface-100);
    color: var(--p-surface-600);
    transition: all 0.2s ease;
}

.dark .cat-card-arrow {
    background: var(--p-surface-800);
    color: var(--p-surface-300);
}

.cat-card:hover .cat-card-arrow {
    background: var(--cat-accent, var(--p-primary-500));
    color: white;
    transform: translateX(-3px);
}

.cat-pill-sm {
    padding: 0.25rem 0.75rem;
    border-radius: 9999px;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-0);
    color: var(--p-surface-600);
    font-size: 0.75rem;
    font-weight: 700;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.15s ease;
}

.dark .cat-pill-sm {
    border-color: var(--p-surface-700);
    background: var(--p-surface-800);
    color: var(--p-surface-400);
}

.cat-pill-sm.active {
    background: var(--p-primary-500);
    color: white;
    border-color: transparent;
}

/* Smooth Fade/Slide Transition */
.fade-slide-enter-active,
.fade-slide-leave-active {
    transition: all 0.25s ease-out;
}

.fade-slide-enter-from {
    opacity: 0;
    transform: translateY(10px);
}

.fade-slide-leave-to {
    opacity: 0;
    transform: translateY(-10px);
}

/* ══════════════════════════════════════════════
   ANIMATIONS
   ══════════════════════════════════════════════ */
@keyframes shake {
    0%, 100% { transform: translateX(0); }
    25% { transform: translateX(-5px); }
    50% { transform: translateX(5px); }
    75% { transform: translateX(-5px); }
}

.shake {
    animation: shake 0.4s cubic-bezier(.36,.07,.19,.97) both;
    border-color: #ef4444 !important;
}

.grid-enter-active { transition: all 0.3s ease; }
.grid-leave-active { transition: all 0.2s ease; }
.grid-enter-from { opacity: 0; transform: scale(0.9); }
.grid-leave-to { opacity: 0; transform: scale(0.9); }

.fade-enter-active,
.fade-leave-active { transition: opacity 0.2s ease; }
.fade-enter-from,
.fade-leave-to { opacity: 0; }

/* ══════════════════════════════════════════════
   RESPONSIVE
   ══════════════════════════════════════════════ */
@media (max-width: 1024px) {
    .pos-container {
        flex-direction: column;
        overflow-y: auto;
    }

    .pos-cart-panel {
        width: 100%;
        max-height: 55vh;
        border-inline-end: none;
        border-bottom: 1px solid var(--p-surface-200);
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
    }

    .dark .pos-cart-panel {
        border-color: var(--p-surface-800);
    }

    .pos-catalog-panel {
        height: auto;
        min-height: 50vh;
    }

    .product-grid {
        grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
    }

    .returns-grid {
        grid-template-columns: 1fr;
    }
}

@media (max-width: 640px) {
    .pos-search-bar {
        flex-direction: column;
        gap: 0.5rem;
    }

    .product-grid {
        grid-template-columns: repeat(auto-fill, minmax(130px, 1fr));
        gap: 0.625rem;
    }

    .checkout-actions {
        flex-direction: column;
    }
}

/* ══════════════════════════════════════════════
   THERMAL RECEIPT DESIGN
   ══════════════════════════════════════════════ */
.receipt-printable-area {
    background: #ffffff;
    color: #000000;
    font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif, monospace;
    font-size: 12px;
    line-height: 1.4;
    padding: 1rem;
    border-radius: 0.5rem;
    border: 1px dashed var(--p-surface-300);
}

.receipt-header {
    text-align: center;
}

.receipt-store-name {
    font-size: 1.25rem;
    font-weight: 900;
    color: #000000;
    margin: 0;
}

.receipt-subtitle {
    font-size: 0.75rem;
    color: #4b5563;
    margin: 0.25rem 0 0.5rem;
}

.receipt-meta-grid {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.75rem;
    color: #374151;
    margin-top: 0.35rem;
}

.receipt-divider {
    border-top: 1px dashed #9ca3af;
    margin: 0.6rem 0;
}

.receipt-items-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.775rem;
}

.receipt-items-table th {
    font-weight: 700;
    color: #1f2937;
    padding: 0.35rem 0;
    border-bottom: 1px dashed #d1d5db;
}

.receipt-items-table td {
    padding: 0.4rem 0;
    vertical-align: middle;
}

.col-item { text-align: start; width: 45%; }
.col-qty { text-align: center; width: 15%; font-weight: 600; }
.col-price { text-align: end; width: 20%; font-family: monospace; }
.col-total { text-align: end; width: 20%; font-family: monospace; font-weight: 700; }

.item-name {
    display: block;
    font-weight: 600;
    color: #000000;
    word-break: break-word;
}

.receipt-summary-box {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    font-size: 0.8rem;
}

.summary-line {
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.summary-line.grand-total {
    font-size: 1.05rem;
    font-weight: 900;
    color: #000000;
    padding-top: 0.25rem;
}

.grand-total-val {
    font-size: 1.15rem;
    font-weight: 900;
}

.receipt-footer {
    text-align: center;
    padding-top: 0.25rem;
}

.payment-badge-wrap {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    font-size: 0.8rem;
    font-weight: 700;
}

.payment-badge {
    display: inline-block;
    padding: 0.15rem 0.5rem;
    border-radius: 4px;
    background: #f3f4f6;
    color: #111827;
    border: 1px solid #d1d5db;
    font-weight: 800;
}

.receipt-thanks {
    font-size: 0.725rem;
    color: #6b7280;
    margin: 0.5rem 0 0;
}

/* ══════════════════════════════════════════════
   MOBILE POS RESPONSIVE STYLES
   ══════════════════════════════════════════════ */
.pos-mobile-nav-bar {
    display: flex;
    align-items: center;
    background: var(--p-surface-0);
    border-bottom: 1px solid var(--p-surface-200);
    padding: 0.35rem 0.5rem;
    gap: 0.5rem;
    flex-shrink: 0;
    z-index: 10;
}

.dark .pos-mobile-nav-bar {
    background: var(--p-surface-900);
    border-color: var(--p-surface-800);
}

.mobile-nav-tab {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.4rem;
    padding: 0.55rem 0.75rem;
    border-radius: 0.625rem;
    border: 1px solid var(--p-surface-200);
    background: var(--p-surface-50);
    color: var(--p-surface-600);
    font-size: 0.8rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.2s ease;
}

.dark .mobile-nav-tab {
    background: var(--p-surface-800);
    border-color: var(--p-surface-700);
    color: var(--p-surface-300);
}

.mobile-nav-tab.tab-active {
    background: linear-gradient(135deg, var(--p-primary-500), var(--p-primary-600));
    color: #ffffff;
    border-color: transparent;
    box-shadow: 0 2px 8px rgba(99, 102, 241, 0.35);
}

.mobile-nav-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 1.25rem;
    height: 1.25rem;
    padding: 0 0.3rem;
    border-radius: 9999px;
    background: #ef4444;
    color: #ffffff;
    font-size: 0.65rem;
    font-weight: 800;
}

.pos-cart-mobile-back {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.6rem 1rem;
    background: var(--p-surface-100);
    color: var(--p-primary-600);
    font-size: 0.8rem;
    font-weight: 700;
    cursor: pointer;
    border-bottom: 1px solid var(--p-surface-200);
}

.dark .pos-cart-mobile-back {
    background: var(--p-surface-800);
    color: var(--p-primary-400);
    border-color: var(--p-surface-700);
}

.pos-floating-cart-bar {
    position: fixed;
    bottom: calc(1rem + env(safe-area-inset-bottom, 0px));
    inset-inline-start: 1rem;
    inset-inline-end: 1rem;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0.75rem 1rem;
    background: linear-gradient(135deg, #059669 0%, #0d9488 100%);
    border-radius: 1rem;
    box-shadow: 0 10px 25px -5px rgba(5, 150, 105, 0.5), 0 8px 10px -6px rgba(5, 150, 105, 0.3);
    color: #ffffff;
    cursor: pointer;
    z-index: 40;
    animation: floatUp 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes floatUp {
    from {
        opacity: 0;
        transform: translateY(20px);
    }
    to {
        opacity: 1;
        transform: translateY(0);
    }
}

.floating-cart-icon-circle {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    width: 2.25rem;
    height: 2.25rem;
    border-radius: 0.75rem;
    background: rgba(255, 255, 255, 0.2);
    backdrop-filter: blur(6px);
}

.floating-cart-badge {
    position: absolute;
    top: -0.25rem;
    inset-inline-end: -0.25rem;
    display: flex;
    align-items: center;
    justify-content: center;
    min-width: 1.15rem;
    height: 1.15rem;
    padding: 0 0.2rem;
    border-radius: 9999px;
    background: #ef4444;
    color: #ffffff;
    font-size: 0.65rem;
    font-weight: 900;
    border: 2px solid #ffffff;
}

.floating-cart-action-btn {
    display: flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.4rem 0.75rem;
    border-radius: 0.625rem;
    background: rgba(255, 255, 255, 0.2);
    font-size: 0.75rem;
    font-weight: 800;
    transition: background 0.15s;
}

.floating-cart-action-btn:hover {
    background: rgba(255, 255, 255, 0.3);
}

@media screen and (max-width: 1023px) {
    .pos-container {
        flex-direction: column;
        height: calc(100vh - 3.25rem);
        height: calc(100dvh - 3.25rem);
        max-width: 100vw;
        overflow-x: hidden;
    }

    .pos-container .mobile-hidden {
        display: none !important;
    }

    .pos-cart-panel {
        width: 100% !important;
        height: 100% !important;
        border-inline-end: none;
        box-shadow: none;
    }

    .pos-catalog-panel {
        width: 100% !important;
        height: 100% !important;
        padding-bottom: 5rem;
    }

    .category-grid {
        grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)) !important;
        gap: 0.5rem !important;
        padding: 0.5rem !important;
    }

    .products-grid {
        grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)) !important;
        gap: 0.5rem !important;
        padding: 0.5rem !important;
    }

    .cat-card-body {
        padding: 0.5rem !important;
    }

    .cat-card-title {
        font-size: 0.85rem !important;
    }

    .product-card {
        padding: 0.5rem !important;
    }

    .product-card-title {
        font-size: 0.8rem !important;
    }

    .pay-row {
        flex-wrap: wrap !important;
        gap: 0.5rem !important;
    }

    .pay-btn {
        flex: 1 1 calc(50% - 0.5rem) !important;
        min-width: 120px !important;
        padding: 0.65rem 0.5rem !important;
    }

    .checkout-summary {
        margin-bottom: 0.75rem !important;
    }

    .pos-checkout-section {
        padding: 0.75rem 1rem !important;
    }
}
</style>
