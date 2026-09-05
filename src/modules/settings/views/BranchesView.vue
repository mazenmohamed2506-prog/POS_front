<template>
  <div class="branches-management-root p-4 md:p-6 space-y-6 max-w-7xl mx-auto">
    <!-- ── 1. Executive Hero Header ── -->
    <div class="hero-header-card">
      <div class="hero-content">
        <div class="hero-icon-wrap">
          <BuildingIcon class="w-7 h-7 text-indigo-500" />
        </div>
        <div>
          <div class="flex items-center gap-2.5">
            <h1 class="hero-title">إدارة الفروع والمستودعات وسلاسل التوريد</h1>
            <span class="hero-badge">Multi-Branch & Topology</span>
          </div>
          <p class="hero-subtitle">
            تكوين الفروع المستقلة، المستودعات المركزية والمحلية، وضبط أولويات شلال الصرف المخزني (FEFO Waterfall)
          </p>
        </div>
      </div>

      <div class="hero-actions">
        <button
          class="btn-icon-secondary"
          @click="showHelp = true"
          title="دليل المساعدة الإرشادي"
        >
          <HelpCircle class="w-5 h-5" />
        </button>

        <button
          class="btn-icon-secondary"
          @click="loadData"
          :disabled="loading"
          title="تحديث البيانات"
        >
          <RefreshCw class="w-5 h-5" :class="{ 'animate-spin': loading }" />
        </button>

        <router-link
          to="/branches/dashboard"
          class="btn-secondary-link"
        >
          <Network class="w-4 h-4 text-indigo-500" />
          <span>لوحة تحكم الفروع</span>
        </router-link>

        <button
          v-if="isSuperAdminUser && activeTab === 'branches'"
          class="btn-primary-gradient"
          @click="openCreateBranchModal"
        >
          <Plus class="w-4 h-4" />
          <span>إضافة فرع جديد</span>
        </button>

        <button
          v-if="isSuperAdminUser && activeTab === 'warehouses'"
          class="btn-emerald-gradient"
          @click="openCreateWarehouseModal"
        >
          <Plus class="w-4 h-4" />
          <span>إضافة مخزن جديد</span>
        </button>
      </div>
    </div>

    <!-- ── Informative Banner for Store Owner (Non-SuperAdmin) ── -->
    <div v-if="!isSuperAdminUser" class="bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/80 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-2xs">
      <div class="flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
          <ShieldCheck class="w-5 h-5" />
        </div>
        <div>
          <h4 class="text-xs font-bold text-slate-800 dark:text-slate-200">إضافة وتوسعة الفروع والمخازن مخصصة لإدارة المنصة (Super Admin)</h4>
          <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">يمكنك متابعة العمليات التشغيلية، ومبيعات كل فرع والتبديل بينها عبر لوحة تحكم الفروع. لإضافة فروع أو مستودعات جديدة يرجى التواصل مع إدارة المنصة لتحديث باقة اشتراكك.</p>
        </div>
      </div>
      <router-link to="/branches/dashboard" class="btn-primary-gradient shrink-0 text-xs py-2 px-3.5">
        <Network class="w-3.5 h-3.5" />
        <span>متابعة أداء الفروع</span>
      </router-link>
    </div>

    <!-- ── 2. KPI Metrics Grid ── -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div class="kpi-metric-card card-indigo">
        <div class="kpi-icon-box indigo">
          <BuildingIcon class="w-5 h-5" />
        </div>
        <div class="kpi-info">
          <span class="kpi-label">الفروع المعتمدة</span>
          <span class="kpi-val font-mono">{{ branches.length }}</span>
        </div>
      </div>

      <div class="kpi-metric-card card-emerald">
        <div class="kpi-icon-box emerald">
          <Box class="w-5 h-5" />
        </div>
        <div class="kpi-info">
          <span class="kpi-label">المستودعات والمخازن</span>
          <span class="kpi-val font-mono">{{ warehouses.length }}</span>
        </div>
      </div>

      <div class="kpi-metric-card card-amber">
        <div class="kpi-icon-box amber">
          <Star class="w-5 h-5 fill-current" />
        </div>
        <div class="kpi-info">
          <span class="kpi-label">الفرع الرئيسي الافتراضي</span>
          <span class="kpi-val text-sm font-bold truncate max-w-[140px]">{{ defaultBranchName }}</span>
        </div>
      </div>

      <div class="kpi-metric-card card-purple">
        <div class="kpi-icon-box purple">
          <Layers class="w-5 h-5" />
        </div>
        <div class="kpi-info">
          <span class="kpi-label">روابط شلال الصرف</span>
          <span class="kpi-val font-mono">{{ totalLinkedWarehousesCount }}</span>
        </div>
      </div>
    </div>

    <!-- ── 3. Tab Switcher Navigation ── -->
    <div class="tabs-nav-bar">
      <button
        class="tab-nav-btn"
        :class="{ 'is-active': activeTab === 'branches' }"
        @click="activeTab = 'branches'"
      >
        <BuildingIcon class="w-4 h-4" />
        <span>الفروع المعتمدة ({{ branches.length }})</span>
      </button>

      <button
        class="tab-nav-btn"
        :class="{ 'is-active': activeTab === 'warehouses' }"
        @click="activeTab = 'warehouses'"
      >
        <Box class="w-4 h-4" />
        <span>المستودعات والمخازن ({{ warehouses.length }})</span>
      </button>
    </div>

    <!-- ── 4. Loading State ── -->
    <div v-if="loading" class="empty-state-card">
      <RefreshCw class="w-8 h-8 text-indigo-500 animate-spin mx-auto mb-3" />
      <p class="text-sm font-semibold text-slate-700 dark:text-slate-300">جاري تحميل بيانات الفروع والمستودعات...</p>
    </div>

    <!-- ── 5. Branches Tab Content ── -->
    <div v-else-if="activeTab === 'branches'">
      <div v-if="branches.length > 0" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div
          v-for="branch in branches"
          :key="branch.id"
          class="branch-card"
          :class="{ 'is-default-branch': branch.isDefault }"
        >
          <!-- Default Ribbon -->
          <div v-if="branch.isDefault" class="default-badge-ribbon">
            <Star class="w-3 h-3 fill-current" />
            <span>الفرع الرئيسي الافتراضي</span>
          </div>

          <div class="branch-card-body">
            <div class="flex items-start justify-between gap-2 pt-2">
              <div>
                <h3 class="branch-heading">
                  {{ branch.name }}
                  <span class="branch-code-chip font-mono">{{ branch.code }}</span>
                </h3>
                <p class="branch-meta-row" v-if="branch.address">
                  <MapPin class="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span>{{ branch.address }}</span>
                </p>
                <p class="branch-meta-row" v-if="branch.phone">
                  <Phone class="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <span class="font-mono">{{ branch.phone }}</span>
                </p>
              </div>

              <span
                class="status-chip"
                :class="branch.isActive ? 'active' : 'inactive'"
              >
                <span class="status-dot"></span>
                <span>{{ branch.isActive ? 'نشط' : 'معطل' }}</span>
              </span>
            </div>

            <!-- Linked Warehouses with FEFO Waterfall Priority -->
            <div class="waterfall-box">
              <div class="waterfall-box-header">
                <span class="waterfall-title">
                  <Layers class="w-3.5 h-3.5 text-indigo-500" />
                  <span>شلال أولويات الصرف المخزني:</span>
                </span>
                <button
                  class="btn-link-sm"
                  @click="openLinkWarehouseModal(branch)"
                >
                  <Plus class="w-3 h-3" />
                  <span>+ ربط مخزن</span>
                </button>
              </div>

              <div v-if="branch.warehouses && branch.warehouses.length > 0" class="space-y-2">
                <div
                  v-for="wh in branch.warehouses"
                  :key="wh.warehouseId"
                  class="wh-item-row"
                >
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="priority-badge font-mono">
                      {{ wh.priority }}
                    </span>
                    <span class="wh-item-name truncate">{{ wh.warehouseName || wh.name }}</span>
                    <span class="wh-item-code font-mono">({{ wh.warehouseCode || wh.code }})</span>
                  </div>

                  <div class="flex items-center gap-2 shrink-0">
                    <span v-if="wh.allowDirectSale" class="direct-sale-chip">
                      بيع مباشر
                    </span>
                    <button
                      class="btn-unlink-trash"
                      @click="unlinkWarehouse(branch.id, wh.warehouseId)"
                      title="إلغاء ربط هذا المخزن"
                    >
                      <Trash2 class="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div v-else class="empty-wh-msg">
                لا توجد مستودعات مربوطة بهذا الفرع حالياً
              </div>
            </div>
          </div>

          <!-- Bottom Card Footer -->
          <div class="branch-card-footer">
            <button
              class="btn-card-edit"
              @click="openEditBranchModal(branch)"
            >
              <Edit3 class="w-3.5 h-3.5" />
              <span>تعديل بيانات الفرع</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <div v-else class="empty-state-card">
        <div class="empty-icon-wrap indigo">
          <BuildingIcon class="w-8 h-8" />
        </div>
        <div class="space-y-1">
          <h3 class="text-base font-bold text-slate-800 dark:text-white">لم يتم إضافة أي فروع بعد</h3>
          <p class="text-xs text-slate-500 max-w-md mx-auto">قم بإضافة الفرع الرئيسي والمنافذ التابعة لضبط نقاط البيع والمستودعات الخاصة بها.</p>
        </div>
        <button
          class="btn-primary-gradient"
          @click="openCreateBranchModal"
        >
          <Plus class="w-4 h-4" />
          <span>إضافة الفرع الأول الآن</span>
        </button>
      </div>
    </div>

    <!-- ── 6. Warehouses Tab Content ── -->
    <div v-else-if="activeTab === 'warehouses'">
      <div v-if="warehouses.length > 0" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div
          v-for="wh in warehouses"
          :key="wh.id"
          class="warehouse-card"
          :class="{ 'is-default-wh': wh.isDefault }"
        >
          <div v-if="wh.isDefault" class="default-badge-ribbon emerald">
            <CheckCircle2 class="w-3 h-3" />
            <span>المخزن الرئيسي الافتراضي</span>
          </div>

          <div class="warehouse-card-body">
            <div class="flex items-start justify-between gap-2 pt-2">
              <div>
                <h3 class="branch-heading">
                  {{ wh.name }}
                  <span class="branch-code-chip font-mono">{{ wh.code }}</span>
                </h3>
                <p class="branch-meta-row mt-1">
                  النوع: <span class="font-bold text-slate-700 dark:text-slate-300">{{ getWarehouseTypeLabel(wh.warehouseType) }}</span>
                </p>
                <p class="branch-meta-row mt-0.5" v-if="wh.address || wh.location">
                  الموقع: {{ wh.address || wh.location }}
                </p>
              </div>

              <span
                class="status-chip"
                :class="wh.isActive ? 'active' : 'inactive'"
              >
                <span class="status-dot"></span>
                <span>{{ wh.isActive ? 'نشط' : 'معطل' }}</span>
              </span>
            </div>

            <div class="batches-count-pill">
              <span class="text-slate-500 dark:text-slate-400">التشغيلات المخزنة المتاحة:</span>
              <span class="font-mono font-bold text-slate-900 dark:text-white">{{ wh.batchesCount || 0 }} تشغيلة</span>
            </div>
          </div>

          <div class="branch-card-footer">
            <button
              class="btn-card-edit"
              @click="openEditWarehouseModal(wh)"
            >
              <Edit3 class="w-3.5 h-3.5" />
              <span>تعديل بيانات المستودع</span>
            </button>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <div v-else class="empty-state-card">
        <div class="empty-icon-wrap emerald">
          <Box class="w-8 h-8" />
        </div>
        <div class="space-y-1">
          <h3 class="text-base font-bold text-slate-800 dark:text-white">لم يتم تسجيل أي مستودعات بعد</h3>
          <p class="text-xs text-slate-500 max-w-md mx-auto">قم بإضافة المستودع الرئيسي أو المستودعات الفرعية لإدارة أرصدة المنتجات والشحنات.</p>
        </div>
        <button
          class="btn-emerald-gradient"
          @click="openCreateWarehouseModal"
        >
          <Plus class="w-4 h-4" />
          <span>إضافة مستودع الآن</span>
        </button>
      </div>
    </div>

    <!-- ── 7. Help Drawer ── -->
    <HelpDrawer
      v-model="showHelp"
      :page-title="locale === 'en' ? 'Branches & Warehouses Guide' : 'دليل إدارة الفروع والمستودعات'"
      :page-subtitle="locale === 'en' ? 'Multi-branch hierarchy, warehouse allocation, and FEFO waterfall dispatch priorities' : 'هيكلة الفروع المتعددة، تخصيص المستودعات وأولويات شلال الصرف المخزني'"
      :page-icon="BuildingIcon"
      header-gradient="linear-gradient(135deg, #101828 0%, #178553 100%)"
      :sections="helpSections"
      :tips="helpTips"
    />

    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <!-- ── MODAL 1: Create / Edit Branch ── -->
    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <Transition name="custom-modal-fade">
      <div v-if="branchModalVisible" class="custom-modal-backdrop" @click.self="branchModalVisible = false">
        <div class="custom-modal-container">
          <!-- Modal Header -->
          <div class="modal-top-bar">
            <div class="flex items-center gap-3">
              <div class="modal-icon-badge indigo">
                <BuildingIcon class="w-5 h-5 text-indigo-500" />
              </div>
              <div>
                <h3 class="modal-headline">{{ editingBranch ? 'تعديل بيانات الفرع' : 'إضافة فرع تشغيلي جديد' }}</h3>
                <p class="modal-subline">أدخل بيانات الفرع وكوده وتحديد ما إذا كان الفرع الرئيسي الافتراضي</p>
              </div>
            </div>
            <button class="modal-close-btn" @click="branchModalVisible = false">
              <X class="w-5 h-5" />
            </button>
          </div>

          <!-- Modal Body -->
          <form @submit.prevent="saveBranch" class="modal-form-body">
            <div class="form-field">
              <label class="field-label">اسم الفرع <span class="text-rose-500">*</span></label>
              <input
                v-model="branchForm.name"
                type="text"
                required
                class="field-input"
                placeholder="مثال: فرع المعادي"
              />
            </div>

            <div class="form-field">
              <label class="field-label">كود الفرع</label>
              <input
                v-model="branchForm.code"
                type="text"
                class="field-input font-mono uppercase"
                placeholder="مثال: MAADI-01"
              />
            </div>

            <div class="form-field">
              <label class="field-label">العنوان بالتفصيل</label>
              <input
                v-model="branchForm.address"
                type="text"
                class="field-input"
                placeholder="مثال: شارع النصر، المعادي، القاهرة"
              />
            </div>

            <div class="form-field">
              <label class="field-label">رقم الهاتف</label>
              <input
                v-model="branchForm.phone"
                type="text"
                class="field-input font-mono"
                placeholder="01012345678"
              />
            </div>

            <div class="form-switches-group">
              <label class="switch-checkbox-label">
                <input type="checkbox" v-model="branchForm.isDefault" class="custom-checkbox" />
                <span>تعيين كفرع رئيسي افتراضي للمنشأة</span>
              </label>

              <label v-if="editingBranch" class="switch-checkbox-label">
                <input type="checkbox" v-model="branchForm.isActive" class="custom-checkbox" />
                <span>حالة الفرع نشط</span>
              </label>
            </div>

            <!-- Modal Footer Actions -->
            <div class="modal-footer-actions">
              <button
                type="button"
                class="btn-modal-cancel"
                @click="branchModalVisible = false"
              >
                إلغاء
              </button>
              <button
                type="submit"
                class="btn-primary-gradient"
                :disabled="saving"
              >
                <RefreshCw v-if="saving" class="w-4 h-4 animate-spin" />
                <span>{{ saving ? 'جاري الحفظ...' : (editingBranch ? 'حفظ التعديلات' : 'إنشاء الفرع') }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>

    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <!-- ── MODAL 2: Create / Edit Warehouse ── -->
    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <Transition name="custom-modal-fade">
      <div v-if="warehouseModalVisible" class="custom-modal-backdrop" @click.self="warehouseModalVisible = false">
        <div class="custom-modal-container">
          <!-- Modal Header -->
          <div class="modal-top-bar">
            <div class="flex items-center gap-3">
              <div class="modal-icon-badge emerald">
                <Box class="w-5 h-5 text-emerald-500" />
              </div>
              <div>
                <h3 class="modal-headline">{{ editingWarehouse ? 'تعديل بيانات المستودع' : 'إضافة مستودع ومخزن جديد' }}</h3>
                <p class="modal-subline">تحديد تصنيف المخزن وموقعه لربطه بحركات المخزون والصرف</p>
              </div>
            </div>
            <button class="modal-close-btn" @click="warehouseModalVisible = false">
              <X class="w-5 h-5" />
            </button>
          </div>

          <!-- Modal Body -->
          <form @submit.prevent="saveWarehouse" class="modal-form-body">
            <div class="form-field">
              <label class="field-label">اسم المستودع <span class="text-rose-500">*</span></label>
              <input
                v-model="warehouseForm.name"
                type="text"
                required
                class="field-input"
                placeholder="مثال: مخزن الدقي الرئيسي"
              />
            </div>

            <div class="form-field">
              <label class="field-label">كود المستودع</label>
              <input
                v-model="warehouseForm.code"
                type="text"
                class="field-input font-mono uppercase"
                placeholder="مثال: WH-DOKKI-01"
              />
            </div>

            <!-- Styled Dropdown: Warehouse Type -->
            <div class="form-field">
              <label class="field-label">نوع وتصنيف المستودع <span class="text-rose-500">*</span></label>
              <Select
                v-model="warehouseForm.warehouseType"
                :options="warehouseTypeOptions"
                optionLabel="label"
                optionValue="value"
                placeholder="اختر نوع وتصنيف المستودع..."
                fluid
              >
                <template #value="{ value, placeholder }">
                  <div v-if="value" class="flex items-center gap-2">
                    <span class="text-sm">{{ warehouseTypeOptions.find(o => o.value === value)?.icon || '📦' }}</span>
                    <span class="font-bold text-xs text-slate-800 dark:text-slate-100">{{ warehouseTypeOptions.find(o => o.value === value)?.label }}</span>
                  </div>
                  <span v-else class="text-xs text-slate-400">{{ placeholder }}</span>
                </template>
                <template #option="{ option }">
                  <div class="flex items-start gap-2.5 py-1 w-full">
                    <span class="text-base shrink-0 mt-0.5">{{ option.icon }}</span>
                    <div class="flex flex-col">
                      <span class="font-bold text-xs text-slate-800 dark:text-slate-100">{{ option.label }}</span>
                      <span class="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{{ option.desc }}</span>
                    </div>
                  </div>
                </template>
              </Select>
            </div>

            <div class="form-field">
              <label class="field-label">الموقع الجغرافي / العنوان</label>
              <input
                v-model="warehouseForm.address"
                type="text"
                class="field-input"
                placeholder="مثال: الدور الأرضي / الغرفة رقم 3"
              />
            </div>

            <div class="form-switches-group">
              <label class="switch-checkbox-label">
                <input type="checkbox" v-model="warehouseForm.isDefault" class="custom-checkbox" />
                <span>تعيين كمستودع رئيسي افتراضي</span>
              </label>

              <label v-if="editingWarehouse" class="switch-checkbox-label">
                <input type="checkbox" v-model="warehouseForm.isActive" class="custom-checkbox" />
                <span>حالة المستودع نشط</span>
              </label>
            </div>

            <!-- Modal Footer Actions -->
            <div class="modal-footer-actions">
              <button
                type="button"
                class="btn-modal-cancel"
                @click="warehouseModalVisible = false"
              >
                إلغاء
              </button>
              <button
                type="submit"
                class="btn-emerald-gradient"
                :disabled="saving"
              >
                <RefreshCw v-if="saving" class="w-4 h-4 animate-spin" />
                <span>{{ saving ? 'جاري الحفظ...' : (editingWarehouse ? 'حفظ التعديلات' : 'إنشاء المستودع') }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>

    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <!-- ── MODAL 3: Link Warehouse to Branch ── -->
    <!-- ═══════════════════════════════════════════════════════════════════ -->
    <Transition name="custom-modal-fade">
      <div v-if="linkModalVisible" class="custom-modal-backdrop" @click.self="linkModalVisible = false">
        <div class="custom-modal-container">
          <!-- Modal Header -->
          <div class="modal-top-bar">
            <div class="flex items-center gap-3">
              <div class="modal-icon-badge purple">
                <Layers class="w-5 h-5 text-purple-500" />
              </div>
              <div>
                <h3 class="modal-headline">ربط مستودع بـ ({{ targetBranchForLink?.name || 'الفرع' }})</h3>
                <p class="modal-subline">ضبط أولوية الصرف التلقائي المتتابع لشلال المخزون (FEFO Waterfall)</p>
              </div>
            </div>
            <button class="modal-close-btn" @click="linkModalVisible = false">
              <X class="w-5 h-5" />
            </button>
          </div>

          <!-- Modal Body -->
          <form @submit.prevent="saveWarehouseLink" class="modal-form-body">
            <!-- Styled Dropdown: Target Warehouse -->
            <div class="form-field">
              <label class="field-label">المستودع المراد ربطه بالفرع <span class="text-rose-500">*</span></label>
              <Select
                v-model="linkForm.warehouseId"
                :options="warehouseDropdownOptions"
                optionLabel="label"
                optionValue="value"
                filter
                filterPlaceholder="ابحث باسم أو كود المخزن..."
                placeholder="اختر المستودع من القائمة..."
                fluid
              >
                <template #value="{ value, placeholder }">
                  <div v-if="value" class="flex items-center justify-between w-full">
                    <div class="flex items-center gap-2">
                      <span class="text-sm">{{ warehouseDropdownOptions.find(o => o.value === value)?.icon || '📦' }}</span>
                      <span class="font-bold text-xs text-slate-800 dark:text-slate-100">{{ warehouseDropdownOptions.find(o => o.value === value)?.name }}</span>
                      <span class="font-mono text-[10px] text-slate-400">({{ warehouseDropdownOptions.find(o => o.value === value)?.code }})</span>
                    </div>
                    <span class="text-[10px] px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-300 font-bold">
                      {{ warehouseDropdownOptions.find(o => o.value === value)?.typeLabel }}
                    </span>
                  </div>
                  <span v-else class="text-xs text-slate-400">{{ placeholder }}</span>
                </template>
                <template #option="{ option }">
                  <div class="flex items-center justify-between w-full py-1">
                    <div class="flex items-center gap-2">
                      <span class="text-base">{{ option.icon }}</span>
                      <div class="flex flex-col">
                        <span class="font-bold text-xs text-slate-800 dark:text-slate-100">{{ option.name }}</span>
                        <span class="font-mono text-[10px] text-slate-400">كود: {{ option.code }}</span>
                      </div>
                    </div>
                    <span class="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-bold">
                      {{ option.typeLabel }}
                    </span>
                  </div>
                </template>
              </Select>
            </div>

            <div class="form-field">
              <label class="field-label">أولوية السحب (Priority Waterfall)</label>
              <input
                v-model.number="linkForm.priority"
                type="number"
                min="1"
                max="10"
                required
                class="field-input font-mono"
              />
              <p class="field-hint">
                💡 الرقم 1 يعني استنزاف هذا المخزن أولاً بالكامل في فواتير ونقاط البيع قبل الانتقال للمخزن ذو الأولوية 2.
              </p>
            </div>

            <div class="form-switches-group">
              <label class="switch-checkbox-label">
                <input type="checkbox" v-model="linkForm.allowDirectSale" class="custom-checkbox" />
                <span>السماح بنقاط البيع والصرف المباشر من هذا المخزن</span>
              </label>
            </div>

            <!-- Modal Footer Actions -->
            <div class="modal-footer-actions">
              <button
                type="button"
                class="btn-modal-cancel"
                @click="linkModalVisible = false"
              >
                إلغاء
              </button>
              <button
                type="submit"
                class="btn-primary-gradient"
                :disabled="saving"
              >
                <RefreshCw v-if="saving" class="w-4 h-4 animate-spin" />
                <span>{{ saving ? 'جاري الربط...' : 'ربط وحفظ الأولوية' }}</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { apiGet, apiPost, apiPut, apiDelete } from "@/utilities/fetchApi";
import { useToastStore } from "@/stores/base/toastStore";
import HelpDrawer from "@/components/HelpDrawer.vue";
import Select from "@/volt/Select.vue";
import {
  Building2 as BuildingIcon,
  Layers,
  Box,
  Star,
  Plus,
  Edit3,
  Trash2,
  MapPin,
  Phone,
  HelpCircle,
  RefreshCw,
  CheckCircle2,
  ShieldCheck,
  Network,
  X
} from "lucide-vue-next";

const { locale } = useI18n();
const toastStore = useToastStore();
const activeTab = ref("branches"); // 'branches' | 'warehouses'
const branches = ref([]);
const warehouses = ref([]);
const loading = ref(false);
const saving = ref(false);
const showHelp = ref(false);

const isSuperAdminUser = computed(() => {
  const role = (localStorage.getItem("posRole") || localStorage.getItem("role") || "").toLowerCase();
  return role === "superadmin" ||
         sessionStorage.getItem("isImpersonated") === "true" ||
         !!localStorage.getItem("superAdminToken");
});

const defaultBranchName = computed(() => {
  const def = branches.value.find((b) => b.isDefault);
  return def ? def.name : (branches.value.length > 0 ? branches.value[0].name : "غير محدد");
});

const totalLinkedWarehousesCount = computed(() => {
  return branches.value.reduce((acc, b) => acc + (b.warehouses?.length || 0), 0);
});

const warehouseTypeOptions = computed(() => [
  {
    label: locale.value === 'en' ? "Central Main Warehouse" : "مستودع مركزي رئيسي (Central Main)",
    value: "Main",
    icon: "📦",
    desc: locale.value === 'en' ? "Primary hub for receiving shipments & distribution" : "المخزن الرئيسي لاستقبال الشحنات والتوزيع على الفروع"
  },
  {
    label: locale.value === 'en' ? "Branch Local Store" : "مستودع محلي للفرع (Local Store)",
    value: "Local",
    icon: "🏬",
    desc: locale.value === 'en' ? "Point of sale shelf storage" : "مخزن أرفف الفرع ونقاط البيع المباشر الفوري"
  },
  {
    label: locale.value === 'en' ? "Quarantine & Recalls" : "مستودع حجر وسحب أصناف (Quarantine)",
    value: "Quarantine",
    icon: "🛡️",
    desc: locale.value === 'en' ? "Isolated facility for damages & recalls" : "مخزن معزول للمرتجعات والتوالف والأدوية المسحوبة"
  }
]);

const warehouseDropdownOptions = computed(() => {
  return warehouses.value.map(w => ({
    value: w.id,
    name: w.name,
    code: w.code,
    label: `${w.name} (${w.code})`,
    typeLabel: getWarehouseTypeLabel(w.warehouseType),
    icon: w.warehouseType === 'Main' ? '📦' : (w.warehouseType === 'Quarantine' ? '🛡️' : '🏬')
  }));
});

const helpSections = computed(() => {
  const isAr = locale.value !== "en";
  return [
    {
      title: isAr ? "هيكل الفروع والمستودعات" : "Branches & Warehouses Hierarchy",
      icon: BuildingIcon,
      color: "rgba(23, 133, 83, 0.12)",
      iconColor: "#178553",
      steps: [
        {
          title: isAr ? "إدارة الفروع" : "Branch Management",
          desc: isAr
            ? "تعريف الفروع التشغيلية المستقلة، العناوين، وتعيين الفرع الرئيسي الافتراضي."
            : "Define operational branches, locations, and designate the default headquarters branch."
        },
        {
          title: isAr ? "تصنيف المستودعات" : "Warehouse Classification",
          desc: isAr
            ? "إنشاء مستودعات مركزية رئيسية (Main)، مستودعات أرفف فرعية (Local)، ومستودعات حجر (Quarantine)."
            : "Categorize storage into Central Main, Local Store, or Quarantine facilities."
        }
      ]
    },
    {
      title: isAr ? "أولوية شلال الصرف (FEFO Waterfall)" : "Dispatch Waterfall Priority",
      icon: Layers,
      color: "rgba(99, 102, 241, 0.12)",
      iconColor: "#6366f1",
      steps: [
        {
          title: isAr ? "ربط المستودع بالفرع" : "Link Warehouse to Branch",
          desc: isAr
            ? "ربط المخازن المتاحة لكل فرع مع تعيين رقم أولوية السحب (1 ثم 2 ثم 3)."
            : "Assign accessible warehouses per branch with numerical priority ranking."
        },
        {
          title: isAr ? "الصرف التلقائي المتتابع" : "Sequential Stock Depletion",
          desc: isAr
            ? "يتم خصم مبيعات الكاشير تلقائياً من المخزن ذو الأولوية 1 بالكامل قبل الانتقال للأولوية التالية."
            : "POS sales deplete stock from priority 1 first before draining subsequent stores."
        }
      ]
    }
  ];
});

const helpTips = computed(() => {
  return locale.value !== "en"
    ? [
        "الفرع المعلم كـ (افتراضي) هو الفرع الذي ترتبط به العمليات التلقائية حال عدم التحديد.",
        "تأكد من تفعيل خيار (السماح بنقاط البيع والصرف المباشر) للمخازن المخصصة للبيع الفوري.",
        "مستودعات الحجر الصحي (Quarantine) مخصصة للأدوية المسحوبة والتوالف وتمنع البيع المباشر."
      ]
    : [
        "The Default Branch serves as the primary system fallback for unassigned transactions.",
        "Ensure 'Allow POS Direct Sales' is enabled for warehouses intended for cashier dispatch.",
        "Quarantine warehouses are isolated for recalls/damages and strictly prevent direct POS sales."
      ];
});

const getWarehouseTypeLabel = (type) => {
  if (type === "Main") return "مستودع مركزي رئيسي";
  if (type === "Local") return "مستودع محلي للفرع";
  if (type === "Quarantine") return "مستودع حجر أدوية";
  return type || "مستودع";
};

// ── Modals State ──
const branchModalVisible = ref(false);
const editingBranch = ref(null);
const branchForm = ref({ name: "", code: "", address: "", phone: "", isDefault: false, isActive: true });

const warehouseModalVisible = ref(false);
const editingWarehouse = ref(null);
const warehouseForm = ref({ name: "", code: "", warehouseType: "Main", address: "", isDefault: false, isActive: true });

const linkModalVisible = ref(false);
const targetBranchForLink = ref(null);
const linkForm = ref({ warehouseId: null, priority: 1, allowDirectSale: true });

async function loadData() {
  loading.value = true;
  try {
    const [bRes, wRes] = await Promise.all([
      apiGet("/branches"),
      apiGet("/warehouses")
    ]);
    branches.value = Array.isArray(bRes.data) ? bRes.data : [];
    warehouses.value = Array.isArray(wRes.data) ? wRes.data : [];
  } catch (err) {
    console.error("Failed to load branches/warehouses", err);
    toastStore.addErrorToast(err.response?.data?.message || "حدث خطأ أثناء تحميل بيانات الفروع والمستودعات");
  } finally {
    loading.value = false;
  }
}

function openCreateBranchModal() {
  editingBranch.value = null;
  branchForm.value = {
    name: "",
    code: "",
    address: "",
    phone: "",
    isDefault: branches.value.length === 0,
    isActive: true
  };
  branchModalVisible.value = true;
}

function openEditBranchModal(branch) {
  editingBranch.value = branch;
  branchForm.value = {
    name: branch.name,
    code: branch.code,
    address: branch.address || "",
    phone: branch.phone || "",
    isDefault: branch.isDefault,
    isActive: branch.isActive
  };
  branchModalVisible.value = true;
}

async function saveBranch() {
  if (!branchForm.value.name?.trim()) {
    toastStore.addWarningToast("يرجى إدخال اسم الفرع");
    return;
  }
  saving.value = true;
  try {
    if (editingBranch.value) {
      await apiPut(`/branches/${editingBranch.value.id}`, branchForm.value);
      toastStore.addSuccessToast("تم تحديث بيانات الفرع بنجاح");
    } else {
      await apiPost("/branches", branchForm.value);
      toastStore.addSuccessToast("تم إنشاء الفرع بنجاح");
    }
    branchModalVisible.value = false;
    await loadData();
  } catch (err) {
    toastStore.addErrorToast(err.response?.data?.message || "فشلت عملية حفظ الفرع");
  } finally {
    saving.value = false;
  }
}

function openCreateWarehouseModal() {
  editingWarehouse.value = null;
  warehouseForm.value = {
    name: "",
    code: "",
    warehouseType: "Main",
    address: "",
    isDefault: warehouses.value.length === 0,
    isActive: true
  };
  warehouseModalVisible.value = true;
}

function openEditWarehouseModal(wh) {
  editingWarehouse.value = wh;
  warehouseForm.value = {
    name: wh.name,
    code: wh.code,
    warehouseType: wh.warehouseType || "Main",
    address: wh.address || wh.location || "",
    isDefault: wh.isDefault,
    isActive: wh.isActive
  };
  warehouseModalVisible.value = true;
}

async function saveWarehouse() {
  if (!warehouseForm.value.name?.trim()) {
    toastStore.addWarningToast("يرجى إدخال اسم المستودع");
    return;
  }
  saving.value = true;
  try {
    if (editingWarehouse.value) {
      await apiPut(`/warehouses/${editingWarehouse.value.id}`, warehouseForm.value);
      toastStore.addSuccessToast("تم تحديث بيانات المستودع بنجاح");
    } else {
      await apiPost("/warehouses", warehouseForm.value);
      toastStore.addSuccessToast("تم إنشاء المستودع بنجاح");
    }
    warehouseModalVisible.value = false;
    await loadData();
  } catch (err) {
    toastStore.addErrorToast(err.response?.data?.message || "فشلت عملية حفظ المستودع");
  } finally {
    saving.value = false;
  }
}

function openLinkWarehouseModal(branch) {
  targetBranchForLink.value = branch;
  const nextPriority = (branch.warehouses?.length || 0) + 1;
  const availableWh = warehouses.value.find((w) => !branch.warehouses?.some((bw) => bw.warehouseId === w.id));
  linkForm.value = {
    warehouseId: availableWh ? availableWh.id : (warehouses.value[0]?.id || null),
    priority: nextPriority,
    allowDirectSale: true
  };
  linkModalVisible.value = true;
}

async function saveWarehouseLink() {
  if (!linkForm.value.warehouseId) {
    toastStore.addWarningToast("يرجى اختيار المستودع المراد ربطه");
    return;
  }
  saving.value = true;
  try {
    await apiPost(`/branches/${targetBranchForLink.value.id}/warehouses`, linkForm.value);
    toastStore.addSuccessToast("تم ربط المستودع بالفرع وضبط أولوية الصرف بنجاح");
    linkModalVisible.value = false;
    await loadData();
  } catch (err) {
    toastStore.addErrorToast(err.response?.data?.message || "فشل ربط المستودع بالفرع");
  } finally {
    saving.value = false;
  }
}

async function unlinkWarehouse(branchId, warehouseId) {
  try {
    await apiDelete(`/branches/${branchId}/warehouses/${warehouseId}`);
    toastStore.addSuccessToast("تم إلغاء ربط المستودع من هذا الفرع");
    await loadData();
  } catch (err) {
    toastStore.addErrorToast("فشل إلغاء ربط المستودع");
  }
}

onMounted(() => {
  loadData();
});
</script>

<style scoped>
/* ── Theme & Layout Variables ── */
.branches-management-root {
  font-family: inherit;
  color: var(--color-text-main, #0f172a);
}

/* ── Hero Header ── */
.hero-header-card {
  background: var(--color-card-bg, #ffffff);
  border: 1px solid var(--color-border-subtle, rgba(226, 232, 240, 0.8));
  border-radius: 20px;
  padding: 1.5rem 1.75rem;
  box-shadow: 0 4px 20px -4px rgba(0, 0, 0, 0.05);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1.5rem;
  flex-wrap: wrap;
}

:global(.dark) .hero-header-card {
  background: #1e293b;
  border-color: rgba(51, 65, 85, 0.8);
}

.hero-content {
  display: flex;
  align-items: center;
  gap: 1.25rem;
}

.hero-icon-wrap {
  width: 52px;
  height: 52px;
  border-radius: 16px;
  background: linear-gradient(135deg, rgba(99, 102, 241, 0.15) 0%, rgba(79, 70, 229, 0.1) 100%);
  border: 1px solid rgba(99, 102, 241, 0.25);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.hero-title {
  font-size: 1.35rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
  line-height: 1.3;
}

:global(.dark) .hero-title {
  color: #f8fafc;
}

.hero-badge {
  font-size: 0.7rem;
  font-weight: 700;
  font-family: monospace;
  background: rgba(99, 102, 241, 0.1);
  color: #6366f1;
  padding: 0.2rem 0.6rem;
  border-radius: 9999px;
  border: 1px solid rgba(99, 102, 241, 0.25);
}

.hero-subtitle {
  font-size: 0.78rem;
  color: #64748b;
  margin-top: 0.25rem;
}

:global(.dark) .hero-subtitle {
  color: #94a3b8;
}

.hero-actions {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  flex-wrap: wrap;
}

.btn-icon-secondary {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  color: #64748b;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s ease;
}

:global(.dark) .btn-icon-secondary {
  background: #0f172a;
  border-color: #334155;
  color: #94a3b8;
}

.btn-icon-secondary:hover {
  background: #e2e8f0;
  color: #0f172a;
  transform: translateY(-1px);
}

:global(.dark) .btn-icon-secondary:hover {
  background: #1e293b;
  color: #f8fafc;
}

.btn-secondary-link {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.65rem 1.15rem;
  border-radius: 12px;
  font-size: 0.82rem;
  font-weight: 700;
  background: #f1f5f9;
  border: 1px solid #e2e8f0;
  color: #334155;
  text-decoration: none;
  transition: all 0.2s ease;
}

:global(.dark) .btn-secondary-link {
  background: #0f172a;
  border-color: #334155;
  color: #cbd5e1;
}

.btn-secondary-link:hover {
  background: #e2e8f0;
  color: #0f172a;
}

:global(.dark) .btn-secondary-link:hover {
  background: #1e293b;
  color: #ffffff;
}

.btn-primary-gradient {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.65rem 1.25rem;
  border-radius: 12px;
  background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%);
  color: #ffffff;
  font-size: 0.85rem;
  font-weight: 700;
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 4px 14px rgba(99, 102, 241, 0.35);
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.btn-primary-gradient:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(99, 102, 241, 0.5);
  background: linear-gradient(135deg, #7073f3 0%, #5b53ed 100%);
}

.btn-emerald-gradient {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.65rem 1.25rem;
  border-radius: 12px;
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  color: #ffffff;
  font-size: 0.85rem;
  font-weight: 700;
  border: 1px solid rgba(255, 255, 255, 0.2);
  box-shadow: 0 4px 14px rgba(16, 185, 129, 0.35);
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
}

.btn-emerald-gradient:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 20px rgba(16, 185, 129, 0.5);
  background: linear-gradient(135deg, #1cc78d 0%, #08a374 100%);
}

/* ── KPI Metric Cards ── */
.kpi-metric-card {
  background: var(--color-card-bg, #ffffff);
  border: 1px solid var(--color-border-subtle, rgba(226, 232, 240, 0.8));
  border-radius: 18px;
  padding: 1.15rem 1.25rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.03);
  position: relative;
  overflow: hidden;
}

:global(.dark) .kpi-metric-card {
  background: #1e293b;
  border-color: rgba(51, 65, 85, 0.8);
}

.kpi-icon-box {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.kpi-icon-box.indigo { background: rgba(99, 102, 241, 0.12); color: #6366f1; }
.kpi-icon-box.emerald { background: rgba(16, 185, 129, 0.12); color: #10b981; }
.kpi-icon-box.amber { background: rgba(245, 158, 11, 0.12); color: #f59e0b; }
.kpi-icon-box.purple { background: rgba(168, 85, 247, 0.12); color: #a855f7; }

.kpi-info {
  display: flex;
  flex-direction: column;
}

.kpi-label {
  font-size: 0.72rem;
  color: #64748b;
  font-weight: 600;
}

:global(.dark) .kpi-label {
  color: #94a3b8;
}

.kpi-val {
  font-size: 1.35rem;
  font-weight: 800;
  color: #0f172a;
  line-height: 1.2;
}

:global(.dark) .kpi-val {
  color: #f8fafc;
}

/* ── Tabs Navigation ── */
.tabs-nav-bar {
  display: flex;
  gap: 0.5rem;
  border-bottom: 2px solid #e2e8f0;
  padding-bottom: 2px;
}

:global(.dark) .tabs-nav-bar {
  border-color: #334155;
}

.tab-nav-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  padding: 0.75rem 1.4rem;
  border-radius: 12px 12px 0 0;
  font-size: 0.85rem;
  font-weight: 700;
  color: #64748b;
  background: transparent;
  border: none;
  cursor: pointer;
  transition: all 0.2s ease;
  position: relative;
}

:global(.dark) .tab-nav-btn {
  color: #94a3b8;
}

.tab-nav-btn.is-active {
  color: #4f46e5;
  background: #ffffff;
  box-shadow: 0 -2px 10px rgba(0, 0, 0, 0.04);
}

:global(.dark) .tab-nav-btn.is-active {
  color: #818cf8;
  background: #1e293b;
}

.tab-nav-btn.is-active::after {
  content: "";
  position: absolute;
  bottom: -2px;
  left: 0;
  right: 0;
  height: 3px;
  background: #4f46e5;
  border-radius: 3px 3px 0 0;
}

:global(.dark) .tab-nav-btn.is-active::after {
  background: #818cf8;
}

/* ── Branch Cards ── */
.branch-card, .warehouse-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 20px;
  overflow: hidden;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.03);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  position: relative;
  transition: all 0.25s ease;
}

:global(.dark) .branch-card, :global(.dark) .warehouse-card {
  background: #1e293b;
  border-color: #334155;
}

.branch-card:hover, .warehouse-card:hover {
  transform: translateY(-3px);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.07);
}

.branch-card.is-default-branch {
  border-color: rgba(245, 158, 11, 0.4);
}

.default-badge-ribbon {
  position: absolute;
  top: 0;
  left: 0;
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
  color: #ffffff;
  font-size: 0.68rem;
  font-weight: 700;
  padding: 0.25rem 0.75rem;
  border-radius: 0 0 12px 0;
  display: flex;
  align-items: center;
  gap: 0.35rem;
  box-shadow: 0 2px 8px rgba(245, 158, 11, 0.3);
}

.default-badge-ribbon.emerald {
  background: linear-gradient(135deg, #10b981 0%, #059669 100%);
  box-shadow: 0 2px 8px rgba(16, 185, 129, 0.3);
}

.branch-card-body, .warehouse-card-body {
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.branch-heading {
  font-size: 1.05rem;
  font-weight: 800;
  color: #0f172a;
  display: flex;
  align-items: center;
  gap: 0.5rem;
}

:global(.dark) .branch-heading {
  color: #f8fafc;
}

.branch-code-chip {
  font-size: 0.72rem;
  padding: 0.15rem 0.5rem;
  border-radius: 6px;
  background: #f1f5f9;
  color: #475569;
}

:global(.dark) .branch-code-chip {
  background: #334155;
  color: #cbd5e1;
}

.branch-meta-row {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.75rem;
  color: #64748b;
  margin-top: 0.35rem;
}

:global(.dark) .branch-meta-row {
  color: #94a3b8;
}

.status-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.72rem;
  font-weight: 700;
}

.status-chip.active {
  background: rgba(16, 185, 129, 0.1);
  color: #059669;
}

.status-chip.inactive {
  background: rgba(239, 68, 68, 0.1);
  color: #dc2626;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

/* ── Waterfall Box ── */
.waterfall-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 14px;
  padding: 0.9rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

:global(.dark) .waterfall-box {
  background: #0f172a;
  border-color: #334155;
}

.waterfall-box-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.waterfall-title {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  font-size: 0.74rem;
  font-weight: 700;
  color: #475569;
}

:global(.dark) .waterfall-title {
  color: #cbd5e1;
}

.btn-link-sm {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  font-size: 0.72rem;
  font-weight: 800;
  color: #4f46e5;
  background: transparent;
  border: none;
  cursor: pointer;
}

:global(.dark) .btn-link-sm {
  color: #818cf8;
}

.btn-link-sm:hover {
  text-decoration: underline;
}

.wh-item-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.45rem 0.65rem;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 10px;
  font-size: 0.74rem;
}

:global(.dark) .wh-item-row {
  background: #1e293b;
  border-color: #334155;
}

.priority-badge {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: rgba(99, 102, 241, 0.15);
  color: #4f46e5;
  font-weight: 800;
  font-size: 0.7rem;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

:global(.dark) .priority-badge {
  background: rgba(99, 102, 241, 0.3);
  color: #a5b4fc;
}

.wh-item-name {
  font-weight: 700;
  color: #1e293b;
}

:global(.dark) .wh-item-name {
  color: #f1f5f9;
}

.wh-item-code {
  font-size: 0.65rem;
  color: #94a3b8;
}

.direct-sale-chip {
  font-size: 0.65rem;
  font-weight: 700;
  color: #059669;
  background: rgba(16, 185, 129, 0.1);
  padding: 0.15rem 0.45rem;
  border-radius: 6px;
}

.btn-unlink-trash {
  color: #ef4444;
  padding: 0.2rem;
  border-radius: 6px;
  background: transparent;
  border: none;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-unlink-trash:hover {
  background: rgba(239, 68, 68, 0.15);
}

.empty-wh-msg {
  text-align: center;
  padding: 0.5rem;
  font-size: 0.72rem;
  color: #94a3b8;
  font-style: italic;
}

.batches-count-pill {
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 0.65rem 0.85rem;
  font-size: 0.75rem;
}

:global(.dark) .batches-count-pill {
  background: #0f172a;
  border-color: #334155;
}

/* ── Card Footer ── */
.branch-card-footer {
  padding: 0.85rem 1.5rem;
  border-top: 1px solid #f1f5f9;
  background: #fafafa;
  display: flex;
  align-items: center;
  justify-content: flex-end;
}

:global(.dark) .branch-card-footer {
  border-color: #334155;
  background: #192231;
}

.btn-card-edit {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.45rem 0.85rem;
  border-radius: 8px;
  font-size: 0.75rem;
  font-weight: 700;
  color: #475569;
  background: #ffffff;
  border: 1px solid #cbd5e1;
  cursor: pointer;
  transition: all 0.15s ease;
}

:global(.dark) .btn-card-edit {
  background: #1e293b;
  border-color: #475569;
  color: #cbd5e1;
}

.btn-card-edit:hover {
  background: #f1f5f9;
  color: #0f172a;
}

:global(.dark) .btn-card-edit:hover {
  background: #334155;
  color: #ffffff;
}

/* ── Empty State Card ── */
.empty-state-card {
  text-align: center;
  padding: 4rem 2rem;
  background: #ffffff;
  border: 2px dashed #cbd5e1;
  border-radius: 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.25rem;
}

:global(.dark) .empty-state-card {
  background: #1e293b;
  border-color: #475569;
}

.empty-icon-wrap {
  width: 64px;
  height: 64px;
  border-radius: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.empty-icon-wrap.indigo { background: rgba(99, 102, 241, 0.12); color: #6366f1; }
.empty-icon-wrap.emerald { background: rgba(16, 185, 129, 0.12); color: #10b981; }

/* ═════════════════════════════════════════════════════════════════════ */
/* ── ULTRA-SOLID CUSTOM MODALS (100% OPAQUE & GLITCH-FREE) ── */
/* ═════════════════════════════════════════════════════════════════════ */
.custom-modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.75);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1.25rem;
}

.custom-modal-container {
  background: #ffffff !important;
  color: #0f172a;
  border: 1px solid #e2e8f0;
  border-radius: 24px;
  box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.35);
  width: 100%;
  max-width: 480px;
  overflow: visible;
  display: flex;
  flex-direction: column;
}

:global(.dark) .custom-modal-container {
  background: #0f172a !important;
  color: #f8fafc;
  border-color: #334155;
  box-shadow: 0 25px 60px -15px rgba(0, 0, 0, 0.7);
}

.modal-top-bar {
  padding: 1.25rem 1.5rem;
  border-bottom: 1px solid #f1f5f9;
  background: #fafafa;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 1rem;
  border-radius: 24px 24px 0 0;
}

:global(.dark) .modal-top-bar {
  background: #1e293b;
  border-color: #334155;
}

.modal-icon-badge {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.modal-icon-badge.indigo { background: rgba(99, 102, 241, 0.15); }
.modal-icon-badge.emerald { background: rgba(16, 185, 129, 0.15); }
.modal-icon-badge.purple { background: rgba(168, 85, 247, 0.15); }

.modal-headline {
  font-size: 1.05rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
}

:global(.dark) .modal-headline {
  color: #f8fafc;
}

.modal-subline {
  font-size: 0.72rem;
  color: #64748b;
  margin-top: 0.2rem;
}

:global(.dark) .modal-subline {
  color: #94a3b8;
}

.modal-close-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  background: transparent;
  border: none;
  color: #94a3b8;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.15s ease;
}

.modal-close-btn:hover {
  background: #e2e8f0;
  color: #0f172a;
}

:global(.dark) .modal-close-btn:hover {
  background: #334155;
  color: #ffffff;
}

.modal-form-body {
  padding: 1.5rem;
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.field-label {
  font-size: 0.78rem;
  font-weight: 700;
  color: #334155;
}

:global(.dark) .field-label {
  color: #cbd5e1;
}

.field-input {
  width: 100%;
  padding: 0.7rem 0.95rem;
  border-radius: 12px;
  border: 1px solid #cbd5e1;
  background: #ffffff;
  color: #0f172a;
  font-size: 0.85rem;
  outline: none;
  transition: all 0.2s ease;
}

:global(.dark) .field-input {
  background: #1e293b;
  border-color: #475569;
  color: #f8fafc;
}

.field-input:focus {
  border-color: #6366f1;
  box-shadow: 0 0 0 3px rgba(99, 102, 241, 0.15);
}

.field-hint {
  font-size: 0.68rem;
  color: #64748b;
  line-height: 1.4;
  margin-top: 0.2rem;
}

:global(.dark) .field-hint {
  color: #94a3b8;
}

.form-switches-group {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
  padding-top: 0.5rem;
  border-top: 1px solid #f1f5f9;
}

:global(.dark) .form-switches-group {
  border-color: #334155;
}

.switch-checkbox-label {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  font-size: 0.78rem;
  font-weight: 600;
  color: #334155;
  cursor: pointer;
}

:global(.dark) .switch-checkbox-label {
  color: #cbd5e1;
}

.custom-checkbox {
  width: 18px;
  height: 18px;
  border-radius: 6px;
  accent-color: #4f46e5;
  cursor: pointer;
}

.modal-footer-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.75rem;
  padding-top: 1rem;
  border-top: 1px solid #f1f5f9;
  margin-top: 0.5rem;
}

:global(.dark) .modal-footer-actions {
  border-color: #334155;
}

.btn-modal-cancel {
  padding: 0.65rem 1.15rem;
  border-radius: 12px;
  font-size: 0.82rem;
  font-weight: 700;
  color: #64748b;
  background: transparent;
  border: 1px solid transparent;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-modal-cancel:hover {
  background: #f1f5f9;
  color: #0f172a;
}

:global(.dark) .btn-modal-cancel:hover {
  background: #334155;
  color: #ffffff;
}

/* ── Modal Transitions ── */
.custom-modal-fade-enter-active,
.custom-modal-fade-leave-active {
  transition: all 0.25s cubic-bezier(0.4, 0, 0.2, 1);
}

.custom-modal-fade-enter-from,
.custom-modal-fade-leave-to {
  opacity: 0;
}

.custom-modal-fade-enter-from .custom-modal-container,
.custom-modal-fade-leave-to .custom-modal-container {
  transform: scale(0.95) translateY(10px);
}
</style>
