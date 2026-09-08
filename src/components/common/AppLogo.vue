<template>
    <div
        class="app-brand-wrapper inline-flex items-center gap-2.5 select-none"
        :class="[
            themeClass,
            { 'cursor-pointer': clickable }
        ]"
    >
        <!-- Single Icon Variant (Green Pillar with Mint Dot) -->
        <svg
            v-if="variant === 'icon'"
            :width="computedWidth"
            :height="computedHeight"
            viewBox="0 0 60 150"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            class="app-logo-svg transition-transform duration-300 hover:scale-105 shrink-0"
            :aria-label="title || 'شغال'"
        >
            <circle cx="30" cy="19" r="10" class="brand-pillar-green-dot" fill="#6EE7B7" />
            <rect x="16.5" y="41" width="27" height="99" rx="13.5" ry="13.5" class="brand-pillar-green-body" fill="#21C87A" />
        </svg>

        <!-- Full / Mark Variant (3 Ascending Pillars) -->
        <svg
            v-else
            :width="computedWidth"
            :height="computedHeight"
            viewBox="0 0 120 150"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            class="app-logo-svg transition-transform duration-300 hover:scale-105 shrink-0"
            :aria-label="title || 'شغال'"
        >
            <defs>
                <filter id="emerald-glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="1" stdDeviation="2.5" flood-color="#21C87A" flood-opacity="0.35" />
                </filter>
            </defs>

            <!-- Pillar 1 (Left - Shortest) - White in Dark mode, Navy in Light mode -->
            <g class="brand-pillar-left">
                <circle cx="22.5" cy="38" r="10" class="brand-pillar-base" />
                <rect x="9" y="61" width="27" height="70" rx="13.5" ry="13.5" class="brand-pillar-base" />
            </g>

            <!-- Pillar 2 (Center - Medium) - White in Dark mode, Navy in Light mode -->
            <g class="brand-pillar-center">
                <circle cx="58.5" cy="27" r="10" class="brand-pillar-base" />
                <rect x="45" y="51" width="27" height="89" rx="13.5" ry="13.5" class="brand-pillar-base" />
            </g>

            <!-- Pillar 3 (Right - Tallest) - Emerald Green with Mint Dot in Dark mode -->
            <g class="brand-pillar-right" filter="url(#emerald-glow)">
                <circle cx="94.5" cy="19" r="10" class="brand-pillar-green-dot" />
                <rect x="81" y="41" width="27" height="99" rx="13.5" ry="13.5" class="brand-pillar-green-body" fill="#21C87A" />
            </g>
        </svg>

        <!-- Brand Text (Optional / Full Variant) -->
        <div v-if="displayTitle" class="flex flex-col min-w-0">
            <span
                class="brand-title font-extrabold tracking-tight leading-none truncate"
                :style="{ fontSize: titleFontSize }"
            >
                {{ title || $t('common.appName') }}
            </span>
            <span
                v-if="subtitle"
                class="brand-subtitle text-xs font-semibold opacity-75 leading-tight mt-0.5"
            >
                {{ subtitle }}
            </span>
        </div>
    </div>
</template>

<script setup>
import { computed } from "vue";

const props = defineProps({
    variant: {
        type: String,
        default: "mark", // 'mark' | 'icon' | 'full'
        validator: (v) => ["mark", "icon", "full"].includes(v)
    },
    size: {
        type: [Number, String],
        default: 36
    },
    showText: {
        type: Boolean,
        default: false
    },
    title: {
        type: String,
        default: ""
    },
    subtitle: {
        type: String,
        default: ""
    },
    theme: {
        type: String,
        default: "auto", // 'auto' | 'light' | 'dark'
        validator: (v) => ["auto", "light", "dark"].includes(v)
    },
    clickable: {
        type: Boolean,
        default: false
    }
});

// Calculate pixel size
const sizeNumber = computed(() => {
    if (typeof props.size === "number") return props.size;
    const presets = { sm: 24, md: 32, lg: 42, xl: 56, "2xl": 72, hero: 96 };
    if (presets[props.size]) return presets[props.size];
    const parsed = parseInt(props.size, 10);
    return isNaN(parsed) ? 36 : parsed;
});

const computedHeight = computed(() => sizeNumber.value);
const computedWidth = computed(() => {
    // Aspect ratio: 120/150 = 0.8 for full mark, 60/150 = 0.4 for single pillar icon
    const ratio = props.variant === "icon" ? 0.4 : 0.8;
    return Math.round(sizeNumber.value * ratio);
});

const displayTitle = computed(() => props.showText || props.variant === "full");

const titleFontSize = computed(() => {
    const s = sizeNumber.value;
    if (s <= 28) return "1rem";
    if (s <= 36) return "1.2rem";
    if (s <= 48) return "1.45rem";
    return "1.75rem";
});

const themeClass = computed(() => {
    if (props.theme === "dark") return "force-dark";
    if (props.theme === "light") return "force-light";
    return "";
});
</script>

<style scoped>
.app-brand-wrapper {
    display: inline-flex;
    align-items: center;
}

/* =================================================================
   LIGHT MODE DEFAULTS (Light Background):
   Pillars 1 & 2 are DARK NAVY #101828.
   Pillar 3 is EMERALD GREEN #21C87A.
   ================================================================= */
.brand-pillar-base {
    fill: #101828;
    transition: fill 0.25s ease;
}

.brand-pillar-green-dot {
    fill: #21C87A;
    transition: fill 0.25s ease;
}

.brand-pillar-green-body {
    fill: #21C87A;
    transition: fill 0.25s ease;
}

.brand-title {
    color: #101828;
    transition: color 0.25s ease;
}

.brand-subtitle {
    color: #475467;
}

/* =================================================================
   DARK MODE / DARK BACKGROUNDS (Dark Background):
   Pillars 1 & 2 are PURE WHITE #FFFFFF (Matches user's Dark Logo).
   Pillar 3 Dot is MINT GREEN #6EE7B7.
   Pillar 3 Body is EMERALD GREEN #21C87A.
   Triggered automatically in:
     - Root .dark
     - .app-sidebar (which is dark navy)
     - .admin-sidebar (which is dark)
     - .login-hero (dark hero)
     - .force-dark prop
   ================================================================= */
:global(.dark) .brand-pillar-base,
:global(.app-sidebar) .brand-pillar-base,
:global(.admin-sidebar) .brand-pillar-base,
:global(.login-hero) .brand-pillar-base,
.force-dark .brand-pillar-base {
    fill: #FFFFFF !important;
}

:global(.dark) .brand-pillar-green-dot,
:global(.app-sidebar) .brand-pillar-green-dot,
:global(.admin-sidebar) .brand-pillar-green-dot,
:global(.login-hero) .brand-pillar-green-dot,
.force-dark .brand-pillar-green-dot {
    fill: #6EE7B7 !important;
}

:global(.dark) .brand-title,
:global(.app-sidebar) .brand-title,
:global(.admin-sidebar) .brand-title,
:global(.login-hero) .brand-title,
.force-dark .brand-title {
    color: #FFFFFF !important;
}

:global(.dark) .brand-subtitle,
:global(.app-sidebar) .brand-subtitle,
:global(.admin-sidebar) .brand-subtitle,
:global(.login-hero) .brand-subtitle,
.force-dark .brand-subtitle {
    color: #94A3B8 !important;
}

/* =================================================================
   FORCE LIGHT OVERRIDE (Explicit theme="light")
   ================================================================= */
.force-light .brand-pillar-base {
    fill: #101828 !important;
}

.force-light .brand-pillar-green-dot {
    fill: #21C87A !important;
}

.force-light .brand-title {
    color: #101828 !important;
}

.force-light .brand-subtitle {
    color: #475467 !important;
}

/* Hover micro-interaction */
.app-brand-wrapper:hover .brand-pillar-green-body {
    fill: #1db36c;
}
</style>
