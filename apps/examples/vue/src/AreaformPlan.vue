<!-- The plan, as a Vue component: createView on mount, destroy on unmount, and the View's events as
     Vue events. `view` is the View itself, for the page to move the camera with. -->
<script setup lang="ts">
import type { AreaformDocument, ElementRef } from '@areaform/core';
import { defaultTheme } from '@areaform/render-2d';
import { createView, type View, type ViewEvents } from '@areaform/view';
import '@areaform/view/styles.css';
import { onMounted, onUnmounted, ref, shallowRef, watch } from 'vue';

const props = defineProps<{ doc: AreaformDocument; highlight?: ElementRef[] }>();
const emit = defineEmits<{
    zoneClick: [event: ViewEvents['zoneClick']];
    backgroundClick: [];
}>();

// The plan's look: the item shown is outlined in the page's blue, not the default orange.
const theme = { ...defaultTheme, highlight: { stroke: '#1f2de6', strokeWidth: 3 } };

const holder = ref<HTMLDivElement>();
const view = shallowRef<View>();

onMounted(() => {
    const v = createView(holder.value!, { doc: props.doc, theme, view: '3d', controls: true });
    v.on('zoneClick', (e) => emit('zoneClick', e));
    v.on('backgroundClick', () => emit('backgroundClick'));
    view.value = v;
});
onUnmounted(() => view.value?.destroy());

watch(
    () => props.highlight,
    (refs) => view.value?.highlight(refs ?? []),
);
watch(
    () => props.doc,
    (doc) => view.value?.update(doc),
);

defineExpose({ view });
</script>

<template>
    <div ref="holder" class="plan"></div>
</template>
