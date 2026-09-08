<template>
  <div class="p-2 sm:p-4 md:p-6 space-y-4 md:space-y-6 max-w-[1600px] w-full mx-auto min-h-screen text-slate-800 dark:text-slate-100 overflow-x-hidden">
    
    <!-- ═══════════════════════════════════════════
         1. HERO HEADER & INTERACTIVE METRICS BANNER
    ═══════════════════════════════════════════ -->
    <div class="relative overflow-hidden rounded-2xl md:rounded-3xl bg-gradient-to-br from-emerald-600 via-teal-700 to-cyan-800 text-white p-4 sm:p-6 md:p-8 shadow-xl">
      <!-- Background glow effects -->
      <div class="absolute -top-24 -right-24 w-96 h-96 bg-white/10 rounded-full blur-3xl pointer-events-none"></div>
      <div class="absolute -bottom-24 -left-24 w-80 h-80 bg-teal-400/20 rounded-full blur-2xl pointer-events-none"></div>

      <div class="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div class="space-y-2">
          <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-md text-emerald-100 text-xs font-semibold border border-white/20">
            <Sparkles class="w-3.5 h-3.5 text-amber-300 animate-pulse" />
            <span>الدليل الدوائي الموحد • فلاتر النواقص والباركود والرقابة الطبية</span>
          </div>
          <h1 class="text-2xl md:text-3xl font-black tracking-tight text-white flex items-center gap-3">
            <Pill class="w-8 h-8 text-emerald-200" />
            دليل الأدوية والأسعار الرسمية
          </h1>
          <p class="text-emerald-100/90 text-sm max-w-2xl leading-relaxed">
            ابحث في 26,563 صنف دوائي مصري معتمد. تتبع الأصناف التي ليس لها باركود، الأدوية التي تغيرت أسعارها، الأدوية الخاضعة لجدول المخدرات، واستورد أي صنف لمخزون الصيدلية بضغطة زر.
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
            @click="triggerFeedCatalog"
            :disabled="seeding"
            class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-900 text-xs font-bold transition-all duration-200 shadow-lg flex items-center gap-2 hover:scale-[1.02] active:scale-95 disabled:opacity-60 cursor-pointer"
            title="تغذية قاعدة البيانات بكامل أدوية السوق المصري (26,563 دواء)"
          >
            <Database class="w-4 h-4 text-slate-950" :class="{ 'animate-spin': seeding }" />
            <span>{{ seeding ? 'جاري تغذية الأصناف...' : 'تغذية كامل الأدوية (26,563 صنف)' }}</span>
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
            class="px-5 py-2.5 rounded-xl bg-white text-slate-900 text-xs font-bold transition-all duration-200 shadow-lg flex items-center gap-2 hover:scale-[1.02] active:scale-95 animate-bounce-subtle cursor-pointer"
          >
            <PlusCircle class="w-4 h-4 text-emerald-600" />
            <span>استيراد المحدد ({{ selectedDrugIds.length }}) للمخزن</span>
          </button>
        </div>
      </div>

      <!-- Quick Click-to-Filter Metrics Grid -->
      <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-6 pt-6 border-t border-white/15">
        <!-- 1. Total Catalog -->
        <button
          @click="resetAllFilters"
          class="bg-white/10 hover:bg-white/20 backdrop-blur-md rounded-2xl p-3 border border-white/10 text-right transition-all cursor-pointer group"
          :class="{ 'ring-2 ring-white bg-white/25': isNoFilterActive }"
        >
          <span class="text-[11px] text-emerald-100/80 block group-hover:text-white">إجمالي الدليل</span>
          <span class="text-lg md:text-xl font-black text-white font-mono mt-0.5 block">
            {{ catalogStats?.totalCatalogCount || 26563 }}
          </span>
        </button>

        <!-- 2. Missing Barcode (Hot Filter) -->
        <button
          @click="setDataQualityFilter('missing_barcode')"
          class="bg-amber-500/20 hover:bg-amber-500/30 backdrop-blur-md rounded-2xl p-3 border border-amber-300/30 text-right transition-all cursor-pointer group"
          :class="{ 'ring-2 ring-amber-300 bg-amber-500/40': filters.dataQualityFilter === 'missing_barcode' }"
          title="تصفية الأدوية التي ليس لها باركود مسجل"
        >
          <div class="flex items-center justify-between">
            <span class="text-[11px] text-amber-200 font-bold block">⚠️ بدون باركود</span>
            <Barcode class="w-3.5 h-3.5 text-amber-300" />
          </div>
          <span class="text-lg md:text-xl font-black text-amber-200 font-mono mt-0.5 block">
            {{ catalogStats?.missingBarcodeCount || 16026 }}
          </span>
        </button>

        <!-- 3. Price Changed -->
        <button
          @click="setDataQualityFilter('price_changed')"
          class="bg-cyan-500/20 hover:bg-cyan-500/30 backdrop-blur-md rounded-2xl p-3 border border-cyan-300/30 text-right transition-all cursor-pointer group"
          :class="{ 'ring-2 ring-cyan-300 bg-cyan-500/40': filters.dataQualityFilter === 'price_changed' }"
          title="أدوية تغيرت أسعارها الرسمية"
        >
          <div class="flex items-center justify-between">
            <span class="text-[11px] text-cyan-200 font-bold block">🏷️ تغير سعره</span>
            <TrendingUp class="w-3.5 h-3.5 text-cyan-300" />
          </div>
          <span class="text-lg md:text-xl font-black text-cyan-200 font-mono mt-0.5 block">
            {{ catalogStats?.priceChangedCount || 4820 }}
          </span>
        </button>

        <!-- 4. In Pharmacy Store -->
        <button
          @click="setInventoryFilter('imported_to_inventory')"
          class="bg-emerald-500/25 hover:bg-emerald-500/35 backdrop-blur-md rounded-2xl p-3 border border-emerald-300/30 text-right transition-all cursor-pointer group"
          :class="{ 'ring-2 ring-emerald-300 bg-emerald-500/45': filters.inventoryFilter === 'imported_to_inventory' }"
          title="أدوية مستوردة وموجودة بمخزن صيدليتك"
        >
          <div class="flex items-center justify-between">
            <span class="text-[11px] text-emerald-200 font-bold block">📦 بمخزنك</span>
            <CheckCircle class="w-3.5 h-3.5 text-emerald-300" />
          </div>
          <span class="text-lg md:text-xl font-black text-emerald-100 font-mono mt-0.5 block">
            {{ catalogStats?.importedToInventoryCount ?? inStoreCount }}
          </span>
        </button>

        <!-- 5. Narcotics / Controlled -->
        <button
          @click="setRegulatoryFilter('narcotic')"
          class="bg-rose-500/20 hover:bg-rose-500/30 backdrop-blur-md rounded-2xl p-3 border border-rose-300/30 text-right transition-all cursor-pointer group"
          :class="{ 'ring-2 ring-rose-300 bg-rose-500/40': filters.regulatoryFilter === 'narcotic' }"
          title="أدوية جدول ومخدرات خاضعة للرقابة الصارمة"
        >
          <div class="flex items-center justify-between">
            <span class="text-[11px] text-rose-200 font-bold block">🔒 جدول ومخدرات</span>
            <Lock class="w-3.5 h-3.5 text-rose-300" />
          </div>
          <span class="text-lg md:text-xl font-black text-rose-200 font-mono mt-0.5 block">
            مشدد (Rx)
          </span>
        </button>

        <!-- 6. Incomplete Data -->
        <button
          @click="setDataQualityFilter('incomplete')"
          class="bg-purple-500/20 hover:bg-purple-500/30 backdrop-blur-md rounded-2xl p-3 border border-purple-300/30 text-right transition-all cursor-pointer group"
          :class="{ 'ring-2 ring-purple-300 bg-purple-500/40': filters.dataQualityFilter === 'incomplete' }"
          title="أصناف ينقصها باركود أو مادة فعالة أو شكل دوائي"
        >
          <div class="flex items-center justify-between">
            <span class="text-[11px] text-purple-200 font-bold block">⚠️ ناقص بيانات</span>
            <FileQuestion class="w-3.5 h-3.5 text-purple-300" />
          </div>
          <span class="text-lg md:text-xl font-black text-purple-200 font-mono mt-0.5 block">
            {{ catalogStats?.incompleteDataCount || 16180 }}
          </span>
        </button>
      </div>
    </div>

    <!-- ═══════════════════════════════════════════
         2. CLEAN SEARCH & ADVANCED FILTER TOOLBAR
    ═══════════════════════════════════════════ -->
    <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-4 shadow-sm space-y-3">
      
      <!-- Primary Search & Action Bar -->
      <div class="flex flex-col md:flex-row items-center gap-2.5">
        <!-- Live Search Input -->
        <div class="relative flex-1 w-full">
          <Search class="w-5 h-5 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
          <input
            v-model="filters.search"
            @input="onSearchInput"
            type="text"
            placeholder="ابحث بالاسم التجاري (بانادول...)، المادة الفعالة (Paracetamol...)، أو الباركود..."
            class="w-full pl-10 pr-11 py-2.5 text-sm bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-2xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent text-slate-800 dark:text-slate-100 placeholder-slate-400 transition-all font-sans"
          />
          <button
            v-if="filters.search"
            @click="clearSearch"
            class="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1 rounded-md cursor-pointer"
          >
            <X class="w-4 h-4" />
          </button>
        </div>

        <!-- Advanced Filter Toggle Button -->
        <button
          @click="showAdvancedFilters = !showAdvancedFilters"
          class="w-full md:w-auto px-4 py-2.5 rounded-2xl text-xs font-bold border transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
          :class="[
            showAdvancedFilters || activeFiltersCount > 0
              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 shadow-sm'
              : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700/80'
          ]"
        >
          <SlidersHorizontal class="w-4 h-4" />
          <span>تصفية متقدمة</span>
          <span
            v-if="activeFiltersCount > 0"
            class="px-1.5 py-0.2 rounded-full text-[10px] font-black bg-emerald-600 text-white min-w-[18px] text-center"
          >
            {{ activeFiltersCount }}
          </span>
          <ChevronDown
            class="w-3.5 h-3.5 transition-transform duration-200"
            :class="{ 'rotate-180': showAdvancedFilters }"
          />
        </button>

        <!-- Sort By Dropdown -->
        <div class="flex items-center gap-2 w-full md:w-auto">
          <select
            v-model="filters.sortBy"
            @change="loadDrugs(1)"
            class="w-full md:w-auto px-3.5 py-2.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-2xl text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
          >
            <option value="sold_times">الأكثر صرفاً 🔥</option>
            <option value="price_asc">السعر: الأقل أولاً 💵</option>
            <option value="price_desc">السعر: الأعلى أولاً 💎</option>
            <option value="price_diff_desc">أعلى تغير سعري 🏷️</option>
            <option value="name">الاسم (A-Z)</option>
            <option value="name_ar">الاسم العربي (أ-ي)</option>
          </select>

          <!-- View Mode Toggle -->
          <div class="flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl border border-slate-200 dark:border-slate-700 shrink-0">
            <button
              @click="viewMode = 'grid'"
              :class="viewMode === 'grid' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'"
              class="p-2 rounded-xl transition-all cursor-pointer"
              title="عرض كروت"
            >
              <LayoutGrid class="w-4 h-4" />
            </button>
            <button
              @click="viewMode = 'table'"
              :class="viewMode === 'table' ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm' : 'text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'"
              class="p-2 rounded-xl transition-all cursor-pointer"
              title="عرض جدول"
            >
              <List class="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <!-- Quick Clean Tabs Bar (Single Row, sleek) -->
      <div class="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs no-scrollbar border-t border-slate-100 dark:border-slate-800/80 pt-2.5">
        <button
          @click="selectQuickTab('all')"
          :class="currentQuickTab === 'all' ? 'bg-slate-800 dark:bg-slate-100 text-white dark:text-slate-900 font-bold shadow-sm' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'"
          class="px-3.5 py-1.5 rounded-xl text-xs transition-all whitespace-nowrap cursor-pointer shrink-0"
        >
          الكل ({{ (catalogStats?.totalCatalogCount || 26563).toLocaleString() }})
        </button>

        <button
          @click="selectQuickTab('missing_barcode')"
          :class="currentQuickTab === 'missing_barcode' ? 'bg-amber-600 text-white font-bold shadow-sm' : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200/80 dark:border-amber-800/50 hover:bg-amber-100'"
          class="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
        >
          <Barcode class="w-3.5 h-3.5" />
          <span>⚠️ بدون باركود ({{ (catalogStats?.missingBarcodeCount || 16026).toLocaleString() }})</span>
        </button>

        <button
          @click="selectQuickTab('price_changed')"
          :class="currentQuickTab === 'price_changed' ? 'bg-cyan-600 text-white font-bold shadow-sm' : 'bg-cyan-50 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300 border border-cyan-200/80 dark:border-cyan-800/50 hover:bg-cyan-100'"
          class="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
        >
          <TrendingUp class="w-3.5 h-3.5" />
          <span>🏷️ تغير السعر ({{ (catalogStats?.priceChangedCount || 4820).toLocaleString() }})</span>
        </button>

        <button
          @click="selectQuickTab('narcotic')"
          :class="currentQuickTab === 'narcotic' ? 'bg-rose-600 text-white font-bold shadow-sm' : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800/50 hover:bg-rose-100'"
          class="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
        >
          <Lock class="w-3.5 h-3.5" />
          <span>🔒 جدول ومخدرات</span>
        </button>

        <button
          @click="selectQuickTab('in_store')"
          :class="currentQuickTab === 'in_store' ? 'bg-emerald-600 text-white font-bold shadow-sm' : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/50 hover:bg-emerald-100'"
          class="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
        >
          <CheckCircle class="w-3.5 h-3.5" />
          <span>📦 بمخزن صيدليتك</span>
        </button>

        <button
          @click="selectQuickTab('complete')"
          :class="currentQuickTab === 'complete' ? 'bg-teal-600 text-white font-bold shadow-sm' : 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border border-teal-200/80 dark:border-teal-800/50 hover:bg-teal-100'"
          class="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
        >
          <CheckCheck class="w-3.5 h-3.5" />
          <span>✨ مكتمل 100%</span>
        </button>
      </div>

      <!-- Collapsible Advanced Filters Drawer -->
      <div
        v-if="showAdvancedFilters"
        class="pt-3 border-t border-slate-100 dark:border-slate-800 animate-fade-in"
      >
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50/70 dark:bg-slate-800/50 p-3.5 rounded-2xl border border-slate-100 dark:border-slate-800">
          
          <!-- 1. Top Companies -->
          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">🏢 الشركة المصنعة:</label>
            <select
              v-model="filters.company"
              @change="loadDrugs(1)"
              class="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="">كل الشركات (26,563 صنف)</option>
              <option value="gsk">GlaxoSmithKline (GSK)</option>
              <option value="novartis">Novartis</option>
              <option value="sanofi">Sanofi</option>
              <option value="eva pharma">Eva Pharma (إيفا فارما)</option>
              <option value="amoun">Amoun (آمون)</option>
              <option value="pharco">Pharco (فاركو)</option>
              <option value="eipico">EIPICO (إيبيكو)</option>
              <option value="pfizer">Pfizer (فايزر)</option>
              <option value="sedico">Sedico (سيديكو)</option>
              <option value="medical union pharmaceuticals">Medical Union (ميديكال يونيون)</option>
              <option value="marcyrl">Marcyrl (ماركيرل)</option>
              <option value="astellas">Astellas</option>
            </select>
          </div>

          <!-- 2. Dosage Form -->
          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">💊 الشكل الصيدلي:</label>
            <select
              v-model="filters.dosageForm"
              @change="loadDrugs(1)"
              class="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="">جميع الأشكال الصيدلية</option>
              <option value="tablet">أقراص (Tablets)</option>
              <option value="capsule">كبسولات (Capsules)</option>
              <option value="syrup">شراب ومعلق (Syrup)</option>
              <option value="ampoule">حقن وأمبولات (Ampoules)</option>
              <option value="cream">مراهم وكريمات (Topical)</option>
              <option value="drops">نقط وقطرات (Drops)</option>
            </select>
          </div>

          <!-- 3. Regulatory Level -->
          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">🔒 الرقابة والتصنيف:</label>
            <select
              v-model="filters.regulatoryFilter"
              @change="loadDrugs(1)"
              class="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="">كل مستويات الرقابة</option>
              <option value="narcotic">🔒 جدول ومخدرات (حتمية روشتة)</option>
              <option value="injection">💉 حقن ومحاليل (Rx)</option>
              <option value="prescription">🩺 روشتة تخصصية (مضاد/ضغط/سكر)</option>
              <option value="otc">🟢 أدوية عامة حرة (OTC)</option>
            </select>
          </div>

          <!-- 4. Clinical Safety & Warnings -->
          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">🛡️ الموانع والتحذيرات السريرية:</label>
            <select
              v-model="filters.warningFilter"
              @change="loadDrugs(1)"
              class="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="">كل الحالات السريرية</option>
              <option value="pregnancy_safe">🤰 آمن للحمل</option>
              <option value="hypertension_safe">🩸 آمن للضغط</option>
              <option value="diabetes_safe">🍬 آمن للسكر</option>
              <option value="kidney_safe">🫘 آمن للكلى</option>
              <option value="pregnancy">⚠️ محاذير الحمل والرضاعة</option>
              <option value="hypertension">⚠️ محاذير ارتفاع ضغط الدم</option>
              <option value="diabetes">⚠️ محاذير السكري</option>
            </select>
          </div>

          <!-- 5. Data Quality -->
          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">📊 اكتمال وجودة البيانات:</label>
            <select
              v-model="filters.dataQualityFilter"
              @change="loadDrugs(1)"
              class="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="">كل السجلات</option>
              <option value="missing_barcode">⚠️ أصناف بدون باركود مسجل</option>
              <option value="has_barcode">✅ أصناف بباركود معتمد</option>
              <option value="price_changed">🏷️ أصناف بتغير سعري</option>
              <option value="missing_active">🧪 أصناف بدون مادة فعالة</option>
              <option value="incomplete">⚠️ أصناف ببيانات غير مكتملة</option>
              <option value="complete">✨ أصناف مكتملة 100%</option>
            </select>
          </div>

          <!-- 6. Inventory Status -->
          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">📦 حالة مخزون الصيدلية:</label>
            <select
              v-model="filters.inventoryFilter"
              @change="loadDrugs(1)"
              class="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="">الكل (مستورد وغير مستورد)</option>
              <option value="imported_to_inventory">📦 متوفر بمخزن الصيدلية فقط</option>
              <option value="not_imported">⏳ غير مستورد لمخزن الصيدلية</option>
            </select>
          </div>

          <!-- 7. Local vs Imported Origin -->
          <div>
            <label class="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">🌍 بلد الإنتاج:</label>
            <select
              v-model="filters.imported"
              @change="loadDrugs(1)"
              class="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="">الإنتاج المحلي والمستورد</option>
              <option value="local">إنتاج محلي مصري</option>
              <option value="imported">دواء مستورد</option>
            </select>
          </div>

          <!-- 8. Reset Action -->
          <div class="flex items-end">
            <button
              @click="resetAllFilters"
              class="w-full px-3 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RotateCcw class="w-3.5 h-3.5" />
              <span>إعادة ضبط كافة الفلاتر</span>
            </button>
          </div>

        </div>
      </div>

      <!-- Active Filter Chips (Only appears when any filter is active) -->
      <div
        v-if="activeFiltersCount > 0"
        class="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500"
      >
        <span class="text-[11px] font-bold text-slate-400 ml-1">الفلاتر المطبقة:</span>

        <!-- Company Chip -->
        <span
          v-if="filters.company"
          class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[11px]"
        >
          🏢 {{ filters.company }}
          <button @click="filters.company = ''; loadDrugs(1);" class="hover:text-red-500 cursor-pointer"><X class="w-3 h-3" /></button>
        </span>

        <!-- Dosage Chip -->
        <span
          v-if="filters.dosageForm"
          class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-800 text-[11px]"
        >
          💊 {{ getDosageLabel(filters.dosageForm) }}
          <button @click="filters.dosageForm = ''; loadDrugs(1);" class="hover:text-red-500 cursor-pointer"><X class="w-3 h-3" /></button>
        </span>

        <!-- Regulatory Chip -->
        <span
          v-if="filters.regulatoryFilter"
          class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[11px]"
        >
          🔒 {{ getRegulatoryFilterLabel(filters.regulatoryFilter) }}
          <button @click="filters.regulatoryFilter = ''; loadDrugs(1);" class="hover:text-red-500 cursor-pointer"><X class="w-3 h-3" /></button>
        </span>

        <!-- Data Quality Chip -->
        <span
          v-if="filters.dataQualityFilter"
          class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[11px]"
        >
          📊 {{ getDataQualityFilterLabel(filters.dataQualityFilter) }}
          <button @click="filters.dataQualityFilter = ''; loadDrugs(1);" class="hover:text-red-500 cursor-pointer"><X class="w-3 h-3" /></button>
        </span>

        <!-- Safety Chip -->
        <span
          v-if="filters.warningFilter"
          class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 text-[11px]"
        >
          🛡️ {{ getSafetyFilterLabel(filters.warningFilter) }}
          <button @click="filters.warningFilter = ''; loadDrugs(1);" class="hover:text-red-500 cursor-pointer"><X class="w-3 h-3" /></button>
        </span>

        <!-- Inventory Chip -->
        <span
          v-if="filters.inventoryFilter"
          class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/50 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 text-[11px]"
        >
          📦 {{ filters.inventoryFilter === 'imported_to_inventory' ? 'بالمخزن' : 'غير مستورد' }}
          <button @click="filters.inventoryFilter = ''; loadDrugs(1);" class="hover:text-red-500 cursor-pointer"><X class="w-3 h-3" /></button>
        </span>

        <!-- Clear All Chip -->
        <button
          @click="resetAllFilters"
          class="text-[11px] text-red-600 hover:text-red-700 dark:text-red-400 font-bold mr-auto cursor-pointer"
        >
          مسح الكل
        </button>
      </div>

    </div>

    <!-- ═══════════════════════════════════════════
         3. DRUG LIST (RICH GRID CARDS OR TABLE)
    ═══════════════════════════════════════════ -->
    <div v-if="loading" class="py-24 text-center">
      <div class="inline-block animate-spin w-10 h-10 border-4 border-emerald-500 border-t-transparent rounded-full mb-4"></div>
      <p class="text-base font-semibold text-slate-600 dark:text-slate-300">جاري تحميل وفهرسة الأدوية من الدليل الموحد...</p>
    </div>

    <div v-else-if="drugsList.length === 0" class="py-20 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-8">
      <div class="w-20 h-20 bg-slate-100 dark:bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-400">
        <Pill class="w-10 h-10" />
      </div>
      <h3 class="text-lg font-bold text-slate-700 dark:text-slate-200">لم يتم العثور على أدوية مطابقة لبحثك أو الفلاتر المحددة</h3>
      <p class="text-xs text-slate-500 mt-1.5 max-w-md mx-auto">
        جرب البحث بمصطلحات أخرى أو إعادة ضبط الفلاتر للاطلاع على كامل الدليل (26,563 صنف).
      </p>
      <button
        @click="resetAllFilters"
        class="mt-4 px-4 py-2 bg-emerald-600 text-white text-xs font-bold rounded-xl hover:bg-emerald-700 transition-all shadow-sm cursor-pointer"
      >
        إعادة ضبط كافة الفلاتر
      </button>
    </div>

    <!-- ── GRID VIEW: SUPER CHARGED DRUG CARDS ── -->
    <div v-else-if="viewMode === 'grid'" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
      <div
        v-for="drug in drugsList"
        :key="drug.id"
        class="group relative bg-white dark:bg-slate-900 border rounded-3xl p-4 transition-all duration-200 flex flex-col justify-between hover:shadow-xl hover:-translate-y-0.5"
        :class="[
          selectedDrugIds.includes(drug.id) 
            ? 'border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/20 dark:bg-emerald-950/20' 
            : drug.isImportedToInventory 
              ? 'border-teal-200 dark:border-teal-900/60 shadow-sm' 
              : 'border-slate-200 dark:border-slate-800 shadow-sm hover:border-slate-300 dark:hover:border-slate-700'
        ]"
      >
        <!-- Top Tags & Badges Header -->
        <div>
          <div class="flex items-start justify-between gap-2 mb-2.5">
            <!-- Left Badges: Checkbox & Origin & Barcode Warning -->
            <div class="flex flex-wrap items-center gap-1.5">
              <input
                type="checkbox"
                :checked="selectedDrugIds.includes(drug.id)"
                @change="toggleSelectDrug(drug.id)"
                class="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer mt-0.5"
              />
              
              <!-- Origin Tag -->
              <span
                class="text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase"
                :class="drug.imported === 'imported' 
                  ? 'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800' 
                  : 'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800'"
              >
                {{ drug.imported === 'imported' ? 'مستورد' : 'محلي' }}
              </span>

              <!-- MISSING BARCODE BADGE -->
              <span
                v-if="!drug.barcode"
                class="text-[10px] font-black px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300 border border-amber-300 dark:border-amber-700 flex items-center gap-1 animate-pulse"
                title="هذا الصنف ليس له باركود دولي مسجل"
              >
                <Barcode class="w-3 h-3 text-amber-600 dark:text-amber-400" />
                <span>بدون باركود</span>
              </span>

              <!-- PRICE CHANGE BADGE -->
              <span
                v-if="getPriceDiff(drug)"
                class="text-[10px] font-black px-2 py-0.5 rounded-full flex items-center gap-0.5 border"
                :class="getPriceDiff(drug).isIncrease 
                  ? 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800' 
                  : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'"
                :title="`السعر القديم: ${getPriceDiff(drug).oldPrice} ج.م • السعر الجديد: ${getPriceDiff(drug).newPrice} ج.م`"
              >
                <TrendingUp v-if="getPriceDiff(drug).isIncrease" class="w-3 h-3 text-rose-500" />
                <TrendingDown v-else class="w-3 h-3 text-emerald-500" />
                <span>{{ getPriceDiff(drug).percent }}</span>
              </span>
            </div>

            <!-- In-Store Status Badge -->
            <span
              v-if="drug.isImportedToInventory"
              class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1 shrink-0"
            >
              <CheckCircle class="w-3 h-3 text-emerald-600" />
              <span>بالمخزن ({{ drug.currentStock || 0 }})</span>
            </span>
          </div>

          <!-- Regulatory Classification Pill -->
          <div class="mb-2">
            <span
              class="text-[10px] font-black px-2 py-0.5 rounded-lg border inline-flex items-center gap-1"
              :class="getRegulatoryTag(drug).classes"
            >
              <component :is="getRegulatoryTag(drug).icon" class="w-3 h-3" />
              <span>{{ getRegulatoryTag(drug).label }}</span>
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

          <!-- Active Ingredient Badge / Missing Warning -->
          <div class="mt-2.5">
            <div
              v-if="drug.active"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700 max-w-full"
            >
              <FlaskConical class="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span class="truncate" :title="drug.active">{{ drug.active }}</span>
            </div>
            <div
              v-else
              class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 text-[10px] font-semibold border border-orange-200 dark:border-orange-800/60"
            >
              <AlertCircle class="w-3 h-3 text-orange-500" />
              <span>مادة فعالة غير مسجلة بالدليل</span>
            </div>
          </div>

          <!-- Specifications Row (Dosage Form & Manufacturer) -->
          <div class="mt-3 grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-400">
            <div class="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
              <Boxes class="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span class="truncate">{{ drug.dosage_form || 'قرص' }} • {{ drug.units }} شريط</span>
            </div>
            <div class="flex items-center gap-1.5 bg-slate-50 dark:bg-slate-800/50 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
              <Building class="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span class="truncate" :title="drug.company">{{ drug.company || 'شركة غير محددة' }}</span>
            </div>
          </div>

          <!-- Barcode Row: Value or Missing Warning -->
          <div class="mt-2 flex items-center justify-between px-2.5 py-1.5 rounded-xl border text-[11px]"
            :class="drug.barcode 
              ? 'bg-slate-50 dark:bg-slate-800/40 border-slate-100 dark:border-slate-800' 
              : 'bg-amber-50/60 dark:bg-amber-950/30 border-amber-200/60 dark:border-amber-800/40 text-amber-800 dark:text-amber-300'"
          >
            <div class="flex items-center gap-1.5 font-mono text-[10px]">
              <Barcode class="w-3.5 h-3.5" :class="drug.barcode ? 'text-slate-500' : 'text-amber-600 dark:text-amber-400'" />
              <span v-if="drug.barcode">{{ drug.barcode }}</span>
              <span v-else class="font-sans font-bold text-amber-700 dark:text-amber-300">لا يوجد باركود دولي</span>
            </div>
            <button
              v-if="drug.barcode"
              @click="copyToClipboard(drug.barcode)"
              class="text-slate-400 hover:text-emerald-600 text-[10px] flex items-center gap-0.5 cursor-pointer"
              title="نسخ الباركود"
            >
              <Copy class="w-3 h-3" />
            </button>
          </div>

          <!-- Popularity & Sold Count -->
          <div v-if="drug.sold_times > 0" class="mt-2 flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400">
            <Flame class="w-3 h-3 text-orange-500" />
            <span>صُرف <b>{{ drug.sold_times }}</b> مرة في قاعدة البيانات</span>
          </div>

          <!-- Medical Safety Warnings Badges -->
          <div v-if="hasWarnings(drug)" class="mt-2 flex flex-wrap gap-1">
            <span v-if="drug.warning_pregnancy === 1" class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300 border border-rose-200 dark:border-rose-900" title="تحذير موانع الاستعمال أثناء الحمل">🤰 حمل</span>
            <span v-if="drug.warning_high_blood_pressure === 1" class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-900" title="تحذير لمرضى ارتفاع ضغط الدم">🩸 ضغط</span>
            <span v-if="drug.warning_diabetes === 1" class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-900" title="تحذير لمرضى السكري">🍬 سكر</span>
            <span v-if="drug.warning_heart === 1" class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-700 dark:bg-red-950/60 dark:text-red-300 border border-red-200 dark:border-red-900" title="تحذير لأمراض القلب">❤️ قلب</span>
            <span v-if="drug.warning_kidney === 1" class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300 border border-purple-200 dark:border-purple-900" title="تحذير للقصور الكلوي">🫘 كلى</span>
            <span v-if="drug.warning_liver === 1" class="px-1.5 py-0.5 rounded text-[10px] font-bold bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300 border border-orange-200 dark:border-orange-900" title="تحذير لأمراض الكبد">🧪 كبد</span>
          </div>

          <!-- Indication Preview -->
          <div v-if="drug.uses_summary" class="mt-2 text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 bg-slate-50 dark:bg-slate-800/40 p-2 rounded-xl border border-slate-100 dark:border-slate-800/60">
            <span class="font-bold text-teal-600 dark:text-teal-400">الاستعمال: </span>{{ drug.uses_summary }}
          </div>
        </div>

        <!-- Card Bottom: Pricing & Action Buttons -->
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

          <!-- Action Buttons Grid -->
          <div class="grid grid-cols-2 gap-2">
            <button
              @click="openClinicalModal(drug)"
              class="py-2 px-2.5 rounded-xl text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Info class="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
              <span>تفاصيل سريرية</span>
            </button>
            <button
              @click="openImportModal(drug)"
              class="py-2 px-2.5 rounded-xl text-xs font-bold transition-all duration-200 flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              :class="drug.isImportedToInventory 
                ? 'bg-teal-50 hover:bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:hover:bg-teal-900/80 dark:text-teal-300 border border-teal-200 dark:border-teal-800' 
                : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20 active:scale-[0.98]'"
            >
              <Plus class="w-3.5 h-3.5" />
              <span>{{ drug.isImportedToInventory ? 'تحديث المخزن' : 'إضافة للمخزن' }}</span>
            </button>
          </div>
        </div>
      </div>
    </div>

    <!-- ── TABLE VIEW ── -->
    <div v-else class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm overflow-hidden">
      <div class="overflow-x-auto w-full max-w-full touch-pan-x">
        <table class="w-full min-w-[720px] text-right text-xs">
          <thead class="bg-slate-50 dark:bg-slate-800/60 text-slate-500 font-bold border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th class="p-3.5 w-10">
                <input
                  type="checkbox"
                  :checked="isAllSelected"
                  @change="toggleSelectAll"
                  class="rounded text-emerald-600 cursor-pointer"
                />
              </th>
              <th class="p-3.5">اسم الدواء</th>
              <th class="p-3.5">الرقابة والتصنيف</th>
              <th class="p-3.5">المادة الفعالة</th>
              <th class="p-3.5">الشكل والوحدات</th>
              <th class="p-3.5">الباركود</th>
              <th class="p-3.5">الموانع السريرية</th>
              <th class="p-3.5">الشركة</th>
              <th class="p-3.5 text-left">السعر الرسمي</th>
              <th class="p-3.5 text-center">حالة المخزن</th>
              <th class="p-3.5 text-center">إجراءات</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 dark:divide-slate-800/60">
            <tr
              v-for="drug in drugsList"
              :key="drug.id"
              class="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
            >
              <td class="p-3.5">
                <input
                  type="checkbox"
                  :checked="selectedDrugIds.includes(drug.id)"
                  @change="toggleSelectDrug(drug.id)"
                  class="rounded text-emerald-600 cursor-pointer"
                />
              </td>
              <td class="p-3.5">
                <div class="font-bold text-slate-800 dark:text-slate-100">{{ drug.arabic || drug.name }}</div>
                <div class="text-[11px] text-slate-400 font-mono">{{ drug.name }}</div>
              </td>
              <td class="p-3.5">
                <span
                  class="text-[10px] font-bold px-2 py-0.5 rounded-lg border inline-flex items-center gap-1"
                  :class="getRegulatoryTag(drug).classes"
                >
                  <component :is="getRegulatoryTag(drug).icon" class="w-3 h-3" />
                  <span>{{ getRegulatoryTag(drug).label }}</span>
                </span>
              </td>
              <td class="p-3.5 text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                <span v-if="drug.active">{{ drug.active }}</span>
                <span v-else class="text-orange-500 font-sans text-[10px]">⚠️ غير مسجلة</span>
              </td>
              <td class="p-3.5">
                <span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium">
                  {{ drug.dosage_form || 'قرص' }} ({{ drug.units }} شريط)
                </span>
              </td>
              <td class="p-3.5 font-mono text-[11px]">
                <span v-if="drug.barcode" class="text-slate-600 dark:text-slate-300">{{ drug.barcode }}</span>
                <span v-else class="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">⚠️ بدون باركود</span>
              </td>
              <td class="p-3.5">
                <div class="flex flex-wrap gap-1 max-w-[150px]">
                  <span v-if="drug.warning_pregnancy === 1" class="px-1 rounded text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300" title="تحذير الحمل">🤰 حمل</span>
                  <span v-if="drug.warning_high_blood_pressure === 1" class="px-1 rounded text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300" title="تحذير ضغط الدم">🩸 ضغط</span>
                  <span v-if="drug.warning_diabetes === 1" class="px-1 rounded text-[10px] font-bold bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300" title="تحذير السكر">🍬 سكر</span>
                  <span v-if="!hasWarnings(drug)" class="text-slate-400 text-[10px]">لا توجد موانع</span>
                </div>
              </td>
              <td class="p-3.5 text-slate-500 dark:text-slate-400">
                {{ drug.company }}
              </td>
              <td class="p-3.5 text-left">
                <div class="flex items-center gap-1.5 justify-end">
                  <span class="font-bold font-mono text-emerald-600 dark:text-emerald-400 text-sm">
                    {{ drug.price }} ج.م
                  </span>
                  <span
                    v-if="getPriceDiff(drug)"
                    class="text-[9px] font-bold px-1 rounded"
                    :class="getPriceDiff(drug).isIncrease ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'"
                  >
                    {{ getPriceDiff(drug).percent }}
                  </span>
                </div>
                <span v-if="drug.oldprice && drug.oldprice !== drug.price" class="block text-[10px] text-slate-400 line-through font-mono">
                  {{ drug.oldprice }} ج.م
                </span>
              </td>
              <td class="p-3.5 text-center">
                <span
                  v-if="drug.isImportedToInventory"
                  class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                >
                  بالمخزن ({{ drug.currentStock || 0 }})
                </span>
                <span v-else class="text-slate-400 text-[11px]">
                  غير مستورد
                </span>
              </td>
              <td class="p-3.5 text-center">
                <div class="flex items-center justify-center gap-1.5">
                  <button
                    @click="openClinicalModal(drug)"
                    class="p-1.5 text-slate-500 hover:text-teal-600 dark:hover:text-teal-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                    title="تفاصيل الدواء السريرية"
                  >
                    <Info class="w-4 h-4" />
                  </button>
                  <button
                    @click="openImportModal(drug)"
                    class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold text-xs shadow-sm transition-all cursor-pointer"
                  >
                    استيراد
                  </button>
                </div>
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
          class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1 cursor-pointer"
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
          class="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-1 cursor-pointer"
        >
          <span>التالي</span>
          <ChevronLeft class="w-4 h-4" />
        </button>
      </div>
    </div>

    <!-- ═══════════════════════════════════════════
         5. ONE-CLICK IMPORT MODAL WITH HARD GATE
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
          <button @click="closeImportModal" class="p-2 rounded-xl text-emerald-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer">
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
              <span>المادة: <b>{{ selectedDrug.active || 'غير محددة' }}</b></span>
              <span>• الشركة: <b>{{ selectedDrug.company || 'غير محددة' }}</b></span>
              <span>• الباركود: <b>{{ selectedDrug.barcode || 'بدون باركود' }}</b></span>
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

          <!-- Hard Gate & ControlLevel Selection -->
          <div class="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-3">
            <div class="flex items-center justify-between">
              <span class="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <ShieldAlert class="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                مستوى الرقابة والضوابط الصيدلانية (Control Level - Hard Gate):
              </span>
              <span v-if="isNarcoticDrug" class="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300 border border-red-200 dark:border-red-800 flex items-center gap-1">
                <Lock class="w-3 h-3" />
                جدول رقابة إجباري
              </span>
            </div>

            <!-- Controlled / Narcotic Warning Banner -->
            <div v-if="isNarcoticDrug" class="p-3 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 text-[11px] text-red-700 dark:text-red-300 flex items-start gap-2 leading-relaxed">
              <AlertTriangle class="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>
                <b>تنبيه رقابي مشدد:</b> تم تصنيف هذا الصنف كمادة مخدرة أو خاضعة للرقابة الصارمة (Controlled Substance / Narcotic). تم قفل مستوى الرقابة إجبارياً على <b>PrescriptionBound</b> امتثالاً لضوابط وزارة الصحة وهيئة الدواء، ولا يمكن صرفه في نقطة البيع إلا بروشتة معتمدة.
              </span>
            </div>

            <!-- Three Tiers Selector -->
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <!-- PrescriptionBound -->
              <button
                type="button"
                @click="importForm.controlLevel = 'PrescriptionBound'"
                :class="[
                  'p-3 rounded-xl border text-right transition-all flex flex-col justify-between cursor-pointer',
                  importForm.controlLevel === 'PrescriptionBound'
                    ? 'border-red-500 bg-red-50/80 dark:bg-red-950/30 text-red-900 dark:text-red-200 shadow-sm ring-1 ring-red-500'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-300'
                ]"
              >
                <div class="flex items-center justify-between mb-1">
                  <span class="text-xs font-bold">🔒 روشتة إجبارية</span>
                  <div :class="['w-3.5 h-3.5 rounded-full border flex items-center justify-center', importForm.controlLevel === 'PrescriptionBound' ? 'border-red-600 bg-red-600' : 'border-slate-300']">
                    <div v-if="importForm.controlLevel === 'PrescriptionBound'" class="w-1.5 h-1.5 rounded-full bg-white"></div>
                  </div>
                </div>
                <span class="text-[10px] text-slate-500 dark:text-slate-400">يلزم روشتة مسجلة أو موافقة صيدلي مسؤول</span>
              </button>

              <!-- GeneralCeiling -->
              <button
                type="button"
                :disabled="isNarcoticDrug"
                @click="!isNarcoticDrug && (importForm.controlLevel = 'GeneralCeiling')"
                :class="[
                  'p-3 rounded-xl border text-right transition-all flex flex-col justify-between',
                  isNarcoticDrug ? 'cursor-not-allowed opacity-40' : 'cursor-pointer',
                  importForm.controlLevel === 'GeneralCeiling'
                    ? 'border-amber-500 bg-amber-50/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 shadow-sm ring-1 ring-amber-500'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-300'
                ]"
              >
                <div class="flex items-center justify-between mb-1">
                  <span class="text-xs font-bold">⏱️ سقف أمان عام</span>
                  <div :class="['w-3.5 h-3.5 rounded-full border flex items-center justify-center', importForm.controlLevel === 'GeneralCeiling' ? 'border-amber-600 bg-amber-600' : 'border-slate-300']">
                    <div v-if="importForm.controlLevel === 'GeneralCeiling'" class="w-1.5 h-1.5 rounded-full bg-white"></div>
                  </div>
                </div>
                <span class="text-[10px] text-slate-500 dark:text-slate-400">صرف محدود بسقف أقصى للعملية الواحدة</span>
              </button>

              <!-- None / OTC -->
              <button
                type="button"
                :disabled="isNarcoticDrug"
                @click="!isNarcoticDrug && (importForm.controlLevel = 'None')"
                :class="[
                  'p-3 rounded-xl border text-right transition-all flex flex-col justify-between',
                  isNarcoticDrug ? 'cursor-not-allowed opacity-40' : 'cursor-pointer',
                  importForm.controlLevel === 'None'
                    ? 'border-emerald-500 bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200 shadow-sm ring-1 ring-emerald-500'
                    : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 text-slate-700 dark:text-slate-300'
                ]"
              >
                <div class="flex items-center justify-between mb-1">
                  <span class="text-xs font-bold">🟢 أدوية عامة (OTC)</span>
                  <div :class="['w-3.5 h-3.5 rounded-full border flex items-center justify-center', importForm.controlLevel === 'None' ? 'border-emerald-600 bg-emerald-600' : 'border-slate-300']">
                    <div v-if="importForm.controlLevel === 'None'" class="w-1.5 h-1.5 rounded-full bg-white"></div>
                  </div>
                </div>
                <span class="text-[10px] text-slate-500 dark:text-slate-400">صرف مباشر دون روشتة أو قيود</span>
              </button>
            </div>

            <!-- GeneralCeiling Input if selected -->
            <div v-if="importForm.controlLevel === 'GeneralCeiling'" class="pt-2 border-t border-slate-200 dark:border-slate-700 flex items-center gap-3">
              <label class="text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">الحد الأقصى المسموح بصرفه في الفاتورة:</label>
              <input
                v-model.number="importForm.maxDispenseQuantity"
                type="number"
                min="1"
                class="w-24 p-2 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-lg text-xs font-bold font-mono focus:ring-2 focus:ring-amber-500"
              />
              <span class="text-[11px] text-slate-400">علب / عبوات</span>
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
            class="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl hover:bg-slate-300 transition-all cursor-pointer"
          >
            إلغاء
          </button>
          <button
            @click="executeImport"
            :disabled="importing"
            class="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            <Plus class="w-4 h-4" />
            <span>{{ importing ? 'جاري الاستيراد...' : 'تأكيد وحفظ بالمخزن' }}</span>
          </button>
        </div>
      </div>
    </div>

    <!-- ═══════════════════════════════════════════
         6. CLINICAL DETAILS MODAL
    ═══════════════════════════════════════════ -->
    <div
      v-if="isClinicalModalOpen && clinicalDrug"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
    >
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        
        <!-- Header -->
        <div class="px-6 py-4 bg-gradient-to-r from-teal-700 to-cyan-800 text-white flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center backdrop-blur-md">
              <FlaskConical class="w-5 h-5 text-teal-200" />
            </div>
            <div>
              <h3 class="text-base font-bold text-white">{{ clinicalDrug.arabic || clinicalDrug.name }}</h3>
              <p class="text-xs text-teal-100/80 font-mono">{{ clinicalDrug.name }}</p>
            </div>
          </div>
          <button @click="closeClinicalModal" class="p-2 rounded-xl text-teal-100 hover:text-white hover:bg-white/10 transition-colors cursor-pointer">
            <X class="w-5 h-5" />
          </button>
        </div>

        <!-- Body -->
        <div class="p-6 space-y-4 overflow-y-auto text-xs">
          <!-- Main Chemical Specs Grid -->
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700">
            <div>
              <span class="text-slate-400 block text-[10px]">المادة الفعالة:</span>
              <b class="text-slate-800 dark:text-slate-100">{{ clinicalDrug.active || 'غير محددة' }}</b>
            </div>
            <div>
              <span class="text-slate-400 block text-[10px]">الشكل والوحدات:</span>
              <b class="text-slate-800 dark:text-slate-100">{{ clinicalDrug.dosage_form || 'قرص' }} ({{ clinicalDrug.units }} شريط)</b>
            </div>
            <div>
              <span class="text-slate-400 block text-[10px]">السعر الرسمي:</span>
              <b class="text-emerald-600 dark:text-emerald-400 font-mono text-sm">{{ clinicalDrug.price }} ج.م</b>
            </div>
            <div>
              <span class="text-slate-400 block text-[10px]">الباركود الدولي:</span>
              <b class="text-slate-800 dark:text-slate-100 font-mono">{{ clinicalDrug.barcode || 'بدون باركود مسجل' }}</b>
            </div>
            <div>
              <span class="text-slate-400 block text-[10px]">التصنيف الدوائي:</span>
              <b class="text-slate-800 dark:text-slate-100">{{ clinicalDrug.description || 'أدوية وعلاجات' }}</b>
            </div>
            <div>
              <span class="text-slate-400 block text-[10px]">المواد المطابقة لـ FDA:</span>
              <b class="text-slate-800 dark:text-slate-100 font-mono">{{ clinicalDrug.matched_fda_ingredients || clinicalDrug.active || '-' }}</b>
            </div>
          </div>

          <!-- Clinical Warnings Detail -->
          <div class="p-4 bg-rose-50/50 dark:bg-rose-950/30 rounded-2xl border border-rose-200 dark:border-rose-900/60 space-y-2">
            <span class="font-bold text-rose-800 dark:text-rose-200 flex items-center gap-1.5 text-xs">
              <ShieldAlert class="w-4 h-4 text-rose-600" />
              موانع الاستعمال ومحاذير السلامة الطبية:
            </span>
            <div class="flex flex-wrap gap-1.5">
              <span v-if="clinicalDrug.warning_pregnancy === 1" class="px-2 py-0.5 rounded-lg text-xs font-bold bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300">🤰 يحذر استخدامه أثناء الحمل</span>
              <span v-if="clinicalDrug.warning_lactation === 1" class="px-2 py-0.5 rounded-lg text-xs font-bold bg-rose-100 text-rose-700 dark:bg-rose-900/60 dark:text-rose-300">🤱 يحذر أثناء الرضاعة الطبيعية</span>
              <span v-if="clinicalDrug.warning_high_blood_pressure === 1" class="px-2 py-0.5 rounded-lg text-xs font-bold bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300">🩸 تحذير لمرضى ارتفاع ضغط الدم</span>
              <span v-if="clinicalDrug.warning_diabetes === 1" class="px-2 py-0.5 rounded-lg text-xs font-bold bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300">🍬 تحذير لمرضى السكري</span>
              <span v-if="clinicalDrug.warning_heart === 1" class="px-2 py-0.5 rounded-lg text-xs font-bold bg-red-100 text-red-700 dark:bg-red-900/60 dark:text-red-300">❤️ تحذير لأمراض القلب والأوعية</span>
              <span v-if="clinicalDrug.warning_kidney === 1" class="px-2 py-0.5 rounded-lg text-xs font-bold bg-purple-100 text-purple-700 dark:bg-purple-900/60 dark:text-purple-300">🫘 تحذير لمرضى القصور الكلوي</span>
              <span v-if="clinicalDrug.warning_liver === 1" class="px-2 py-0.5 rounded-lg text-xs font-bold bg-orange-100 text-orange-700 dark:bg-orange-900/60 dark:text-orange-300">🧪 تحذير لمرضى الكبد</span>
              <span v-if="!hasWarnings(clinicalDrug)" class="px-2 py-0.5 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300">✅ لا توجد موانع استخدام شائعة مسجلة</span>
            </div>
            <p v-if="clinicalDrug.warnings_summary" class="text-slate-700 dark:text-slate-300 text-xs leading-relaxed pt-1 border-t border-rose-200/40 dark:border-rose-800/40">
              {{ clinicalDrug.warnings_summary }}
            </p>
          </div>

          <!-- Indications / Uses -->
          <div v-if="clinicalDrug.uses || clinicalDrug.uses_summary" class="p-3.5 bg-slate-50 dark:bg-slate-800/60 rounded-2xl border border-slate-200 dark:border-slate-700 space-y-1.5">
            <span class="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Info class="w-4 h-4 text-teal-600" />
              دواعي الاستعمال المعتمدة:
            </span>
            <p class="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line text-[11px]">
              {{ clinicalDrug.uses || clinicalDrug.uses_summary }}
            </p>
          </div>
        </div>

        <!-- Footer -->
        <div class="px-6 py-4 bg-slate-50 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
          <span class="text-slate-400 text-xs truncate max-w-[250px]">الشركة: <b>{{ clinicalDrug.company || 'غير محددة' }}</b></span>
          <button
            @click="openImportModal(clinicalDrug); closeClinicalModal();"
            class="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
          >
            <Plus class="w-4 h-4" />
            <span>إضافة هذا الدواء للمخزن</span>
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
  FlaskConical, ChevronRight, ChevronLeft, HelpCircle,
  Database, AlertTriangle, Info, ShieldAlert, Lock,
  TrendingUp, TrendingDown, Filter, Syringe, Stethoscope, CheckCheck,
  FileQuestion, Flame, AlertCircle, SlidersHorizontal, ChevronDown, RotateCcw
} from "lucide-vue-next";
import HelpDrawer from "@/components/HelpDrawer.vue";
import { usePharmacyStore } from "@/modules/pharmacy/stores/pharmacyStore";
import { useToastStore } from "@/stores/base/toastStore";

const { locale } = useI18n();
const pharmacyStore = usePharmacyStore();
const toastStore = useToastStore();

const showHelp = ref(false);
const showAdvancedFilters = ref(false);

const helpSections = computed(() => {
  const isAr = locale.value !== 'en';
  return [
    {
      title: isAr ? 'البحث الذكي وفلاتر النواقص' : 'Smart Drug Search & Filters',
      icon: Search,
      color: 'rgba(13, 148, 136, 0.12)',
      iconColor: '#0d9488',
      steps: [
        {
          title: isAr ? 'تصفية الأصناف بدون باركود' : 'Filter Missing Barcodes',
          desc: isAr ? 'يمكنك بضغطة واحدة استعراض وتحديث كافة الأصناف التي ليس لها باركود دولي مسجل.' : 'Filter and update items missing standard international barcodes with a single click.'
        },
        {
          title: isAr ? 'تتبع تغيرات الأسعار الرسمية' : 'Price Change Tracking',
          desc: isAr ? 'اكتشف الأصناف التي تغير سعرها في السوق المصري لمطابقة تسعيرة الصيدلية.' : 'View items with official price adjustments to keep your store pricing synchronized.'
        },
        {
          title: isAr ? 'فلاتر السلامة والرقابة' : 'Safety & Control Filters',
          desc: isAr ? 'فلاتر مخصصة لأدوية الجدول والمخدرات، الحقن، ومحاذير الحمل والضغط والسكري.' : 'Filter schedule narcotics, parenteral injections, and clinical chronic disease contraindications.'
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
          desc: isAr ? 'عند استيراد أي دواء، يقوم النظام بإنشاء وحدة العلبة الأساسية ووحدات الأشرطة الفرعية واحتساب أسعارها ونقل التحذيرات الطبية تلقائياً.' : 'Imports seamlessly create parent box and child strip units with automatic price fractioning and clinical warning storage.'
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
    'اضغط على كروت الإحصائيات العلوية لتطبيق الفلاتر السريعة (بدون باركود، تغير السعر، جدول مخدرات).',
    'شارات التحذيرات الطبية (حمل، ضغط، سكر، قلب، كلى) تظهر لحماية المرضى ودعم قرارات الصرف الآمن.'
  ] : [
    'Drugs already in your local inventory display a distinctive green "In Stock" badge.',
    'Click top metric cards to instantly filter missing barcodes, price changes, or narcotics.',
    'Clinical warning badges (pregnancy, hypertension, diabetes, heart, kidney) ensure safe patient dispensing.'
  ];
});

const loading = ref(false);
const seeding = ref(false);
const viewMode = ref("grid"); // 'grid' | 'table'
const selectedDrugIds = ref([]);
const catalogStats = ref(null);

const filters = reactive({
  search: "",
  sortBy: "sold_times",
  dosageForm: "",
  imported: "",
  company: "",
  warningFilter: "",
  dataQualityFilter: "",
  regulatoryFilter: "",
  inventoryFilter: ""
});

const activeFiltersCount = computed(() => {
  let count = 0;
  if (filters.company) count++;
  if (filters.dosageForm) count++;
  if (filters.regulatoryFilter) count++;
  if (filters.dataQualityFilter) count++;
  if (filters.warningFilter) count++;
  if (filters.inventoryFilter) count++;
  if (filters.imported) count++;
  return count;
});

const currentQuickTab = computed(() => {
  if (filters.dataQualityFilter === 'missing_barcode') return 'missing_barcode';
  if (filters.dataQualityFilter === 'price_changed') return 'price_changed';
  if (filters.dataQualityFilter === 'complete') return 'complete';
  if (filters.regulatoryFilter === 'narcotic') return 'narcotic';
  if (filters.inventoryFilter === 'imported_to_inventory') return 'in_store';
  if (isNoFilterActive.value) return 'all';
  return '';
});

function selectQuickTab(tab) {
  if (tab === 'all') {
    resetAllFilters();
    return;
  }
  
  if (tab === 'missing_barcode') {
    filters.dataQualityFilter = filters.dataQualityFilter === 'missing_barcode' ? '' : 'missing_barcode';
    filters.regulatoryFilter = '';
    filters.inventoryFilter = '';
  } else if (tab === 'price_changed') {
    filters.dataQualityFilter = filters.dataQualityFilter === 'price_changed' ? '' : 'price_changed';
    filters.regulatoryFilter = '';
    filters.inventoryFilter = '';
  } else if (tab === 'complete') {
    filters.dataQualityFilter = filters.dataQualityFilter === 'complete' ? '' : 'complete';
    filters.regulatoryFilter = '';
    filters.inventoryFilter = '';
  } else if (tab === 'narcotic') {
    filters.regulatoryFilter = filters.regulatoryFilter === 'narcotic' ? '' : 'narcotic';
    filters.dataQualityFilter = '';
    filters.inventoryFilter = '';
  } else if (tab === 'in_store') {
    filters.inventoryFilter = filters.inventoryFilter === 'imported_to_inventory' ? '' : 'imported_to_inventory';
    filters.dataQualityFilter = '';
    filters.regulatoryFilter = '';
  }
  
  loadDrugs(1);
}

function getDosageLabel(form) {
  const map = {
    tablet: 'أقراص',
    capsule: 'كبسولات',
    syrup: 'شراب',
    ampoule: 'حقن وأمبولات',
    cream: 'مراهم وكريمات',
    drops: 'نقط'
  };
  return map[form] || form;
}

function getRegulatoryFilterLabel(reg) {
  const map = {
    narcotic: 'جدول ومخدرات',
    injection: 'حقن ومحاليل',
    prescription: 'روشتة تخصصية',
    otc: 'أدوية حرة (OTC)'
  };
  return map[reg] || reg;
}

function getDataQualityFilterLabel(dq) {
  const map = {
    missing_barcode: 'بدون باركود',
    has_barcode: 'بباركود معتمد',
    price_changed: 'تغير السعر',
    missing_active: 'بدون مادة فعالة',
    incomplete: 'بيانات ناقصة',
    complete: 'مكتمل 100%'
  };
  return map[dq] || dq;
}

function getSafetyFilterLabel(warn) {
  const map = {
    pregnancy_safe: 'آمن للحمل',
    hypertension_safe: 'آمن للضغط',
    diabetes_safe: 'آمن للسكر',
    kidney_safe: 'آمن للكلى',
    pregnancy: 'محاذير الحمل',
    hypertension: 'محاذير الضغط',
    diabetes: 'محاذير السكر'
  };
  return map[warn] || warn;
}

const isNoFilterActive = computed(() => {
  return !filters.dataQualityFilter && !filters.regulatoryFilter && !filters.inventoryFilter && !filters.warningFilter && !filters.dosageForm && !filters.imported && !filters.company && !filters.search;
});

const drugsList = computed(() => pharmacyStore.drugDirectory || []);
const directoryPagination = computed(() => pharmacyStore.directoryPagination || { total: 0, per_page: 12, current_page: 1, last_page: 1, from: 0, to: 0 });

const inStoreCount = computed(() => drugsList.value.filter(d => d.isImportedToInventory).length);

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

function setDataQualityFilter(val) {
  filters.dataQualityFilter = filters.dataQualityFilter === val ? "" : val;
  loadDrugs(1);
}

function setRegulatoryFilter(val) {
  filters.regulatoryFilter = filters.regulatoryFilter === val ? "" : val;
  loadDrugs(1);
}

function setInventoryFilter(val) {
  filters.inventoryFilter = filters.inventoryFilter === val ? "" : val;
  loadDrugs(1);
}

function setDosageFilter(form) {
  filters.dosageForm = filters.dosageForm === form ? "" : form;
  loadDrugs(1);
}

function setImportedFilter(type) {
  filters.imported = filters.imported === type ? "" : type;
  loadDrugs(1);
}

function setSafetyFilter(val) {
  filters.warningFilter = filters.warningFilter === val ? "" : val;
  loadDrugs(1);
}

function resetAllFilters() {
  filters.search = "";
  filters.sortBy = "sold_times";
  filters.dosageForm = "";
  filters.imported = "";
  filters.company = "";
  filters.warningFilter = "";
  filters.dataQualityFilter = "";
  filters.regulatoryFilter = "";
  filters.inventoryFilter = "";
  loadDrugs(1);
}

// ── Card Calculation Helpers ──
function getPriceDiff(drug) {
  if (!drug || !drug.oldprice) return null;
  const oldP = parseFloat(drug.oldprice);
  const newP = parseFloat(drug.price);
  if (isNaN(oldP) || isNaN(newP) || oldP <= 0 || oldP === newP) return null;
  
  const diff = newP - oldP;
  const percent = Math.round((diff / oldP) * 100);
  return {
    isIncrease: diff > 0,
    percent: (diff > 0 ? '+' : '') + percent + '%',
    oldPrice: oldP.toFixed(2),
    newPrice: newP.toFixed(2),
    diff: Math.abs(diff).toFixed(2)
  };
}

function getRegulatoryTag(drug) {
  if (!drug) return { label: 'أدوية عامة', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800', icon: CheckCircle };
  
  const desc = (drug.description || "").toLowerCase();
  const active = (drug.active || "").toLowerCase();
  const name = (drug.name || "").toLowerCase();
  const arabic = (drug.arabic || "").toLowerCase();
  const form = (drug.dosage_form || "").toLowerCase();

  const isNarcotic = desc.includes("narcotic") || desc.includes("opioid") || desc.includes("مخدر") || desc.includes("جدول") || desc.includes("psychotropic") ||
                     active.includes("tramadol") || active.includes("morphine") || active.includes("fentanyl") || active.includes("pregabalin") || active.includes("gabapentin") || active.includes("clonazepam") || active.includes("alprazolam") || active.includes("diazepam") || active.includes("codeine") ||
                     name.includes("tramadol") || name.includes("contramal") || name.includes("lyrica") || name.includes("xanax") || arabic.includes("ترامادول") || arabic.includes("ليريكا") || arabic.includes("زاناكس");

  if (isNarcotic) {
    return {
      label: '🔒 جدول مخدرات (روشتة حتمية)',
      classes: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800 font-bold',
      icon: Lock
    };
  }

  const isInjection = form.includes("amp") || form.includes("vial") || form.includes("inj") || form.includes("infusion") || desc.includes("injection") || desc.includes("infusion");
  if (isInjection) {
    return {
      label: '💉 حقن ومحاليل (Rx)',
      classes: 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800',
      icon: Syringe
    };
  }

  const isPrescription = desc.includes("antibiotic") || desc.includes("corticosteroid") || desc.includes("hypertension") || desc.includes("diabetes") || desc.includes("cardiac") || desc.includes("chemotherapy") || desc.includes("anti-bacterial");
  if (isPrescription) {
    return {
      label: '🩺 روشتة طبية تخصصية (Rx)',
      classes: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
      icon: Stethoscope
    };
  }

  return {
    label: '🟢 أدوية عامة (OTC)',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    icon: CheckCircle
  };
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
      warningFilter: filters.warningFilter,
      dataQualityFilter: filters.dataQualityFilter,
      regulatoryFilter: filters.regulatoryFilter,
      inventoryFilter: filters.inventoryFilter,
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

async function loadCatalogStats() {
  try {
    const res = await pharmacyStore.fetchDirectoryStats();
    if (res) catalogStats.value = res;
  } catch (e) {
    console.error("Failed to load catalog stats", e);
  }
}

async function triggerFeedCatalog() {
  if (!confirm("هل تريد تغذية وتحديث قاعدة بيانات الأدوية بكامل أصناف السوق المصري (26,563 صنف دوائي مع التحذيرات السريرية ودواعي الاستعمال FDA)؟")) return;
  
  seeding.value = true;
  toastStore.addInfoToast("بدأت عملية تغذية الأدوية في الخلفية، يرجى الانتظار...");
  try {
    const res = await pharmacyStore.triggerSeedFromFile();
    toastStore.addSuccessToast(res?.message || "تمت تغذية قاعدة البيانات بنجاح!");
    await loadDrugs(1);
    await loadCatalogStats();
  } catch (err) {
    console.error("Seeding failed", err);
    toastStore.addErrorToast("فشلت عملية تغذية البيانات: " + (err.response?.data?.message || err.message));
  } finally {
    seeding.value = false;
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

// ── Clinical Details Modal ──
const isClinicalModalOpen = ref(false);
const clinicalDrug = ref(null);

function openClinicalModal(drug) {
  clinicalDrug.value = drug;
  isClinicalModalOpen.value = true;
}

function closeClinicalModal() {
  isClinicalModalOpen.value = false;
  clinicalDrug.value = null;
}

function hasWarnings(drug) {
  if (!drug) return false;
  return drug.warning_pregnancy === 1 ||
         drug.warning_lactation === 1 ||
         drug.warning_high_blood_pressure === 1 ||
         drug.warning_diabetes === 1 ||
         drug.warning_heart === 1 ||
         drug.warning_kidney === 1 ||
         drug.warning_liver === 1;
}

// ── Single Import Modal ──
const isImportModalOpen = ref(false);
const selectedDrug = ref(null);
const importing = ref(false);
const isNarcoticDrug = ref(false);

const importForm = reactive({
  customNameAr: "",
  customSellingPrice: null,
  customStripPrice: null,
  openingStock: 0,
  expiryDate: "",
  controlLevel: "PrescriptionBound",
  maxDispenseQuantity: 5,
  isControlledSubstance: false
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

  // Regulatory Hard Gate auto-detection
  const desc = (drug.description || "").toLowerCase();
  const active = (drug.active || "").toLowerCase();
  const name = (drug.name || "").toLowerCase();
  const arabic = (drug.arabic || "").toLowerCase();

  const narcoticKeywords = [
    "tramadol", "ترامادول", "tramal", "amadol", "contramal",
    "morphine", "مورفين", "fentanyl", "فنتانيل", "codeine", "كودايين",
    "oxycodone", "hydrocodone", "methadone", "buprenorphine", "pethidine", "nalbuphine",
    "pregabalin", "بريغابالين", "lyrica", "ليريكا", "gabapentin", "جابابنتين",
    "clonazepam", "alprazolam", "xanax", "diazepam", "valium", "lorazepam",
    "bromazepam", "lexotanil", "zolpidem", "midazolam", "ketamine", "methylphenidate",
    "modafinil", "ephedrine"
  ];

  const isNarcotic = narcoticKeywords.some(k => active.includes(k) || name.includes(k) || arabic.includes(k)) ||
                     desc.includes("narcotic") || desc.includes("opioid") || desc.includes("مخدر") || desc.includes("جدول") || desc.includes("psychotropic");

  const isPrescriptionDesc = desc.includes("antibiotic") || desc.includes("anti-bacterial") || desc.includes("antifungal") ||
                             desc.includes("corticosteroid") || desc.includes("hormon") || desc.includes("antihypertensive") ||
                             desc.includes("antidiabetic") || desc.includes("cardiac") || desc.includes("injection") || desc.includes("infusion");

  isNarcoticDrug.value = isNarcotic;
  if (isNarcotic) {
    importForm.controlLevel = "PrescriptionBound";
    importForm.isControlledSubstance = true;
    importForm.maxDispenseQuantity = 1;
  } else if (isPrescriptionDesc) {
    importForm.controlLevel = "PrescriptionBound";
    importForm.isControlledSubstance = false;
    importForm.maxDispenseQuantity = null;
  } else {
    importForm.controlLevel = "PrescriptionBound"; // Safe Hard Gate fallback!
    importForm.isControlledSubstance = false;
    importForm.maxDispenseQuantity = 5;
  }
  
  isImportModalOpen.value = true;
}

function closeImportModal() {
  isImportModalOpen.value = false;
  selectedDrug.value = null;
  isNarcoticDrug.value = false;
}

async function executeImport() {
  if (!selectedDrug.value) return;

  if (importForm.controlLevel === 'GeneralCeiling' && (!importForm.maxDispenseQuantity || importForm.maxDispenseQuantity <= 0)) {
    toastStore.addErrorToast("يرجى تحديد سقف الأمان (الحد الأقصى للصرف) برقم أكبر من الصفر");
    return;
  }

  importing.value = true;
  try {
    const res = await pharmacyStore.importDrugToInventory({
      drugId: selectedDrug.value.id,
      customNameAr: importForm.customNameAr,
      customSellingPrice: importForm.customSellingPrice,
      customStripPrice: importForm.customStripPrice,
      openingStock: importForm.openingStock > 0 ? importForm.openingStock : null,
      expiryDate: importForm.expiryDate ? new Date(importForm.expiryDate) : null,
      controlLevel: importForm.controlLevel,
      maxDispenseQuantity: importForm.controlLevel === 'GeneralCeiling' ? Number(importForm.maxDispenseQuantity) : null,
      isControlledSubstance: importForm.isControlledSubstance,
      drugClassification: importForm.isControlledSubstance ? 'ControlledSubstance' : (importForm.controlLevel === 'PrescriptionBound' ? 'PrescriptionOnly' : 'OTC')
    });
    
    toastStore.addSuccessToast(res?.message || "تم استيراد الدواء بنجاح!");
    closeImportModal();
    await loadDrugs(directoryPagination.value.current_page);
    await loadCatalogStats();
  } catch (err) {
    console.error("Import failed", err);
    toastStore.addErrorToast(err?.response?.data?.message || err?.message || "فشل استيراد الصنف إلى المخزون");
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
    await loadCatalogStats();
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
    await loadCatalogStats();
  } catch (err) {
    console.error("Sync API failed", err);
    toastStore.addErrorToast("فشل مزامنة بيانات الـ API");
  } finally {
    syncing.value = false;
  }
}

onMounted(() => {
  loadDrugs(1);
  loadCatalogStats();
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
