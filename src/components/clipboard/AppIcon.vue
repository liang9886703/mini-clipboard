<script setup lang="ts">
defineProps<{ name: 'copy' | 'search' | 'settings' | 'plus' | 'archive' | 'edit' | 'trash' | 'close' | 'paste' }>();
const paths = {
  copy: 'M8 8h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V8Zm8 0V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3',
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Zm-1 5.5 5 5',
  settings: 'M4 7h2m6 0h8M4 17h8m6 0h2M12 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Zm6 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  plus: 'M12 5v14M5 12h14', archive: 'M5 9v11h14V9M9 13h6M3 3h18v6H3z',
  edit: 'm15 4 5 5M4 20l5-1L21 7a2 2 0 0 0-5-5L4 14z',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  close: 'm6 6 12 12M18 6 6 18', paste: 'M9 5H5v16h14V5h-4M9 2h6v5H9zM9 12h6M9 16h4',
};
</script>
<template><svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="paths[name]" /></svg></template>
<style scoped>.icon{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round;flex:none}</style>
