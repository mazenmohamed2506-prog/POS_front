<template>
    <div
        class="app-brand-wrapper inline-flex items-center gap-2.5 select-none"
        :class="[
            themeClass,
            { 'cursor-pointer': clickable }
        ]"
    >
        <!-- Single Icon Variant -->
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
            <circle cx="30" cy="19" r="10" class="brand-pillar-p3-dot" fill="#8AC7E7" />
            <rect x="16.5" y="41" width="27" height="99" rx="13.5" ry="13.5" class="brand-pillar-p3-body" fill="#247DB6" />
        </svg>

        <!-- Full / Mark Variant (3 Ascending Pillars - Shaghal) -->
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
                <linearGradient id="shaghal-brand-p1" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#8AC7E7" />
                    <stop offset="100%" stop-color="#52A7D7" />
                </linearGradient>
                <linearGradient id="shaghal-brand-p2" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#52A7D7" />
                    <stop offset="100%" stop-color="#247DB6" />
                </linearGradient>
                <linearGradient id="shaghal-brand-p3" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stop-color="#247DB6" />
                    <stop offset="100%" stop-color="#163D68" />
                </linearGradient>
                <filter id="shaghal-glow" x="-20%" y="-20%" width="140%" height="140%">
                    <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#247DB6" flood-opacity="0.3" />
                </filter>
            </defs>

            <!-- Pillar 1 (Left - Shortest) -->
            <g class="brand-pillar-left">
                <circle cx="22.5" cy="38" r="10" class="brand-p1-elem" fill="url(#shaghal-brand-p1)" />
                <rect x="9" y="61" width="27" height="70" rx="13.5" ry="13.5" class="brand-p1-elem" fill="url(#shaghal-brand-p1)" />
            </g>

            <!-- Pillar 2 (Center - Medium) -->
            <g class="brand-pillar-center">
                <circle cx="58.5" cy="27" r="10" class="brand-p2-elem" fill="url(#shaghal-brand-p2)" />
                <rect x="45" y="51" width="27" height="89" rx="13.5" ry="13.5" class="brand-p2-elem" fill="url(#shaghal-brand-p2)" />
            </g>

            <!-- Pillar 3 (Right - Tallest) -->
            <g class="brand-pillar-right" filter="url(#shaghal-glow)">
                <circle cx="94.5" cy="19" r="10" class="brand-p3-elem brand-p3-dot" fill="url(#shaghal-brand-p3)" />
                <rect x="81" y="41" width="27" height="99" rx="13.5" ry="13.5" class="brand-p3-elem brand-p3-body" fill="url(#shaghal-brand-p3)" />
            </g>
        </svg>

        <!-- Brand Text (Optional / Full Variant) -->
        <div v-if="displayTitle" class="flex flex-col min-w-0">
            <span
                class="brand-title font-extrabold tracking-tight leading-none truncate"
                :style="{ fontSize: titleFontSize }"
            >
                {{ title || 'شغال' }}
            </span>
            <span
                v-if="subtitle"
                class="brand-subtitle text-xs font-semibold opacity-85 leading-tight mt-0.5"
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
        default: "auto", // 'auto' | 'light' | 'dark' | 'white' | 'black'
        validator: (v) => ["auto", "light", "dark", "white", "black"].includes(v)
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
    if (props.theme === "dark" || props.theme === "white") return "force-dark";
    if (props.theme === "light" || props.theme === "black") return "force-light";
    return "";
});
</script>

<style scoped>
.app-brand-wrapper {
    display: inline-flex;
    align-items: center;
}

/* =================================================================
   LIGHT MODE:
   Pillars naturally show the brand blue gradients (#8AC7E7 -> #247DB6 -> #163D68).
   Title is Deep Navy #163D68.
   ================================================================= */
.brand-title {
    color: #163D68;
    transition: color 0.25s ease;
}

.brand-subtitle {
    color: #577893;
}

/* =================================================================
   DARK BACKGROUNDS & DARK MODE:
   In dark mode, the pillars shine in white and cyan (#FFFFFF, #D7EDF6, #8AC7E7).
   Title is Pure White #FFFFFF.
   ================================================================= */
:global(.dark) .brand-p1-elem,
:global(.app-sidebar) .brand-p1-elem,
:global(.admin-sidebar) .brand-p1-elem,
:global(.login-hero) .brand-p1-elem,
.force-dark .brand-p1-elem {
    fill: #FFFFFF !important;
}

:global(.dark) .brand-p2-elem,
:global(.app-sidebar) .brand-p2-elem,
:global(.admin-sidebar) .brand-p2-elem,
:global(.login-hero) .brand-p2-elem,
.force-dark .brand-p2-elem {
    fill: #D7EDF6 !important;
}

:global(.dark) .brand-p3-elem,
:global(.app-sidebar) .brand-p3-elem,
:global(.admin-sidebar) .brand-p3-elem,
:global(.login-hero) .brand-p3-elem,
.force-dark .brand-p3-elem {
    fill: #8AC7E7 !important;
}

:global(.dark) .brand-pillar-p3-dot,
:global(.app-sidebar) .brand-pillar-p3-dot,
:global(.admin-sidebar) .brand-pillar-p3-dot,
:global(.login-hero) .brand-pillar-p3-dot,
.force-dark .brand-pillar-p3-dot {
    fill: #FFFFFF !important;
}

:global(.dark) .brand-pillar-p3-body,
:global(.app-sidebar) .brand-pillar-p3-body,
:global(.admin-sidebar) .brand-pillar-p3-body,
:global(.login-hero) .brand-pillar-p3-body,
.force-dark .brand-pillar-p3-body {
    fill: #8AC7E7 !important;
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
    color: #8AC7E7 !important;
}

/* =================================================================
   FORCE LIGHT OVERRIDE
   ================================================================= */
.force-light .brand-p1-elem { fill: #8AC7E7 !important; }
.force-light .brand-p2-elem { fill: #247DB6 !important; }
.force-light .brand-p3-elem { fill: #163D68 !important; }
.force-light .brand-title { color: #163D68 !important; }
.force-light .brand-subtitle { color: #577893 !important; }

/* Micro-interaction on hover */
.app-brand-wrapper:hover .app-logo-svg {
    transform: scale(1.05);
}
</style>
