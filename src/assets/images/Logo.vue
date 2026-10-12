<template>
    <svg
        :width="width"
        :height="height"
        viewBox="0 0 120 150"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        class="brand-logo-svg"
    >
        <defs>
            <linearGradient id="logo-p1" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="#8AC7E7" />
                <stop offset="100%" stop-color="#52A7D7" />
            </linearGradient>
            <linearGradient id="logo-p2" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="#52A7D7" />
                <stop offset="100%" stop-color="#247DB6" />
            </linearGradient>
            <linearGradient id="logo-p3" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stop-color="#247DB6" />
                <stop offset="100%" stop-color="#163D68" />
            </linearGradient>
        </defs>
        <g class="brand-pillar-left">
            <circle cx="22.5" cy="38" r="10" fill="url(#logo-p1)" />
            <rect x="9" y="61" width="27" height="70" rx="13.5" ry="13.5" fill="url(#logo-p1)" />
        </g>
        <g class="brand-pillar-center">
            <circle cx="58.5" cy="27" r="10" fill="url(#logo-p2)" />
            <rect x="45" y="51" width="27" height="89" rx="13.5" ry="13.5" fill="url(#logo-p2)" />
        </g>
        <g class="brand-pillar-right">
            <circle cx="94.5" cy="19" r="10" fill="url(#logo-p3)" />
            <rect x="81" y="41" width="27" height="99" rx="13.5" ry="13.5" fill="url(#logo-p3)" />
        </g>
    </svg>
</template>

<script setup>
defineProps({
    width: { type: [Number, String], default: 75 },
    height: { type: [Number, String], default: 85 }
});
</script>
