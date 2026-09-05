<template>
  <div class="p-4 md:p-6 space-y-6 max-w-7xl mx-auto hierarchy-page-root">
    <!-- ── 1. Executive Header ── -->
    <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-slate-800 p-6 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700">
      <div>
        <div class="flex items-center gap-2.5 flex-wrap">
          <div class="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <Network class="w-6 h-6" />
          </div>
          <h1 class="text-2xl font-black text-slate-900 dark:text-white">
            الهيكل الشجري وسلاسل الإمداد (Multi-Chain & Topology Control)
          </h1>
          <span class="text-xs font-bold font-mono bg-indigo-100 text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-300 px-2.5 py-0.5 rounded-full border border-indigo-200 dark:border-indigo-800">
            Super Admin Control Center
          </span>
        </div>
        <p class="text-slate-500 dark:text-slate-400 mt-1.5 text-xs md:text-sm">
          مركز القيادة المباشر لإدارة وتوسعة وتعطيل الفروع والمستودعات وسلاسل التوريد لكافة منشآت المنظومة
        </p>
      </div>

      <div class="flex items-center gap-3 flex-wrap">
        <!-- Search filter -->
        <div class="relative">
          <input
            v-model="searchQuery"
            type="text"
            placeholder="بحث عن سلسلة، متجر، فرع، أو مخزن..."
            class="text-xs bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 pr-9 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 w-64"
          />
          <Search class="w-4 h-4 text-slate-400 absolute top-2.5 right-3" />
        </div>

        <button
          class="btn-icon-secondary"
          @click="loadTree"
          :disabled="loading"
          title="تحديث الهيكل لحظياً"
        >
          <RefreshCw class="w-4 h-4" :class="{ 'animate-spin': loading }" />
          <span class="text-xs font-bold mr-1">تحديث</span>
        </button>
      </div>
    </div>

    <!-- ── 2. Stats Summary Row ── -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4">
      <div class="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
          <Globe class="w-5 h-5" />
        </div>
        <div>
          <div class="text-[11px] text-slate-400 font-semibold">سلاسل المنشآت (Chains)</div>
          <div class="text-xl font-bold text-slate-900 dark:text-white font-mono">{{ chains.length }}</div>
        </div>
      </div>

      <div class="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400 flex items-center justify-center">
          <Building2 class="w-5 h-5" />
        </div>
        <div>
          <div class="text-[11px] text-slate-400 font-semibold">إجمالي المتاجر والمنشآت</div>
          <div class="text-xl font-bold text-slate-900 dark:text-white font-mono">{{ totalTenantsCount }}</div>
        </div>
      </div>

      <div class="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
          <GitBranch class="w-5 h-5" />
        </div>
        <div>
          <div class="text-[11px] text-slate-400 font-semibold">الفروع التشغيلية المعتمدة</div>
          <div class="text-xl font-bold text-slate-900 dark:text-white font-mono">{{ totalBranchesCount }}</div>
        </div>
      </div>

      <div class="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-2xs flex items-center gap-3">
        <div class="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-900/30 text-amber-600 dark:text-amber-400 flex items-center justify-center">
          <Package class="w-5 h-5" />
        </div>
        <div>
          <div class="text-[11px] text-slate-400 font-semibold">المستودعات وسلاسل التوريد</div>
          <div class="text-xl font-bold text-slate-900 dark:text-white font-mono">{{ totalWarehousesCount }}</div>
        </div>
      </div>
    </div>

    <!-- ── 3. Guidance Banner ── -->
    <div class="bg-gradient-to-r from-indigo-500/10 via-blue-500/5 to-purple-500/10 border border-indigo-200/60 dark:border-indigo-800/60 rounded-2xl p-4 shadow-2xs">
      <div class="flex items-center justify-between flex-wrap gap-3">
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Sparkles class="w-5 h-5" />
          </div>
          <div>
            <h4 class="text-xs font-bold text-slate-900 dark:text-white">التحكم المباشر للمنصة: تزويد، تفعيل، وتعطيل الفروع والمستودعات</h4>
            <p class="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
              يمكنك من هذه الشاشة إضافة فروع أو مخازن جديدة لأي متجر بضغطة زر، تفعيل أو تعطيل أي فرع فورياً، وضبط روابط السحب المخزني.
            </p>
          </div>
        </div>
      </div>
    </div>

    <!-- ── 4. Loading State ── -->
    <div v-if="loading && chains.length === 0 && standaloneTenants.length === 0" class="text-center py-16 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700">
      <RefreshCw class="w-8 h-8 text-indigo-500 animate-spin mx-auto mb-3" />
      <p class="text-sm font-bold text-slate-700 dark:text-slate-300">جاري بناء الهيكل الشجري للمنصة...</p>
    </div>

    <!-- ── 5. Tree Content ── -->
    <div v-else class="space-y-6">
      <!-- 5.1 Chains Section -->
      <div
        v-for="chain in filteredChains"
        :key="chain.id"
        class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden"
      >
        <!-- Chain Level Bar -->
        <div class="bg-gradient-to-r from-indigo-950 via-indigo-900 to-indigo-800 text-white p-4 px-6 flex items-center justify-between flex-wrap gap-2">
          <div class="flex items-center gap-3">
            <span class="p-2 bg-white/10 rounded-xl backdrop-blur-sm"><Globe class="w-5 h-5 text-indigo-300" /></span>
            <div>
              <h2 class="text-base md:text-lg font-black">{{ chain.name }}</h2>
              <span class="text-xs text-indigo-200 font-mono">سلسلة قابضة كود: {{ chain.code }}</span>
            </div>
          </div>
          <span class="text-xs font-bold bg-white/15 px-3 py-1 rounded-full border border-white/20">
            {{ chain.tenants?.length || 0 }} متاجر / منشآت تابعة
          </span>
        </div>

        <!-- Tenants inside Chain -->
        <div class="p-4 md:p-6 space-y-6">
          <div
            v-for="tenant in chain.tenants"
            :key="tenant.id"
            class="tenant-node-card border border-slate-200 dark:border-slate-700 rounded-2xl p-5 bg-slate-50/60 dark:bg-slate-900/40 space-y-4"
          >
            <!-- Tenant Header & Action Buttons -->
            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-700">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-lg">
                  {{ tenant.name.slice(0, 1) }}
                </div>
                <div>
                  <h3 class="font-bold text-sm md:text-base text-slate-900 dark:text-white flex items-center gap-2">
                    {{ tenant.name }}
                    <span class="text-xs font-mono text-slate-500 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">({{ tenant.code }})</span>
                  </h3>
                  <div class="text-xs text-slate-400 mt-0.5">
                    {{ tenant.businessType || 'متجر تجاري' }} • {{ tenant.branches?.length || 0 }} فروع • {{ tenant.warehouses?.length || 0 }} مستودعات
                  </div>
                </div>
              </div>

              <!-- Tenant Direct Management Actions -->
              <div class="flex items-center gap-2 flex-wrap">
                <button
                  class="btn-action-primary"
                  @click="openCreateBranchModal(tenant)"
                  title="إضافة فرع جديد لهذا المتجر"
                >
                  <Plus class="w-3.5 h-3.5" />
                  <span>+ فرع للمتجر</span>
                </button>

                <button
                  class="btn-action-emerald"
                  @click="openCreateWarehouseModal(tenant)"
                  title="إضافة مستودع جديد لهذا المتجر"
                >
                  <Package class="w-3.5 h-3.5" />
                  <span>+ مستودع للمتجر</span>
                </button>

                <button
                  class="btn-action-subtle"
                  @click="router.push('/admin/tenants/' + tenant.id)"
                  title="فتح صفحة المتجر الكاملة"
                >
                  <SlidersHorizontal class="w-3.5 h-3.5" />
                  <span>إدارة المتجر</span>
                </button>

                <button
                  class="btn-action-info"
                  @click="impersonate(tenant.id, null, tenant.name)"
                  title="الدخول الفوري بصفة مدير المنشأة"
                >
                  <ExternalLink class="w-3.5 h-3.5" />
                  <span>دخول كمدير</span>
                </button>
              </div>
            </div>

            <!-- Branches Grid under Tenant -->
            <div class="space-y-2">
              <div class="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                <span class="flex items-center gap-1.5">
                  <GitBranch class="w-3.5 h-3.5 text-indigo-500" />
                  <span>الفروع التشغيلية ومنافذ البيع ({{ tenant.branches?.length || 0 }})</span>
                </span>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                <div
                  v-for="branch in tenant.branches"
                  :key="branch.id"
                  class="branch-tree-card"
                  :class="{ 'is-default': branch.isDefault, 'is-inactive': !branch.isActive }"
                >
                  <!-- Default Ribbon -->
                  <div v-if="branch.isDefault" class="branch-default-ribbon">
                    <Star class="w-3 h-3 fill-current" />
                    <span>الفرع الرئيسي الافتراضي</span>
                  </div>

                  <!-- Header: Name, Code, Active Toggle -->
                  <div class="flex items-start justify-between gap-2 pt-2">
                    <div>
                      <h4 class="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                        {{ branch.name }}
                        <span class="text-[11px] font-mono text-slate-400">({{ branch.code }})</span>
                      </h4>
                      <p v-if="branch.address" class="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                        <MapPin class="w-3 h-3 text-slate-400 shrink-0" />
                        <span class="truncate max-w-[170px]">{{ branch.address }}</span>
                      </p>
                    </div>

                    <!-- ⚡ 1-Click Toggle Active / Inactive Button -->
                    <button
                      class="branch-toggle-pill"
                      :class="branch.isActive ? 'is-active' : 'is-inactive'"
                      @click="toggleBranchActive(tenant, branch)"
                      :title="branch.isActive ? 'انقر لتعطيل هذا الفرع' : 'انقر لتفعيل هذا الفرع'"
                    >
                      <span class="status-dot"></span>
                      <span>{{ branch.isActive ? 'نشط' : 'معطل' }}</span>
                    </button>
                  </div>

                  <!-- Linked Warehouses Box -->
                  <div class="linked-warehouses-mini-box">
                    <div class="flex items-center justify-between mb-1.5">
                      <span class="text-[11px] font-bold text-slate-600 dark:text-slate-300">شلال الصرف (FEFO):</span>
                      <button
                        class="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                        @click="openLinkWarehouseModal(tenant, branch)"
                      >
                        + ربط مخزن
                      </button>
                    </div>

                    <div v-if="branch.warehouses?.length" class="space-y-1">
                      <div
                        v-for="wh in branch.warehouses"
                        :key="wh.id"
                        class="wh-mini-chip flex items-center justify-between"
                      >
                        <div class="flex items-center gap-1.5 min-w-0">
                          <span class="priority-num font-mono">{{ wh.priority }}</span>
                          <span class="truncate text-[11px]">{{ wh.name }}</span>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          <span v-if="wh.allowDirectSale" class="text-emerald-600 dark:text-emerald-400 font-bold text-[9px]">مباشر</span>
                          <button
                            class="text-slate-400 hover:text-rose-500 transition-colors p-0.5 cursor-pointer"
                            @click="handleUnlinkWarehouse(tenant.id, branch.id, wh.id)"
                            title="إلغاء ربط المخزن"
                          >
                            <Trash2 class="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                    <span v-else class="text-[11px] text-slate-400 italic block py-1">لا توجد مخازن مربوطة بهذا الفرع</span>
                  </div>

                  <!-- Branch Actions Footer -->
                  <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
                    <button
                      class="btn-mini-edit"
                      @click="openEditBranchModal(tenant, branch)"
                      title="تعديل بيانات الفرع"
                    >
                      <Edit3 class="w-3 h-3" />
                      <span>تعديل</span>
                    </button>

                    <button
                      class="btn-mini-impersonate"
                      @click="impersonate(tenant.id, branch.id, `${tenant.name} - ${branch.name}`)"
                      title="الدخول اللحظي بسياق هذا الفرع"
                    >
                      <ExternalLink class="w-3 h-3" />
                      <span>دخول بصفة الفرع</span>
                    </button>
                  </div>
                </div>

                <div v-if="!tenant.branches?.length" class="col-span-full py-4 text-center text-xs text-slate-400 bg-white dark:bg-slate-800 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                  لم يتم إضافة فروع لهذا المتجر بعد. اضغط على "+ فرع للمتجر" لإنشاء أول فرع.
                </div>
              </div>
            </div>

            <!-- Warehouses Pool under Tenant -->
            <div v-if="tenant.warehouses?.length" class="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
              <div class="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-400 mb-2">
                <span class="flex items-center gap-1.5">
                  <Package class="w-3.5 h-3.5 text-emerald-500" />
                  <span>مستودعات ومخازن المتجر ({{ tenant.warehouses.length }} مستودع)</span>
                </span>
              </div>

              <div class="flex items-center gap-2 flex-wrap">
                <div
                  v-for="wh in tenant.warehouses"
                  :key="wh.id"
                  class="wh-pool-badge"
                  :class="{ 'is-inactive': !wh.isActive }"
                >
                  <span class="font-bold">{{ wh.name }}</span>
                  <span class="font-mono text-[10px] text-slate-400">({{ wh.code }})</span>
                  <span class="wh-type-chip">{{ wh.warehouseType }}</span>

                  <!-- Toggle Warehouse Active -->
                  <button
                    class="wh-toggle-icon"
                    :class="wh.isActive ? 'active' : 'inactive'"
                    @click="toggleWarehouseActive(tenant, wh)"
                    :title="wh.isActive ? 'تعطيل المستودع' : 'تفعيل المستودع'"
                  >
                    <span class="dot"></span>
                  </button>

                  <button
                    class="text-slate-400 hover:text-indigo-500 p-0.5 cursor-pointer ml-1"
                    @click="openEditWarehouseModal(tenant, wh)"
                    title="تعديل المستودع"
                  >
                    <Edit3 class="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 5.2 Standalone Tenants Section -->
      <div v-if="filteredStandaloneTenants.length > 0" class="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        <div class="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-700 text-white p-4 px-6 flex items-center justify-between flex-wrap gap-2">
          <div class="flex items-center gap-3">
            <span class="p-2 bg-white/10 rounded-xl backdrop-blur-sm"><Building2 class="w-5 h-5 text-slate-300" /></span>
            <div>
              <h2 class="text-base md:text-lg font-black">المتاجر والمنشآت المستقلة (Standalone Tenants)</h2>
              <span class="text-xs text-slate-300">متاجر فردية غير مرتبطة بسلسلة قابضة</span>
            </div>
          </div>
          <span class="text-xs font-bold bg-white/15 px-3 py-1 rounded-full border border-white/20">
            {{ filteredStandaloneTenants.length }} متاجر مستقلة
          </span>
        </div>

        <div class="p-4 md:p-6 space-y-6">
          <div
            v-for="tenant in filteredStandaloneTenants"
            :key="tenant.id"
            class="tenant-node-card border border-slate-200 dark:border-slate-700 rounded-2xl p-5 bg-slate-50/60 dark:bg-slate-900/40 space-y-4"
          >
            <!-- Tenant Header & Action Buttons -->
            <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-700">
              <div class="flex items-center gap-3">
                <div class="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 flex items-center justify-center font-bold text-lg">
                  {{ tenant.name.slice(0, 1) }}
                </div>
                <div>
                  <h3 class="font-bold text-sm md:text-base text-slate-900 dark:text-white flex items-center gap-2">
                    {{ tenant.name }}
                    <span class="text-xs font-mono text-slate-500 bg-white dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">({{ tenant.code }})</span>
                  </h3>
                  <div class="text-xs text-slate-400 mt-0.5">
                    {{ tenant.businessType || 'متجر تجاري' }} • {{ tenant.branches?.length || 0 }} فروع • {{ tenant.warehouses?.length || 0 }} مستودعات
                  </div>
                </div>
              </div>

              <!-- Tenant Actions -->
              <div class="flex items-center gap-2 flex-wrap">
                <button
                  class="btn-action-primary"
                  @click="openCreateBranchModal(tenant)"
                  title="إضافة فرع جديد لهذا المتجر"
                >
                  <Plus class="w-3.5 h-3.5" />
                  <span>+ فرع للمتجر</span>
                </button>

                <button
                  class="btn-action-emerald"
                  @click="openCreateWarehouseModal(tenant)"
                  title="إضافة مستودع جديد لهذا المتجر"
                >
                  <Package class="w-3.5 h-3.5" />
                  <span>+ مستودع للمتجر</span>
                </button>

                <button
                  class="btn-action-subtle"
                  @click="router.push('/admin/tenants/' + tenant.id)"
                  title="فتح صفحة المتجر الكاملة"
                >
                  <SlidersHorizontal class="w-3.5 h-3.5" />
                  <span>إدارة المتجر</span>
                </button>

                <button
                  class="btn-action-info"
                  @click="impersonate(tenant.id, null, tenant.name)"
                  title="الدخول الفوري بصفة مدير المنشأة"
                >
                  <ExternalLink class="w-3.5 h-3.5" />
                  <span>دخول كمدير</span>
                </button>
              </div>
            </div>

            <!-- Branches Grid -->
            <div class="space-y-2">
              <div class="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                <span class="flex items-center gap-1.5">
                  <GitBranch class="w-3.5 h-3.5 text-indigo-500" />
                  <span>الفروع التشغيلية ومنافذ البيع ({{ tenant.branches?.length || 0 }})</span>
                </span>
              </div>

              <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                <div
                  v-for="branch in tenant.branches"
                  :key="branch.id"
                  class="branch-tree-card"
                  :class="{ 'is-default': branch.isDefault, 'is-inactive': !branch.isActive }"
                >
                  <div v-if="branch.isDefault" class="branch-default-ribbon">
                    <Star class="w-3 h-3 fill-current" />
                    <span>الفرع الرئيسي الافتراضي</span>
                  </div>

                  <div class="flex items-start justify-between gap-2 pt-2">
                    <div>
                      <h4 class="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                        {{ branch.name }}
                        <span class="text-[11px] font-mono text-slate-400">({{ branch.code }})</span>
                      </h4>
                      <p v-if="branch.address" class="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1">
                        <MapPin class="w-3 h-3 text-slate-400 shrink-0" />
                        <span class="truncate max-w-[170px]">{{ branch.address }}</span>
                      </p>
                    </div>

                    <!-- ⚡ 1-Click Toggle Active / Inactive Button -->
                    <button
                      class="branch-toggle-pill"
                      :class="branch.isActive ? 'is-active' : 'is-inactive'"
                      @click="toggleBranchActive(tenant, branch)"
                      :title="branch.isActive ? 'انقر لتعطيل هذا الفرع' : 'انقر لتفعيل هذا الفرع'"
                    >
                      <span class="status-dot"></span>
                      <span>{{ branch.isActive ? 'نشط' : 'معطل' }}</span>
                    </button>
                  </div>

                  <!-- Linked Warehouses Box -->
                  <div class="linked-warehouses-mini-box">
                    <div class="flex items-center justify-between mb-1.5">
                      <span class="text-[11px] font-bold text-slate-600 dark:text-slate-300">شلال الصرف (FEFO):</span>
                      <button
                        class="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                        @click="openLinkWarehouseModal(tenant, branch)"
                      >
                        + ربط مخزن
                      </button>
                    </div>

                    <div v-if="branch.warehouses?.length" class="space-y-1">
                      <div
                        v-for="wh in branch.warehouses"
                        :key="wh.id"
                        class="wh-mini-chip flex items-center justify-between"
                      >
                        <div class="flex items-center gap-1.5 min-w-0">
                          <span class="priority-num font-mono">{{ wh.priority }}</span>
                          <span class="truncate text-[11px]">{{ wh.name }}</span>
                        </div>
                        <div class="flex items-center gap-1.5 shrink-0">
                          <span v-if="wh.allowDirectSale" class="text-emerald-600 dark:text-emerald-400 font-bold text-[9px]">مباشر</span>
                          <button
                            class="text-slate-400 hover:text-rose-500 transition-colors p-0.5 cursor-pointer"
                            @click="handleUnlinkWarehouse(tenant.id, branch.id, wh.id)"
                            title="إلغاء ربط المخزن"
                          >
                            <Trash2 class="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    </div>
                    <span v-else class="text-[11px] text-slate-400 italic block py-1">لا توجد مخازن مربوطة بهذا الفرع</span>
                  </div>

                  <!-- Branch Actions Footer -->
                  <div class="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/60">
                    <button
                      class="btn-mini-edit"
                      @click="openEditBranchModal(tenant, branch)"
                      title="تعديل بيانات الفرع"
                    >
                      <Edit3 class="w-3 h-3" />
                      <span>تعديل</span>
                    </button>

                    <button
                      class="btn-mini-impersonate"
                      @click="impersonate(tenant.id, branch.id, `${tenant.name} - ${branch.name}`)"
                      title="الدخول اللحظي بسياق هذا الفرع"
                    >
                      <ExternalLink class="w-3 h-3" />
                      <span>دخول بصفة الفرع</span>
                    </button>
                  </div>
                </div>

                <div v-if="!tenant.branches?.length" class="col-span-full py-4 text-center text-xs text-slate-400 bg-white dark:bg-slate-800 rounded-xl border border-dashed border-slate-300 dark:border-slate-700">
                  لم يتم إضافة فروع لهذا المتجر بعد. اضغط على "+ فرع للمتجر" لإنشاء أول فرع.
                </div>
              </div>
            </div>

            <!-- Warehouses Pool -->
            <div v-if="tenant.warehouses?.length" class="pt-2 border-t border-slate-200/60 dark:border-slate-700/60">
              <div class="flex items-center justify-between text-xs font-bold text-slate-600 dark:text-slate-400 mb-2">
                <span class="flex items-center gap-1.5">
                  <Package class="w-3.5 h-3.5 text-emerald-500" />
                  <span>مستودعات ومخازن المتجر ({{ tenant.warehouses.length }} مستودع)</span>
                </span>
              </div>

              <div class="flex items-center gap-2 flex-wrap">
                <div
                  v-for="wh in tenant.warehouses"
                  :key="wh.id"
                  class="wh-pool-badge"
                  :class="{ 'is-inactive': !wh.isActive }"
                >
                  <span class="font-bold">{{ wh.name }}</span>
                  <span class="font-mono text-[10px] text-slate-400">({{ wh.code }})</span>
                  <span class="wh-type-chip">{{ wh.warehouseType }}</span>

                  <!-- Toggle Warehouse Active -->
                  <button
                    class="wh-toggle-icon"
                    :class="wh.isActive ? 'active' : 'inactive'"
                    @click="toggleWarehouseActive(tenant, wh)"
                    :title="wh.isActive ? 'تعطيل المستودع' : 'تفعيل المستودع'"
                  >
                    <span class="dot"></span>
                  </button>

                  <button
                    class="text-slate-400 hover:text-indigo-500 p-0.5 cursor-pointer ml-1"
                    @click="openEditWarehouseModal(tenant, wh)"
                    title="تعديل المستودع"
                  >
                    <Edit3 class="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- ── 6. Modals for Instant Provisioning & Modification ── -->

    <!-- Branch Modal -->
    <div v-if="branchModalVisible" class="modal-backdrop" @click.self="branchModalVisible = false">
      <div class="modal-card">
        <div class="modal-header">
          <div class="modal-icon bg-indigo">
            <Building2 class="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div class="modal-title-group">
            <h3 class="modal-title">{{ editingBranch ? 'تعديل بيانات الفرع' : 'إضافة فرع جديد للمتجر' }}</h3>
            <p class="modal-subtitle">المتجر: {{ targetTenant?.name }} ({{ targetTenant?.code }})</p>
          </div>
          <button class="modal-close" @click="branchModalVisible = false">
            <X class="w-5 h-5" />
          </button>
        </div>

        <div class="modal-body space-y-4">
          <div class="form-group">
            <label class="form-label">اسم الفرع <span class="text-rose-500">*</span></label>
            <input
              v-model="branchForm.name"
              type="text"
              class="form-input"
              placeholder="مثال: فرع المعادي، فرع مدينة نصر..."
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="form-group">
              <label class="form-label">كود الفرع</label>
              <input
                v-model="branchForm.code"
                type="text"
                class="form-input font-mono"
                placeholder="BR-01"
              />
            </div>
            <div class="form-group">
              <label class="form-label">رقم الهاتف</label>
              <input
                v-model="branchForm.phone"
                type="text"
                class="form-input font-mono"
                placeholder="010XXXXXXXX"
              />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">العنوان الجغرافي</label>
            <input
              v-model="branchForm.address"
              type="text"
              class="form-input"
              placeholder="المدينة، الشارع، رقم المبنى"
            />
          </div>

          <div class="flex items-center gap-2 pt-2">
            <input
              id="treeBranchDefault"
              v-model="branchForm.isDefault"
              type="checkbox"
              class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <label for="treeBranchDefault" class="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
              تعيين كفرع رئيسي افتراضي للمتجر (Default HQ)
            </label>
          </div>
        </div>

        <div class="modal-actions">
          <button class="modal-btn cancel" @click="branchModalVisible = false" :disabled="saving">إلغاء</button>
          <button
            class="modal-btn confirm primary"
            :disabled="saving"
            @click="handleSaveBranch"
          >
            {{ saving ? 'جاري الحفظ...' : (editingBranch ? 'حفظ التعديلات' : 'إنشاء الفرع') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Warehouse Modal -->
    <div v-if="warehouseModalVisible" class="modal-backdrop" @click.self="warehouseModalVisible = false">
      <div class="modal-card">
        <div class="modal-header">
          <div class="modal-icon bg-emerald">
            <Package class="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div class="modal-title-group">
            <h3 class="modal-title">{{ editingWarehouse ? 'تعديل بيانات المستودع' : 'إضافة مستودع جديد للمتجر' }}</h3>
            <p class="modal-subtitle">المتجر: {{ targetTenant?.name }} ({{ targetTenant?.code }})</p>
          </div>
          <button class="modal-close" @click="warehouseModalVisible = false">
            <X class="w-5 h-5" />
          </button>
        </div>

        <div class="modal-body space-y-4">
          <div class="form-group">
            <label class="form-label">اسم المستودع <span class="text-rose-500">*</span></label>
            <input
              v-model="warehouseForm.name"
              type="text"
              class="form-input"
              placeholder="مثال: المستودع المركزي الرئيسي، مخزن أرفف الصيدلية..."
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div class="form-group">
              <label class="form-label">كود المستودع</label>
              <input
                v-model="warehouseForm.code"
                type="text"
                class="form-input font-mono"
                placeholder="WH-01"
              />
            </div>
            <div class="form-group">
              <label class="form-label">نوع المستودع</label>
              <select v-model="warehouseForm.warehouseType" class="form-input">
                <option value="Main">📦 مستودع مركزي رئيسي</option>
                <option value="Local">🏬 مستودع محلي للفرع</option>
                <option value="Quarantine">🛡️ مستودع حجر أدوية وتوالف</option>
              </select>
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">العنوان أو الوصف</label>
            <input
              v-model="warehouseForm.address"
              type="text"
              class="form-input"
              placeholder="مكان المستودع"
            />
          </div>

          <div class="flex items-center gap-2 pt-2">
            <input
              id="treeWhDefault"
              v-model="warehouseForm.isDefault"
              type="checkbox"
              class="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
            />
            <label for="treeWhDefault" class="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
              تعيين كمستودع رئيسي افتراضي للمتجر
            </label>
          </div>
        </div>

        <div class="modal-actions">
          <button class="modal-btn cancel" @click="warehouseModalVisible = false" :disabled="saving">إلغاء</button>
          <button
            class="modal-btn confirm primary"
            :disabled="saving"
            @click="handleSaveWarehouse"
          >
            {{ saving ? 'جاري الحفظ...' : (editingWarehouse ? 'حفظ التعديلات' : 'إنشاء المستودع') }}
          </button>
        </div>
      </div>
    </div>

    <!-- Link Warehouse to Branch Modal -->
    <div v-if="linkModalVisible" class="modal-backdrop" @click.self="linkModalVisible = false">
      <div class="modal-card">
        <div class="modal-header">
          <div class="modal-icon bg-indigo">
            <LinkIcon class="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div class="modal-title-group">
            <h3 class="modal-title">ربط مستودع بالفرع: {{ targetBranch?.name }}</h3>
            <p class="modal-subtitle">تحديد أولوية الصرف المخزني التلقائي (FEFO Waterfall)</p>
          </div>
          <button class="modal-close" @click="linkModalVisible = false">
            <X class="w-5 h-5" />
          </button>
        </div>

        <div class="modal-body space-y-4">
          <div class="form-group">
            <label class="form-label">اختر المستودع المراد ربطه <span class="text-rose-500">*</span></label>
            <select v-model="linkForm.warehouseId" class="form-input">
              <option v-for="wh in targetTenant?.warehouses" :key="wh.id" :value="wh.id">
                {{ wh.name }} ({{ wh.code }}) - {{ wh.warehouseType }}
              </option>
            </select>
          </div>

          <div class="form-group">
            <label class="form-label">رتبة أولوية الصرف (Priority)</label>
            <input
              v-model.number="linkForm.priority"
              type="number"
              min="1"
              max="20"
              class="form-input font-mono"
            />
            <span class="text-[11px] text-slate-400 mt-1 block">الأولوية 1 يتم السحب منها أولاً، تليها 2 ثم 3 عند نفاد الرصيد.</span>
          </div>

          <div class="flex items-center gap-2 pt-1">
            <input
              id="treeLinkDirect"
              v-model="linkForm.allowDirectSale"
              type="checkbox"
              class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <label for="treeLinkDirect" class="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
              السماح بالصرف المباشر لنقاط البيع (Direct POS Sale)
            </label>
          </div>
        </div>

        <div class="modal-actions">
          <button class="modal-btn cancel" @click="linkModalVisible = false" :disabled="saving">إلغاء</button>
          <button
            class="modal-btn confirm primary"
            :disabled="saving"
            @click="handleSaveLink"
          >
            {{ saving ? 'جاري الحفظ...' : 'تأكيد ربط المستودع' }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import { superAdminApi } from "@/superadmin/services/superAdminApi";
import { useSuperAdminAuthStore } from "@/superadmin/stores/superAdminAuthStore";
import { useToastStore } from "@/stores/base/toastStore";
import {
  Network,
  Globe,
  Building2,
  GitBranch,
  Package,
  Sparkles,
  Search,
  RefreshCw,
  Plus,
  SlidersHorizontal,
  ExternalLink,
  MapPin,
  Star,
  Trash2,
  Edit3,
  Link as LinkIcon,
  X
} from "lucide-vue-next";

const router = useRouter();
const authStore = useSuperAdminAuthStore();
const toastStore = useToastStore();

const chains = ref([]);
const standaloneTenants = ref([]);
const loading = ref(false);
const saving = ref(false);
const searchQuery = ref("");

// ── Modals State ──
const targetTenant = ref(null);
const targetBranch = ref(null);

const branchModalVisible = ref(false);
const editingBranch = ref(null);
const branchForm = ref({ name: "", code: "", address: "", phone: "", isDefault: false });

const warehouseModalVisible = ref(false);
const editingWarehouse = ref(null);
const warehouseForm = ref({ name: "", code: "", warehouseType: "Main", address: "", isDefault: false });

const linkModalVisible = ref(false);
const linkForm = ref({ warehouseId: null, priority: 1, allowDirectSale: true });

// ── Computed Filtered Lists ──
const filteredChains = computed(() => {
  if (!searchQuery.value.trim()) return chains.value;
  const q = searchQuery.value.trim().toLowerCase();
  return chains.value
    .map(c => {
      const matchChain = c.name?.toLowerCase().includes(q) || c.code?.toLowerCase().includes(q);
      const filteredTenants = (c.tenants || []).filter(t => 
        t.name?.toLowerCase().includes(q) ||
        t.code?.toLowerCase().includes(q) ||
        (t.branches || []).some(b => b.name?.toLowerCase().includes(q) || b.code?.toLowerCase().includes(q)) ||
        (t.warehouses || []).some(w => w.name?.toLowerCase().includes(q) || w.code?.toLowerCase().includes(q))
      );
      if (matchChain) return c;
      if (filteredTenants.length > 0) return { ...c, tenants: filteredTenants };
      return null;
    })
    .filter(Boolean);
});

const filteredStandaloneTenants = computed(() => {
  if (!searchQuery.value.trim()) return standaloneTenants.value;
  const q = searchQuery.value.trim().toLowerCase();
  return standaloneTenants.value.filter(t => 
    t.name?.toLowerCase().includes(q) ||
    t.code?.toLowerCase().includes(q) ||
    (t.branches || []).some(b => b.name?.toLowerCase().includes(q) || b.code?.toLowerCase().includes(q)) ||
    (t.warehouses || []).some(w => w.name?.toLowerCase().includes(q) || w.code?.toLowerCase().includes(q))
  );
});

const totalTenantsCount = computed(() => {
  const chainTenants = chains.value.reduce((acc, c) => acc + (c.tenants?.length || 0), 0);
  return chainTenants + standaloneTenants.value.length;
});

const totalBranchesCount = computed(() => {
  let count = 0;
  for (const c of chains.value) {
    for (const t of c.tenants || []) count += t.branches?.length || 0;
  }
  for (const t of standaloneTenants.value) count += t.branches?.length || 0;
  return count;
});

const totalWarehousesCount = computed(() => {
  let count = 0;
  for (const c of chains.value) {
    for (const t of c.tenants || []) count += t.warehouses?.length || 0;
  }
  for (const t of standaloneTenants.value) count += t.warehouses?.length || 0;
  return count;
});

// ── Actions ──
async function loadTree() {
  loading.value = true;
  try {
    const res = await superAdminApi.getHierarchyTree();
    chains.value = res.data.chains || [];
    standaloneTenants.value = res.data.standaloneTenants || [];
  } catch (err) {
    console.error("Failed to load hierarchy tree", err);
    toastStore.addErrorToast("فشل استرجاع شجرة الهيكل التنظيمي");
  } finally {
    loading.value = false;
  }
}

async function impersonate(tenantId, branchId, label) {
  try {
    toastStore.addInfoToast(`جاري الدخول بصفة (${label})...`);
    await authStore.impersonateTenant(tenantId, router, branchId);
    toastStore.addSuccessToast(`تم الدخول بنجاح كمدير لـ ${label}`);
  } catch (err) {
    console.error("Impersonation failed", err);
    toastStore.addErrorToast(err.response?.data?.message || "فشلت عملية الدخول بصفة المتجر");
  }
}

// ── Branch Handlers ──
function openCreateBranchModal(tenant) {
  targetTenant.value = tenant;
  editingBranch.value = null;
  branchForm.value = {
    name: "",
    code: `BR-${((tenant.branches?.length || 0) + 1).toString().padStart(2, "0")}`,
    address: "",
    phone: "",
    isDefault: !tenant.branches?.length
  };
  branchModalVisible.value = true;
}

function openEditBranchModal(tenant, branch) {
  targetTenant.value = tenant;
  editingBranch.value = branch;
  branchForm.value = {
    name: branch.name,
    code: branch.code,
    address: branch.address || "",
    phone: branch.phone || "",
    isDefault: branch.isDefault || false
  };
  branchModalVisible.value = true;
}

async function handleSaveBranch() {
  if (!branchForm.value.name) {
    toastStore.addWarningToast("يرجى كتابة اسم الفرع");
    return;
  }
  saving.value = true;
  try {
    if (editingBranch.value) {
      await superAdminApi.updateTenantBranch(targetTenant.value.id, editingBranch.value.id, {
        ...branchForm.value,
        isActive: editingBranch.value.isActive
      });
      toastStore.addSuccessToast("تم تحديث بيانات الفرع بنجاح");
    } else {
      await superAdminApi.createTenantBranch(targetTenant.value.id, branchForm.value);
      toastStore.addSuccessToast("تم إضافة الفرع الجديد للمتجر بنجاح");
    }
    branchModalVisible.value = false;
    loadTree();
  } catch (err) {
    console.error(err);
  } finally {
    saving.value = false;
  }
}

async function toggleBranchActive(tenant, branch) {
  const newStatus = !branch.isActive;
  try {
    await superAdminApi.updateTenantBranch(tenant.id, branch.id, {
      name: branch.name,
      code: branch.code,
      address: branch.address,
      phone: branch.phone,
      isDefault: branch.isDefault,
      isActive: newStatus
    });
    branch.isActive = newStatus;
    toastStore.addSuccessToast(`تم ${newStatus ? 'تفعيل' : 'تعطيل'} فرع (${branch.name}) بنجاح`);
  } catch (err) {
    console.error(err);
    toastStore.addErrorToast("تعذر تغيير حالة الفرع");
  }
}

// ── Warehouse Handlers ──
function openCreateWarehouseModal(tenant) {
  targetTenant.value = tenant;
  editingWarehouse.value = null;
  warehouseForm.value = {
    name: "",
    code: `WH-${((tenant.warehouses?.length || 0) + 1).toString().padStart(2, "0")}`,
    warehouseType: "Main",
    address: "",
    isDefault: !tenant.warehouses?.length
  };
  warehouseModalVisible.value = true;
}

function openEditWarehouseModal(tenant, wh) {
  targetTenant.value = tenant;
  editingWarehouse.value = wh;
  warehouseForm.value = {
    name: wh.name,
    code: wh.code,
    warehouseType: wh.warehouseType || "Main",
    address: wh.address || "",
    isDefault: wh.isDefault || false
  };
  warehouseModalVisible.value = true;
}

async function handleSaveWarehouse() {
  if (!warehouseForm.value.name) {
    toastStore.addWarningToast("يرجى كتابة اسم المستودع");
    return;
  }
  saving.value = true;
  try {
    if (editingWarehouse.value) {
      await superAdminApi.updateTenantWarehouse(targetTenant.value.id, editingWarehouse.value.id, {
        ...warehouseForm.value,
        isActive: editingWarehouse.value.isActive
      });
      toastStore.addSuccessToast("تم تحديث بيانات المستودع بنجاح");
    } else {
      await superAdminApi.createTenantWarehouse(targetTenant.value.id, warehouseForm.value);
      toastStore.addSuccessToast("تم إضافة المستودع الجديد للمتجر بنجاح");
    }
    warehouseModalVisible.value = false;
    loadTree();
  } catch (err) {
    console.error(err);
  } finally {
    saving.value = false;
  }
}

async function toggleWarehouseActive(tenant, wh) {
  const newStatus = !wh.isActive;
  try {
    await superAdminApi.updateTenantWarehouse(tenant.id, wh.id, {
      name: wh.name,
      code: wh.code,
      warehouseType: wh.warehouseType,
      address: wh.address,
      isDefault: wh.isDefault,
      isActive: newStatus
    });
    wh.isActive = newStatus;
    toastStore.addSuccessToast(`تم ${newStatus ? 'تفعيل' : 'تعطيل'} مستودع (${wh.name}) بنجاح`);
  } catch (err) {
    console.error(err);
    toastStore.addErrorToast("تعذر تغيير حالة المستودع");
  }
}

// ── Link Warehouse Handlers ──
function openLinkWarehouseModal(tenant, branch) {
  targetTenant.value = tenant;
  targetBranch.value = branch;
  linkForm.value = {
    warehouseId: tenant.warehouses?.[0]?.id || null,
    priority: (branch.warehouses?.length || 0) + 1,
    allowDirectSale: true
  };
  linkModalVisible.value = true;
}

async function handleSaveLink() {
  if (!linkForm.value.warehouseId) {
    toastStore.addWarningToast("يرجى اختيار المستودع");
    return;
  }
  saving.value = true;
  try {
    await superAdminApi.linkTenantWarehouse(targetTenant.value.id, targetBranch.value.id, linkForm.value);
    toastStore.addSuccessToast("تم ربط المستودع بالفرع بنجاح");
    linkModalVisible.value = false;
    loadTree();
  } catch (err) {
    console.error(err);
  } finally {
    saving.value = false;
  }
}

async function handleUnlinkWarehouse(tenantId, branchId, warehouseId) {
  if (!confirm("هل أنت متأكد من إلغاء ربط هذا المستودع من هذا الفرع؟")) return;
  try {
    await superAdminApi.unlinkTenantWarehouse(tenantId, branchId, warehouseId);
    toastStore.addSuccessToast("تم إلغاء ربط المستودع بنجاح");
    loadTree();
  } catch (err) {
    console.error(err);
  }
}

onMounted(() => {
  loadTree();
});
</script>

<style scoped>
.hierarchy-page-root {
  font-family: inherit;
}

/* ── Buttons ── */
.btn-icon-secondary {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.5rem 0.85rem;
  border-radius: 12px;
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  color: #334155;
  cursor: pointer;
  transition: all 0.15s ease;
}

:global(.dark) .btn-icon-secondary {
  background: #0f172a;
  border-color: #334155;
  color: #cbd5e1;
}

.btn-icon-secondary:hover {
  background: #e2e8f0;
  color: #0f172a;
}

.btn-action-primary {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.85rem;
  border-radius: 10px;
  font-size: 0.75rem;
  font-weight: 700;
  background: #4f46e5;
  color: #ffffff;
  border: none;
  cursor: pointer;
  transition: all 0.15s ease;
}

.btn-action-primary:hover {
  background: #4338ca;
}

.btn-action-emerald {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.85rem;
  border-radius: 10px;
  font-size: 0.75rem;
  font-weight: 700;
  background: rgba(16, 185, 129, 0.1);
  color: #059669;
  border: 1px solid rgba(16, 185, 129, 0.25);
  cursor: pointer;
  transition: all 0.15s ease;
}

:global(.dark) .btn-action-emerald {
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
}

.btn-action-emerald:hover {
  background: #10b981;
  color: #ffffff;
}

.btn-action-subtle {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.85rem;
  border-radius: 10px;
  font-size: 0.75rem;
  font-weight: 700;
  background: #f1f5f9;
  color: #475569;
  border: 1px solid #e2e8f0;
  cursor: pointer;
  transition: all 0.15s ease;
}

:global(.dark) .btn-action-subtle {
  background: #1e293b;
  color: #cbd5e1;
  border-color: #334155;
}

.btn-action-subtle:hover {
  background: #e2e8f0;
  color: #0f172a;
}

.btn-action-info {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.45rem 0.85rem;
  border-radius: 10px;
  font-size: 0.75rem;
  font-weight: 700;
  background: rgba(59, 130, 246, 0.1);
  color: #2563eb;
  border: 1px solid rgba(59, 130, 246, 0.25);
  cursor: pointer;
  transition: all 0.15s ease;
}

:global(.dark) .btn-action-info {
  background: rgba(59, 130, 246, 0.2);
  color: #60a5fa;
}

.btn-action-info:hover {
  background: #3b82f6;
  color: #ffffff;
}

/* ── Branch Tree Cards ── */
.branch-tree-card {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 16px;
  padding: 1rem;
  position: relative;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.02);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 0.75rem;
  transition: all 0.2s ease;
}

:global(.dark) .branch-tree-card {
  background: #1e293b;
  border-color: #334155;
}

.branch-tree-card.is-default {
  border-color: rgba(245, 158, 11, 0.4);
}

.branch-tree-card.is-inactive {
  opacity: 0.7;
  border-style: dashed;
}

.branch-default-ribbon {
  position: absolute;
  top: 0;
  left: 0;
  background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%);
  color: #ffffff;
  font-size: 0.65rem;
  font-weight: 700;
  padding: 0.15rem 0.6rem;
  border-radius: 0 0 10px 0;
  display: flex;
  align-items: center;
  gap: 0.25rem;
}

.branch-toggle-pill {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.2rem 0.65rem;
  border-radius: 9999px;
  font-size: 0.7rem;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid transparent;
  transition: all 0.15s ease;
}

.branch-toggle-pill.is-active {
  background: rgba(16, 185, 129, 0.1);
  color: #059669;
  border-color: rgba(16, 185, 129, 0.3);
}

:global(.dark) .branch-toggle-pill.is-active {
  background: rgba(16, 185, 129, 0.2);
  color: #34d399;
}

.branch-toggle-pill.is-inactive {
  background: rgba(239, 68, 68, 0.1);
  color: #dc2626;
  border-color: rgba(239, 68, 68, 0.3);
}

:global(.dark) .branch-toggle-pill.is-inactive {
  background: rgba(239, 68, 68, 0.2);
  color: #f87171;
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.linked-warehouses-mini-box {
  background: #f8fafc;
  border: 1px solid #e2e8f0;
  border-radius: 12px;
  padding: 0.75rem;
}

:global(.dark) .linked-warehouses-mini-box {
  background: #0f172a;
  border-color: #334155;
}

.wh-mini-chip {
  background: #ffffff;
  border: 1px solid #e2e8f0;
  border-radius: 8px;
  padding: 0.3rem 0.5rem;
}

:global(.dark) .wh-mini-chip {
  background: #1e293b;
  border-color: #334155;
}

.priority-num {
  width: 18px;
  height: 18px;
  border-radius: 6px;
  background: #e0e7ff;
  color: #4338ca;
  font-size: 0.65rem;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

:global(.dark) .priority-num {
  background: #312e81;
  color: #a5b4fc;
}

.btn-mini-edit {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.35rem 0.65rem;
  border-radius: 8px;
  font-size: 0.72rem;
  font-weight: 700;
  background: transparent;
  border: 1px solid #e2e8f0;
  color: #64748b;
  cursor: pointer;
  transition: all 0.15s ease;
}

:global(.dark) .btn-mini-edit {
  border-color: #334155;
  color: #94a3b8;
}

.btn-mini-edit:hover {
  background: #e2e8f0;
  color: #0f172a;
}

.btn-mini-impersonate {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  padding: 0.35rem 0.75rem;
  border-radius: 8px;
  font-size: 0.72rem;
  font-weight: 700;
  background: rgba(99, 102, 241, 0.1);
  border: 1px solid rgba(99, 102, 241, 0.25);
  color: #4f46e5;
  cursor: pointer;
  transition: all 0.15s ease;
}

:global(.dark) .btn-mini-impersonate {
  background: rgba(99, 102, 241, 0.2);
  color: #a5b4fc;
}

.btn-mini-impersonate:hover {
  background: #4f46e5;
  color: #ffffff;
}

/* ── Warehouse Pool Badges ── */
.wh-pool-badge {
  display: inline-flex;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.65rem;
  border-radius: 10px;
  background: #ffffff;
  border: 1px solid #e2e8f0;
  font-size: 0.72rem;
  color: #334155;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
}

:global(.dark) .wh-pool-badge {
  background: #1e293b;
  border-color: #334155;
  color: #cbd5e1;
}

.wh-pool-badge.is-inactive {
  opacity: 0.6;
  border-style: dashed;
}

.wh-type-chip {
  font-size: 0.65rem;
  padding: 0.1rem 0.4rem;
  border-radius: 4px;
  background: #f1f5f9;
  color: #475569;
}

:global(.dark) .wh-type-chip {
  background: #0f172a;
  color: #94a3b8;
}

.wh-toggle-icon {
  width: 14px;
  height: 14px;
  border-radius: 50%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  border: none;
  background: transparent;
}

.wh-toggle-icon .dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
}

.wh-toggle-icon.active .dot {
  background: #10b981;
}

.wh-toggle-icon.inactive .dot {
  background: #ef4444;
}

/* ── Solid Modals ── */
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 9999;
  background: rgba(15, 23, 42, 0.75);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
}

.modal-card {
  width: 100%;
  max-width: 500px;
  background: #ffffff;
  border-radius: 20px;
  border: 1px solid #e2e8f0;
  box-shadow: 0 25px 50px -12px rgba(0, 0, 0, 0.25);
  overflow: hidden;
  animation: zoomIn 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

:global(.dark) .modal-card {
  background: #1e293b;
  border-color: #334155;
}

@keyframes zoomIn {
  from { opacity: 0; transform: scale(0.95); }
  to { opacity: 1; transform: scale(1); }
}

.modal-header {
  padding: 1.25rem 1.5rem;
  display: flex;
  align-items: center;
  gap: 1rem;
  border-bottom: 1px solid #f1f5f9;
}

:global(.dark) .modal-header {
  border-color: #334155;
}

.modal-icon {
  width: 42px;
  height: 42px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.modal-icon.bg-indigo { background: rgba(99, 102, 241, 0.12); }
.modal-icon.bg-emerald { background: rgba(16, 185, 129, 0.12); }

.modal-title-group {
  flex: 1;
  min-width: 0;
}

.modal-title {
  font-size: 1.05rem;
  font-weight: 800;
  color: #0f172a;
  margin: 0;
}

:global(.dark) .modal-title {
  color: #f8fafc;
}

.modal-subtitle {
  font-size: 0.72rem;
  color: #64748b;
  margin-top: 0.15rem;
}

:global(.dark) .modal-subtitle {
  color: #94a3b8;
}

.modal-close {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
}

.modal-close:hover {
  background: #f1f5f9;
  color: #0f172a;
}

:global(.dark) .modal-close:hover {
  background: #334155;
  color: #f8fafc;
}

.modal-body {
  padding: 1.5rem;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
}

.form-label {
  font-size: 0.75rem;
  font-weight: 700;
  color: #334155;
}

:global(.dark) .form-label {
  color: #cbd5e1;
}

.form-input {
  width: 100%;
  padding: 0.65rem 0.9rem;
  border-radius: 10px;
  font-size: 0.82rem;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  color: #0f172a;
  outline: none;
  transition: all 0.15s ease;
}

:global(.dark) .form-input {
  background: #0f172a;
  border-color: #334155;
  color: #f8fafc;
}

.form-input:focus {
  border-color: #6366f1;
  box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.2);
}

.modal-actions {
  padding: 1rem 1.5rem;
  border-top: 1px solid #f1f5f9;
  background: #fafafa;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 0.75rem;
}

:global(.dark) .modal-actions {
  border-color: #334155;
  background: #192231;
}

.modal-btn {
  padding: 0.6rem 1.25rem;
  border-radius: 10px;
  font-size: 0.82rem;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.15s ease;
}

.modal-btn.cancel {
  background: transparent;
  border: 1px solid #e2e8f0;
  color: #64748b;
}

:global(.dark) .modal-btn.cancel {
  border-color: #334155;
  color: #94a3b8;
}

.modal-btn.cancel:hover {
  background: #f1f5f9;
  color: #0f172a;
}

.modal-btn.confirm.primary {
  background: #4f46e5;
  border: 1px solid #4f46e5;
  color: #ffffff;
}

.modal-btn.confirm.primary:hover {
  background: #4338ca;
}
</style>
