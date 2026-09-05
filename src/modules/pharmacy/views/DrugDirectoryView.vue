<template>
  <div class="p-4 md:p-6 space-y-6 max-w-[1600px] mx-auto min-h-screen text-slate-800 dark:text-slate-100">
    
    <!-- ═══════════════════════════════════════════
         1. HERO HEADER & QUICK ACTIONS
    ═══════════════════════════════════════════ -->
    <div class="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-700 to-cyan-800 text-white p-6 md:p-8 shadow-xl">
      <!-- Background glow effects -->
      <div class="absolute -top-24 -right-24 w-96 h-96 bg-white/10 rounded-full blur-3xl pointer-events-none"></div>
      <div class="absolute -bottom-24 -left-24 w-80 h-80 bg-teal-400/20 rounded-full blur-2xl pointer-events-none"></div>

      <div class="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div class="space-y-2">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-emerald-100 text-xs font-semibold border border-white/20">
            <Sparkles class="w-3.5 h-3.5 text-amber-300 animate-pulse" />
            <span>الدليل الدوائي الموحد وقاعدة الأسعار والمواد الفعالة</span>
          </div>
          <h1 class="text-2xl md:text-3xl font-black tracking-tight text-white flex items-center gap-3">
            <Pill class="w-8 h-8 text-emerald-200" />
            دليل الأدوية والأسعار الرسمية
          </h1>
          <p class="text-emerald-100/90 text-sm max-w-2xl leading-relaxed">
            ابحث في آلاف الأدوية بالاسم العربي، الإنجليزي، المادة الفعالة، أو الباركود. أضف أي دواء مباشرة إلى مخزون صيدليتك بنقرة واحدة مع احتساب وحدات العلبة والأشرطة والأسعار تلقائياً.
          </p>
        </div>

        <!-- Action Buttons -->
        <div class="flex flex-wrap items-center gap-3">
          <button
            @click="showHelp = true"
            class="px-3 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-all duration-200 backdrop-blur-md border border-white/25 flex items-center gap-1.5 shadow-sm hover:scale-[1.02] active:scale-95 cursor-pointer"
            title="دليل استخدام الدليل الدوائي"
          >
            <HelpCircle class="w-4 h-4" />
          </button>

          <button
            @click="openSyncModal"
            class="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-all duration-200 backdrop-blur-md border border-white/25 flex items-center gap-2 shadow-sm hover:scale-[1.02] active:scale-95 cursor-pointer"
          >
            <RefreshCw class="w-4 h-4" />
            <span>مزامنة الـ API</span>
          </button>

          <button
            v-if="selectedDrugIds.length > 0"
            @click="openBatchImportModal"
            class="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-900 text-xs font-bold transition-all duration-200 shadow-lg flex items-center gap-2 hover:scale-[1.02] active:scale-95 animate-bounce-subtle cursor-pointer"
          >
            <PlusCircle class="w-4 h-4" />
            <span>استيراد المحدد ({{ selectedDrugIds.length }}) للمخزن</span>
          </button>
        </div>
      </div>

      <!-- Help Drawer -->
      <HelpDrawer
        v-model="showHelp"
        :page-title="locale === 'en' ? 'Drug Directory & Pricing Guide' : 'دليل الأدوية والأسعار الرسمية'"
        :page-subtitle="locale === 'en' ? 'Search pharmaceutical database, auto-generate box/strip units, and direct catalog import' : 'البحث في قاعدة الأدوية الشاملة، تفكيك وحدات العلبة والأشرطة والاستيراد للمخزن'"
        :page-icon="Pill"
        header-gradient="linear-gradient(135deg, #101828 0%, #0d9488 100%)"
        :sections="helpSections"
        :tips="helpTips"
      />

      <!-- Quick Metrics Ribbon -->
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-6 border-t border-white/15">
        <div class="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
          <span class="text-xs text-emerald-100/80 block">إجمالي أدوية الدليل</span>
          <span class="text-xl md:text-2xl font-black text-white font-mono mt-0.5 block">
            {{ directoryPagination.total || 0 }}
          </span>
        </div>
        <div class="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
          <span class="text-xs text-emerald-100/80 block">المتوفر بصيدليتك</span>
          <span class="text-xl md:text-2xl font-black text-emerald-200 font-mono mt-0.5 block">
            {{ inStoreCount }}
          </span>
        </div>
        <div class="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
          <span class="text-xs text-emerald-100/80 block">أدوية مستوردة</span>
          <span class="text-xl md:text-2xl font-black text-cyan-200 font-mono mt-0.5 block">
            {{ importedDrugsCount }}
          </span>
        </div>
        <div class="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
          <span class="text-xs text-emerald-100/80 block">أدوية محلية</span>
          <span class="text-xl md:text-2xl font-black text-amber-200 font-mono mt-0.5 block">
            {{ localDrugsCount }}
          </span>
        </div>
      </div>
    </div>

    <!-- ═══════════════════════════════════════════
         2. SEARCH & FILTER TOOLBAR
    ═══════════════════════════════════════════ -->
    <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-sm space-y-4">
      <div class="flex flex-col md:flex-row items-center gap-3">
        
        <!-- Live Search Input -->
        <div class="relative flex-1 w-full">
          <Search class="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            v-model="filters.search"
            @input="onSearchInput"
            type="text"
            placeholder="ابحث بالاسم التجاري (بانادول...)، الاسم الإنجليزي (Panadol...)، المادة الفعالة (Paracetamol...)، أو الباركود..."
            class="w-full pl-10 pr-11 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-slate-800 dark:text-slate-100 placeholder-slate-400 transition-all"
          />
          <button
            v-if="filters.search"
            @click="clearSearch"
            class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-md"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Sort By Dropdown -->
        <div class="flex items-center gap-2 w-full md:w-auto">
          <select
            v-model="filters.sortBy"
            @change="loadDrugs(1)"
            class="px-3.5 py-2.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
          >
            <option value="sold_times">الأكثر صرفاً وشعبية 🔥</option>
            <option value="price_asc">السعر: من الأقل للأعلى 💵</option>
            <option value="price_desc">السعر: من الأعلى للأقل 💎</option>
            <option value="name">الاسم الإنجليزي (A-Z)</option>
            <option value="name_ar">الاسم العربي (أ-ي)</option>
          </select>

          <!-- View Mode Toggle -->
          <div class="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              @click="viewMode = 'grid'"
              :class="viewMode === 'grid' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'"
              class="p-2 rounded-lg transition-all"
              title="عرض كروت"
            >
              <LayoutGrid class="w-4 h-4" />
            </button>
            <button
              @click="viewMode = 'table'"
              :class="viewMode === 'table' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'"
              class="p-2 rounded-lg transition-all"
              title="عرض جدول"
            >
              <List class="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <!-- Quick Filter Pills -->
      <div class="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs">
        <span class="text-slate-400 font-medium ml-1">الشكل والنوع:</span>
        <button
          @click="setDosageFilter('')"
          :class="filters.dosageForm === '' ? 'bg-emerald-600 text-white font-bold' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'"
          class="px-3 py-1 rounded-lg transition-all"
        >
          الكل
        </button>
        <button
          @click="setDosageFilter('tablet')"
          :class="filters.dosageForm === 'tablet' ? 'bg-emerald-600 text-white font-bold' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'"
          class="px-3 py-1 rounded-lg transition-all"
        >
          أقراص (Tablets)
        </button>
        <button
          @click="setDosageFilter('capsule')"
          :class="filters.dosageForm === 'capsule' ? 'bg-emerald-600 text-white font-bold' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'"
          class="px-3 py-1 rounded-lg transition-all"
        >
          كبسولات (Capsules)
        </button>
        <button
          @click="setDosageFilter('sachet')"
          :class="filters.dosageForm === 'sachet' ? 'bg-emerald-600 text-white font-bold' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'"
          class="px-3 py-1 rounded-lg transition-all"
        >
          أكياس وفوار (Sachets)
        </button>
        <button
          @click="setDosageFilter('syrup')"
          :class="filters.dosageForm === 'syrup' ? 'bg-emerald-600 text-white font-bold' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'"
          class="px-3 py-1 rounded-lg transition-all"
        >
          شراب ومعلق (Syrup)
        </button>

        <div class="h-4 w-px bg-slate-300 dark:bg-slate-700 mx-1"></div>

        <button
          @click="setImportedFilter('local')"
          :class="filters.imported === 'local' ? 'bg-teal-600 text-white font-bold' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'"
          class="px-3 py-1 rounded-lg transition-all"
        >
          إنتاج محلي
        </button>
        <button
          @click="setImportedFilter('imported')"
          :class="filters.imported === 'imported' ? 'bg-cyan-600 text-white font-bold' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'"
          class="px-3 py-1 rounded-lg transition-all"
        >
          مستورد
        </button>
      </div>
    </div>

    <!-- ═══════════════════════════════════════════
         3. DRUG LIST (GRID OR TABLE)
    ═══════════════════════════════════════════ -->
    <div v-if="loading" class="py-24 text-center">
      <div class="inline-block animate-spin w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full mb-4"></div>
      <p class="text-base font-semibold text-slate-600 dark:text-slate-300">جاري تحميل وفهرسة الأدوية من الدليل الموحد...</p>
    </div>

    <div v-else-if="drugsList.length === 0" class="py-20 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8">
      <div class="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
        <Pill class="w-10 h-10" />
      </div>
      <h3 class="text-lg font-bold text-slate-700 dark:text-slate-200">لم يتم العثور على أدوية مطابقة لبحثك</h3>
      <p class="text-xs text-slate-500 mt-1.5 max-w-md mx-auto">
        جرب البحث بمصطلحات أخرى مثل "panadol" أو "باراسيتامول" أو مسح الفلاتر.
      </p>
      <button
        @click="resetAllFilters"
        class="mt-4 px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-sm"
      >
        إعادة ضبط الفلاتر
      </button>
    </div>

    <!-- ── GRID VIEW ── -->
    <div v-else-if="viewMode === 'grid'" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      <div
        v-for="drug in drugsList"
        :key="drug.id"
        class="group relative bg-white dark:bg-slate-900 border rounded-2xl p-4 transition-all duration-200 flex flex-col justify-between hover:shadow-lg"
        :class="[
          selectedDrugIds.includes(drug.id) 
            ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/20 dark:bg-emerald-950/20' 
            : drug.isImportedToInventory 
              ? 'border-teal-200 dark:border-teal-900/60 shadow-sm' 
              : 'border-slate-200 dark:border-slate-800 shadow-sm hover:border-slate-300'
        ]"
      >
        <!-- Card Top: Checkbox & Status Badges -->
        <div>
          <div class="flex items-start justify-between gap-2 mb-3">
            <div class="flex items-center gap-2">
              <input
                type="checkbox"
                :checked="selectedDrugIds.includes(drug.id)"
                @change="toggleSelectDrug(drug.id)"
                class="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
              />
              <span
                class="text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase"
                :class="drug.imported === 'imported' 
                  ? 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800' 
                  : 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800'"
              >
                {{ drug.imported === 'imported' ? 'مستورد' : 'محلي' }}
              </span>
            </div>

            <!-- In-Store Badge -->
            <span
              v-if="drug.isImportedToInventory"
              class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1"
            >
              <CheckCircle class="w-3 h-3 text-emerald-600" />
              <span>بالمخزن ({{ drug.currentStock || 0 }})</span>
            </span>
          </div>

          <!-- Drug Main Titles -->
          <div class="space-y-1">
            <h3 class="text-base font-bold text-slate-800 dark:text-slate-100 leading-snug line-clamp-2">
              {{ drug.arabic || drug.name }}
            </h3>
            <p class="text-xs text-slate-500 dark:text-slate-400 font-mono line-clamp-1">
              {{ drug.name }}
            </p>
          </div>

          <!-- Active Ingredient Badge -->
          <div v-if="drug.active" class="mt-2.5">
            <div class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700 max-w-full">
              <FlaskConical class="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span class="truncate" :title="drug.active">{{ drug.active }}</span>
            </div>
          </div>

          <!-- Specifications Row -->
          <div class="mt-3 grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-400">
            <div class="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/50 p-1.5 rounded-lg border border-slate-100 dark:border-slate-800">
              <Boxes class="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span class="truncate">{{ drug.dosage_form || 'قرص' }} • {{ drug.units }} شريط</span>
            </div>
            <div class="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/50 p-1.5 rounded-lg border border-slate-100 dark:border-slate-800">
              <Building class="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span class="truncate" :title="drug.company">{{ drug.company || 'غير محدد' }}</span>
            </div>
          </div>

          <!-- Barcode Pill -->
          <div v-if="drug.barcode" class="mt-2 flex items-center justify-between bg-slate-50 dark:bg-slate-800/40 px-2 py-1 rounded-lg border border-slate-100 dark:border-slate-800 text-[11px]">
            <div class="flex items-center gap-1 font-mono text-slate-500 text-[10px]">
              <Barcode class="w-3.5 h-3.5" />
              <span>{{ drug.barcode }}</span>
            </div>
            <button
              @click="copyToClipboard(drug.barcode)"
              class="text-slate-400 hover:text-emerald-600 text-[10px] flex items-center gap-0.5"
              title="نسخ الباركود"
            >
              <Copy class="w-3 h-3" />
            </button>
          </div>
        </div>

        <!-- Card Bottom: Pricing & Import Button -->
        <div class="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div class="flex items-baseline justify-between">
            <div>
              <span class="text-xs text-slate-400 block font-medium">سعر العلبة:</span>
              <div class="flex items-baseline gap-2">
                <span class="text-lg font-black text-emerald-600 dark:text-emerald-400 font-mono">
                  {{ drug.price }} ج.م
                </span>
                <span v-if="drug.oldprice && drug.oldprice !== drug.price" class="text-xs text-slate-400 line-through font-mono">
                  {{ drug.oldprice }} ج.م
                </span>
              </div>
            </div>

            <!-- Strip Price Calculation -->
            <div v-if="drug.units > 1" class="text-left">
              <span class="text-[10px] text-slate-400 block">سعر الشريط تقريباً:</span>
              <span class="text-xs font-bold text-teal-600 dark:text-teal-400 font-mono">
                {{ (parseFloat(drug.price) / drug.units).toFixed(2) }} ج.م
              </span>
            </div>
          </div>

          <!-- Action Button -->
          <button
            @click="openImportModal(drug)"
            class="w-full py-2 px-3 rounded-xl text-xs font-bold transition-all duration-200 flex items-center justify-center gap-2 shadow-sm"
            :class="drug.isImportedToInventory 
              ? 'bg-teal-50 hover:bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:hover:bg-teal-900/80 dark:text-teal-300 border border-teal-200 dark:border-teal-800' 
              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20 active:scale-[0.98]'"
          >
            <Plus class="w-4 h-4" />
            <span>{{ drug.isImportedToInventory ? 'تحديث أو إضافة رصيد' : 'إضافة لمخزن الصيدلية' }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- ── TABLE VIEW ── -->
    <div v-else class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-sm overflow-hidden">
      <div class="overflow-x-auto">
        <table class="w-full text-right text-xs">
          <thead class="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-bold border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th class="p-3 w-10">
                <input
                  type="checkbox"
                  :checked="isAllSelected"
                  @change="toggleSelectAll"
                  class="rounded text-emerald-600 cursor-pointer"
                />
              </th>
              <th class="p-3">اسم الدواء (عربي / إنجليزي)</th>
              <th class="p-3">المادة الفعالة</th>
              <th class="p-3">الشكل والوحدات</th>
              <th class="p-3">الشركة المصنعة</th>
              <th class="p-3">الباركود</th>
              <th class="p-3 text-left">السعر الرسمي</th>
              <th class="p-3 text-center">حالة المخزن</th>
              <th class="p-3 text-center">إجراء</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800/60">
            <tr
              v-for="drug in drugsList"
              :key="drug.id"
              class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
            >
              <td class="p-3">
                <input
                  type="checkbox"
                  :checked="selectedDrugIds.includes(drug.id)"
                  @change="toggleSelectDrug(drug.id)"
                  class="rounded text-emerald-600 cursor-pointer"
                />
              </td>
              <td class="p-3">
                <div class="font-bold text-slate-800 dark:text-slate-100">{{ drug.arabic || drug.name }}</div>
                <div class="text-[11px] text-slate-400 font-mono">{{ drug.name }}</div>
              </td>
              <td class="p-3 text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                {{ drug.active || '-' }}
              </td>
              <td class="p-3">
                <span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                  {{ drug.dosage_form }} ({{ drug.units }} شريط)
                </span>
              </td>
              <td class="p-3 text-slate-500 dark:text-slate-400">
                {{ drug.company }}
              </td>
              <td class="p-3 font-mono text-slate-500 text-[11px]">
                {{ drug.barcode || '-' }}
              </td>
              <td class="p-3 text-left">
                <span class="font-bold font-mono text-emerald-600 dark:text-emerald-400 text-sm">
                  {{ drug.price }} ج.م
                </span>
                <span v-if="drug.oldprice && drug.oldprice !== drug.price" class="block text-[10px] text-slate-400 line-through font-mono">
                  {{ drug.oldprice }} ج.م
                </span>
              </td>
              <td class="p-3 text-center">
                <span
                  v-if="drug.isImportedToInventory"
                  class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                >
                  بالمخزن ({{ drug.currentStock || 0 }})
                </span>
                <span v-else class="text-slate-400 text-[11px]">
                  غير مسجل
                </span>
              </td>
              <td class="p-3 text-center">
                <button
                  @click="openImportModal(drug)"
                  class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs shadow-sm transition-all"
                >
                  استيراد
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ═══════════════════════════════════════════
         4. PAGINATION CONTROLS
    ═══════════════════════════════════════════ -->
    <div
      v-if="directoryPagination.last_page > 1"
      class="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl"
    >
      <span class="text-xs text-slate-500">
        عرض الأدوية من <b class="text-slate-700 dark:text-slate-200">{{ directoryPagination.from }}</b> إلى <b class="text-slate-700 dark:text-slate-200">{{ directoryPagination.to }}</b> من أصل <b class="text-slate-700 dark:text-slate-200">{{ directoryPagination.total }}</b> صنف
      </span>

      <div class="flex items-center gap-1.5 text-xs">
        <button
          @click="loadDrugs(directoryPagination.current_page - 1)"
          :disabled="directoryPagination.current_page <= 1"
          class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
        >
          <ChevronRight class="w-4 h-4" />
          <span>السابق</span>
        </button>

        <span class="px-3 py-1.5 font-bold font-mono bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 rounded-lg">
          {{ directoryPagination.current_page }} / {{ directoryPagination.last_page }}
        </span>

        <button
          @click="loadDrugs(directoryPagination.current_page + 1)"
          :disabled="directoryPagination.current_page >= directoryPagination.last_page"
          class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1"
        >
          <span>التالي</span>
          <ChevronLeft class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- ═══════════════════════════════════════════
         5. ONE-CLICK IMPORT MODAL
    ═══════════════════════════════════════════ -->
    <div
      v-if="isImportModalOpen && selectedDrug"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
    >
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        <!-- Header -->
        <div class="px-6 py-4 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center backdrop-blur-md">
              <Pill class="w-5 h-5 text-emerald-200" />
            </div>
            <div>
              <h3 class="text-base font-bold text-white">إضافة الدواء إلى مخزون الصيدلية</h3>
              <p class="text-xs text-emerald-100/80">{{ selectedDrug.arabic || selectedDrug.name }}</p>
            </div>
          </div>
          <button @click="closeImportModal" class="p-2 rounded-xl text-emerald-100 hover:text-white hover:bg-white/10 transition-colors">
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Body -->
        <div class="p-6 space-y-4 overflow-y-auto">
          <!-- Drug summary box -->
          <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
            <div class="flex justify-between items-start">
              <div>
                <span class="text-xs font-bold text-slate-800 dark:text-slate-100">{{ selectedDrug.arabic }}</span>
                <span class="block text-[11px] text-slate-400 font-mono">{{ selectedDrug.name }}</span>
              </div>
              <span class="font-bold font-mono text-emerald-600 dark:text-emerald-400 text-base">
                {{ selectedDrug.price }} ج.م
              </span>
            </div>
            <div class="text-[11px] text-slate-500 flex flex-wrap gap-2 pt-2 border-t border-slate-200 dark:border-slate-700">
              <span>المادة: <b>{{ selectedDrug.active }}</b></span>
              <span>• الشركة: <b>{{ selectedDrug.company }}</b></span>
              <span>• الباركود: <b>{{ selectedDrug.barcode }}</b></span>
            </div>
          </div>

          <!-- Unit Breakdown Preview -->
          <div class="p-3.5 rounded-2xl bg-emerald-50/50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 space-y-2">
            <span class="text-xs font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
              <Boxes class="w-4 h-4 text-emerald-600" />
              الوحدات التي سيتم إنشاؤها تلقائياً بالصنف:
            </span>
            <div class="grid grid-cols-2 gap-2 text-xs">
              <div class="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-emerald-200/60 dark:border-emerald-800/60">
                <span class="text-slate-400 text-[10px] block">الوحدة الأساسية:</span>
                <span class="font-bold text-slate-800 dark:text-slate-100">علبة (Box)</span>
                <span class="block font-bold text-emerald-600 font-mono mt-0.5">{{ importForm.customSellingPrice || selectedDrug.price }} ج.م</span>
              </div>

              <div v-if="selectedDrug.units > 1" class="p-2.5 bg-white dark:bg-slate-800 rounded-xl border border-emerald-200/60 dark:border-emerald-800/60">
                <span class="text-slate-400 text-[10px] block">الوحدة الفرعية ({{ selectedDrug.units }} أشرطة):</span>
                <span class="font-bold text-slate-800 dark:text-slate-100">شريط (Strip)</span>
                <span class="block font-bold text-teal-600 font-mono mt-0.5">
                  {{ importForm.customStripPrice || (parseFloat(selectedDrug.price) / selectedDrug.units).toFixed(2) }} ج.م
                </span>
              </div>
            </div>
          </div>

          <!-- Form Options -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">الاسم بالعربية في النظام:</label>
              <input
                v-model="importForm.customNameAr"
                type="text"
                class="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">سعر بيع العلبة (ج.م):</label>
              <input
                v-model.number="importForm.customSellingPrice"
                type="number"
                step="0.5"
                class="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">الرصيد الافتتاحي (علب):</label>
              <input
                v-model.number="importForm.openingStock"
                type="number"
                min="0"
                placeholder="مثال: 10"
                class="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl font-mono text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label class="block font-semibold text-slate-700 dark:text-slate-300 mb-1">تاريخ انتهاء الصلاحية:</label>
              <input
                v-model="importForm.expiryDate"
                type="date"
                class="w-full p-2.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>
        </div>

        <!-- Footer -->
        <div class="px-6 py-4 bg-slate-50 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-3">
          <button
            @click="closeImportModal"
            class="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl hover:bg-slate-300 transition-all"
          >
            إلغاء
          </button>
          <button
            @click="executeImport"
            :disabled="importing"
            class="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
          >
            <CheckCircle v-if="!importing" class="w-4 h-4" />
            <div v-else class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            <span>{{ importing ? 'جاري الاستيراد...' : 'تأكيد وإضافة الصنف' }}</span>
          </button>
        </div>

      </div>
    </div>

    <!-- ═══════════════════════════════════════════
         6. API SYNC MODAL
    ═══════════════════════════════════════════ -->
    <div
      v-if="isSyncModalOpen"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
    >
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        <!-- Header -->
        <div class="px-6 py-4 bg-gradient-to-r from-teal-700 to-cyan-800 text-white flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center backdrop-blur-md">
              <RefreshCw class="w-5 h-5 text-cyan-200" />
            </div>
            <div>
              <h3 class="text-base font-bold text-white">مزامنة وتحديث دليل الأدوية</h3>
              <p class="text-xs text-cyan-100/80">استيراد بيانات الأدوية والأسعار بصيغة JSON القياسية</p>
            </div>
          </div>
          <button @click="closeSyncModal" class="p-2 rounded-xl text-cyan-100 hover:text-white hover:bg-white/10 transition-colors">
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Body -->
        <div class="p-6 space-y-4 overflow-y-auto text-xs">
          <p class="text-slate-600 dark:text-slate-300 leading-relaxed">
            الصق بيانات الـ API بصيغة JSON أدناه لتحديث الأسعار أو إضافة أدوية جديدة إلى الدليل المركزي:
          </p>

          <textarea
            v-model="syncJsonInput"
            rows="10"
            placeholder='{ "status": "success", "data": [ { "id": 24483, "name": "panadol...", "arabic": "بانادول...", "price": "39", "active": "...", "units": 2 } ] }'
            class="w-full p-3 font-mono text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-500"
          ></textarea>
        </div>

        <!-- Footer -->
        <div class="px-6 py-4 bg-slate-50 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-3">
          <button
            @click="closeSyncModal"
            class="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl hover:bg-slate-300 transition-all"
          >
            إلغاء
          </button>
          <button
            @click="executeSync"
            :disabled="syncing || !syncJsonInput.trim()"
            class="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw v-if="!syncing" class="w-4 h-4" />
            <div v-else class="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
            <span>{{ syncing ? 'جاري المزامنة...' : 'مزامنة وتحديث الدليل' }}</span>
          </button>
        </div>

      </div>
    </div>

  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { 
  Pill, Sparkles, Search, X, LayoutGrid, List, RefreshCw, 
  PlusCircle, Plus, Boxes, Building, Barcode, Copy, CheckCircle, 
  FlaskConical, ChevronRight, ChevronLeft, HelpCircle
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";
import { usePharmacyStore } from "@/modules/pharmacy/stores/pharmacyStore";
import { useToastStore } from "@/stores/base/toastStore";

const { locale } = useI18n();
const pharmacyStore = usePharmacyStore();
const toastStore = useToastStore();

const showHelp = ref(false);

const helpSections = computed(() => {
  const isAr = locale.value !== 'en';
  return [
    {
      title: isAr ? 'البحث الذكي في الدليل الدوائي' : 'Smart Drug Search',
      icon: Search,
      color: 'rgba(13, 148, 136, 0.12)',
      iconColor: '#0d9488',
      steps: [
        {
          title: isAr ? 'البحث متعدد المعايير' : 'Multi-Criteria Lookup',
          desc: isAr ? 'ابحث بالاسم التجاري (بانادول)، الاسم الإنجليزي (Panadol)، المادة الفعالة (Paracetamol)، أو الباركود.' : 'Search by brand name, generic chemical formula, barcode, or dosage form.'
        },
        {
          title: isAr ? 'الفلاتر والفرز' : 'Filters & Sorting',
          desc: isAr ? 'فرز الأدوية حسب الأكثر طلباً، الأحدث، أو التصفية حسب الشكل الدوائي ونوع الدواء (محلي / مستورد).' : 'Filter by local vs imported products, dosage form, or sort by sales velocity.'
        }
      ]
    },
    {
      title: isAr ? 'استيراد الأصناف لمخزون الصيدلية' : 'Catalog & Inventory Import',
      icon: Boxes,
      color: 'rgba(16, 185, 129, 0.12)',
      iconColor: '#10b981',
      steps: [
        {
          title: isAr ? 'تفكيك الوحدات التلقائي' : 'Automatic Unit Hierarchy',
          desc: isAr ? 'عند استيراد أي دواء، يقوم النظام بإنشاء وحدة العلبة الأساسية ووحدات الأشرطة الفرعية واحتساب أسعارها تلقائياً.' : 'Imports seamlessly create parent box and child strip units with automatic price fractioning.'
        },
        {
          title: isAr ? 'الاستيراد الجماعي' : 'Batch Import',
          desc: isAr ? 'حدد عدة أدوية من خلال مربعات الاختيار واستوردها دفعة واحدة للمخزن.' : 'Multi-select drug cards to batch import them directly into your pharmacy inventory.'
        }
      ]
    }
  ];
});

const helpTips = computed(() => {
  return locale.value !== 'en' ? [
    'الأدوية المتوفرة حالياً في مخزون صيدليتك تظهر عليها شارة خضراء مميزة.',
    'يمكنك تعديل سعر بيع العلبة أو الشريط والرصيد الافتتاحي أثناء نافذة الاستيراد.',
    'اضغط على زر (مزامنة الـ API) لتحديث قاعدة بيانات الأدوية وأسعار التسعيرة الجبرية الرسمية.'
  ] : [
    'Drugs already in your local inventory display a distinctive green "In Stock" badge.',
    'You can customize selling prices, initial stock quantities, and expiry dates during import.',
    'Click "API Sync" to update official drug pricing and newly registered pharmaceuticals.'
  ];
});

const loading = ref(false);
const viewMode = ref("grid"); // 'grid' | 'table'
const selectedDrugIds = ref([]);

const filters = reactive({
  search: "",
  sortBy: "sold_times",
  dosageForm: "",
  imported: "",
  company: ""
});

const drugsList = computed(() => pharmacyStore.drugDirectory || []);
const directoryPagination = computed(() => pharmacyStore.directoryPagination || { total: 0, per_page: 12, current_page: 1, last_page: 1, from: 0, to: 0 });

const inStoreCount = computed(() => drugsList.value.filter(d => d.isImportedToInventory).length);
const importedDrugsCount = computed(() => drugsList.value.filter(d => d.imported === 'imported').length);
const localDrugsCount = computed(() => drugsList.value.filter(d => d.imported === 'local').length);

let searchTimeout = null;
function onSearchInput() {
  if (searchTimeout) clearTimeout(searchTimeout);
  searchTimeout = setTimeout(() => {
    loadDrugs(1);
  }, 350);
}

function clearSearch() {
  filters.search = "";
  loadDrugs(1);
}

function setDosageFilter(form) {
  filters.dosageForm = form;
  loadDrugs(1);
}

function setImportedFilter(type) {
  filters.imported = filters.imported === type ? "" : type;
  loadDrugs(1);
}

function resetAllFilters() {
  filters.search = "";
  filters.sortBy = "sold_times";
  filters.dosageForm = "";
  filters.imported = "";
  filters.company = "";
  loadDrugs(1);
}

async function loadDrugs(page = 1) {
  loading.value = true;
  try {
    await pharmacyStore.fetchDrugDirectory({
      search: filters.search,
      sortBy: filters.sortBy,
      dosageForm: filters.dosageForm,
      imported: filters.imported,
      company: filters.company,
      page,
      pageSize: 12
    });
  } catch (err) {
    console.error("Failed to load drug directory", err);
    toastStore.addErrorToast("فشل تحميل بيانات دليل الأدوية");
  } finally {
    loading.value = false;
  }
}

// ── Multi-select ──
const isAllSelected = computed(() => {
  return drugsList.value.length > 0 && drugsList.value.every(d => selectedDrugIds.value.includes(d.id));
});

function toggleSelectAll() {
  if (isAllSelected.value) {
    selectedDrugIds.value = [];
  } else {
    selectedDrugIds.value = drugsList.value.map(d => d.id);
  }
}

function toggleSelectDrug(id) {
  const idx = selectedDrugIds.value.indexOf(id);
  if (idx > -1) {
    selectedDrugIds.value.splice(idx, 1);
  } else {
    selectedDrugIds.value.push(id);
  }
}

function copyToClipboard(text) {
  if (!text) return;
  navigator.clipboard.writeText(text);
  toastStore.addSuccessToast(`تم نسخ الباركود: ${text}`);
}

// ── Single Import Modal ──
const isImportModalOpen = ref(false);
const selectedDrug = ref(null);
const importing = ref(false);
const importForm = reactive({
  customNameAr: "",
  customSellingPrice: null,
  customStripPrice: null,
  openingStock: 0,
  expiryDate: ""
});

function openImportModal(drug) {
  selectedDrug.value = drug;
  importForm.customNameAr = drug.arabic || drug.name;
  importForm.customSellingPrice = parseFloat(drug.price);
  importForm.customStripPrice = drug.units > 1 ? parseFloat((parseFloat(drug.price) / drug.units).toFixed(2)) : null;
  importForm.openingStock = 0;
  
  // Set default expiry date to 2 years from now
  const d = new Date();
  d.setFullYear(d.getFullYear() + 2);
  importForm.expiryDate = d.toISOString().split("T")[0];
  
  isImportModalOpen.value = true;
}

function closeImportModal() {
  isImportModalOpen.value = false;
  selectedDrug.value = null;
}

async function executeImport() {
  if (!selectedDrug.value) return;
  importing.value = true;
  try {
    const res = await pharmacyStore.importDrugToInventory({
      drugId: selectedDrug.value.id,
      customNameAr: importForm.customNameAr,
      customSellingPrice: importForm.customSellingPrice,
      customStripPrice: importForm.customStripPrice,
      openingStock: importForm.openingStock > 0 ? importForm.openingStock : null,
      expiryDate: importForm.expiryDate ? new Date(importForm.expiryDate) : null
    });
    
    toastStore.addSuccessToast(res?.message || "تم استيراد الدواء بنجاح!");
    closeImportModal();
    await loadDrugs(directoryPagination.value.current_page);
  } catch (err) {
    console.error("Import failed", err);
    toastStore.addErrorToast("فشل استيراد الصنف إلى المخزون");
  } finally {
    importing.value = false;
  }
}

// ── Batch Import Modal ──
async function openBatchImportModal() {
  if (selectedDrugIds.value.length === 0) return;
  if (!confirm(`هل أنت متأكد من استيراد ${selectedDrugIds.value.length} صنف إلى مخزن الصيدلية دفعة واحدة؟`)) return;

  loading.value = true;
  try {
    await pharmacyStore.batchImportDrugs({
      drugIds: selectedDrugIds.value
    });
    toastStore.addSuccessToast(`تم استيراد ${selectedDrugIds.value.length} صنف بنجاح إلى مخزن الصيدلية!`);
    selectedDrugIds.value = [];
    await loadDrugs(directoryPagination.value.current_page);
  } catch (err) {
    console.error("Batch import failed", err);
    toastStore.addErrorToast("فشل الاستيراد الجماعي للأدوية");
  } finally {
    loading.value = false;
  }
}

// ── API Sync Modal ──
const isSyncModalOpen = ref(false);
const syncJsonInput = ref("");
const syncing = ref(false);

function openSyncModal() {
  syncJsonInput.value = "";
  isSyncModalOpen.value = true;
}

function closeSyncModal() {
  isSyncModalOpen.value = false;
}

async function executeSync() {
  if (!syncJsonInput.value.trim()) return;
  syncing.value = true;
  try {
    let payload;
    try {
      payload = JSON.parse(syncJsonInput.value.trim());
    } catch {
      toastStore.addErrorToast("صيغة JSON غير صحيحة. يرجى التحقق من الأقواس والفواصل.");
      syncing.value = false;
      return;
    }

    await pharmacyStore.syncDrugApiData(payload);
    toastStore.addSuccessToast("تمت مزامنة وتحديث دليل الأدوية بنجاح!");
    closeSyncModal();
    await loadDrugs(1);
  } catch (err) {
    console.error("Sync API failed", err);
    toastStore.addErrorToast("فشل مزامنة بيانات الـ API");
  } finally {
    syncing.value = false;
  }
}

onMounted(() => {
  loadDrugs(1);
});
</script>

<style scoped>
.animate-fade-in {
  animation: fadeIn 0.2s ease-out;
}
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: scale(0.98);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

.animate-bounce-subtle {
  animation: bounceSubtle 2s infinite ease-in-out;
}
@keyframes bounceSubtle {
  0%, 100% {
    transform: translateY(0);
  }
  50% {
    transform: translateY(-3px);
  }
}
</style>
