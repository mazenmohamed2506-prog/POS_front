<template>
    <svg
        :width="width"
        :height="height"
        viewBox="0 0 120 150"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        class="brand-logo-dark-svg"
    >
        <g class="brand-pillar-left">
            <circle cx="22.5" cy="38" r="10" fill="#FFFFFF" />
            <rect x="9" y="61" width="27" height="70" rx="13.5" ry="13.5" fill="#FFFFFF" />
        </g>
        <g class="brand-pillar-center">
            <circle cx="58.5" cy="27" r="10" fill="#FFFFFF" />
            <rect x="45" y="51" width="27" height="89" rx="13.5" ry="13.5" fill="#FFFFFF" />
        </g>
        <g class="brand-pillar-right">
            <circle cx="94.5" cy="19" r="10" fill="#6EE7B7" />
            <rect x="81" y="41" width="27" height="99" rx="13.5" ry="13.5" fill="#21C87A" />
        </g>
    </svg>
</template>

<script setup>
defineProps({
    width: { type: [Number, String], default: 85 },
    height: { type: [Number, String], default: 85 }
});
</script>
