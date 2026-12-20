<!-- A plan from plan.json in 3D, a button for each item in it, and a card about the item shown.
     A button and a click on the plan do the same: the camera turns to the item, the card fills in. -->
<script setup lang="ts">
import { fromJSON, type ElementRef } from '@areaform/core';
import { computed, onMounted, ref } from 'vue';
import AreaformPlan from './AreaformPlan.vue';
import plan from './plan.json';

const loaded = fromJSON(plan);
if (!loaded.ok) throw new Error(`plan.json: ${JSON.stringify(loaded.errors)}`);
const doc = loaded.doc;
const level = doc.levels[0];

// The items to show: every Zone with `data`. Add a Zone with `data` to plan.json, and it gets a
// button too.
const items = level.zones.filter((zone) => zone.data);

// The Viewpoints the Tour flies through, in their order in plan.json.
const viewpoints = level.viewpoints ?? [];

const planRef = ref<InstanceType<typeof AreaformPlan>>();
// What is shown: 'overview', 'tour', an item's id, or null once the visitor moved the camera.
const pressed = ref<string | null>('overview');
const item = computed(() => items.find((z) => z.id === pressed.value));
const highlight = computed<ElementRef[]>(() =>
    item.value ? [{ kind: 'zone', id: item.value.id, levelId: level.id }] : [],
);
// Any field in `data` besides `description` shows as a row: add "colour" or "link" and it is there.
const facts = computed(() => {
    const { description: _, ...rest } = item.value?.data ?? {};
    return Object.entries(rest);
});

/** Turns the camera to an item and shows what its `data` says. */
function show(id: string) {
    if (!items.some((z) => z.id === id)) return overview();
    planRef.value?.view?.setMotion('none');
    void planRef.value?.view?.lookAt(id, { angle: 'perspective' });
    pressed.value = id;
}

/** Back to the whole room: the Viewpoint "overview" in plan.json. */
function overview() {
    planRef.value?.view?.setMotion('none');
    void planRef.value?.view?.flyTo('overview');
    pressed.value = 'overview';
}

/**
 * The camera flies through the plan's Viewpoints on its own, one after another, until the visitor
 * touches the plan or picks something here. While it runs, the plan's own controls show Pause.
 */
function tour() {
    planRef.value?.view?.setMotion('tour');
    pressed.value = 'tour';
}

// A drag or a scroll on the plan ends the tour: the camera is the visitor's now. The plan's own
// buttons, such as Pause, are left to work.
function planTouched(event: Event) {
    if (pressed.value !== 'tour' || (event.target as Element).closest('button')) return;
    planRef.value?.view?.setMotion('none');
    pressed.value = null;
}

// Start at the overview.
onMounted(() => void planRef.value?.view?.flyTo('overview', { seconds: 0 }));
</script>

<template>
    <main class="page">
        <!-- The plan's own clicks: on an item, or on the floor around them. -->
        <AreaformPlan
            ref="planRef"
            :doc="doc"
            :highlight="highlight"
            @zone-click="(e) => show(e.id)"
            @background-click="overview"
            @pointerdown="planTouched"
            @wheel="planTouched"
        />
        <aside class="side">
            <header>
                <p class="eyebrow">Areaform · Vue</p>
                <h1>Living room</h1>
            </header>
            <nav class="items" aria-label="Items">
                <button type="button" :aria-pressed="pressed === 'overview'" @click="overview">
                    <span>Overview</span>
                    <span class="tag">Whole room</span>
                </button>
                <button type="button" :aria-pressed="pressed === 'tour'" @click="tour">
                    <span>Tour</span>
                    <span class="tag">{{ viewpoints.length }} views</span>
                </button>
                <button
                    v-for="zone in items"
                    :key="zone.id"
                    type="button"
                    :aria-pressed="pressed === zone.id"
                    @click="show(zone.id)"
                >
                    <span>{{ zone.label ?? zone.id }}</span>
                    <span v-if="zone.data?.price != null" class="tag">{{ zone.data.price }}</span>
                </button>
            </nav>
            <section v-if="item" class="card">
                <h2>{{ item.label ?? item.id }}</h2>
                <p v-if="typeof item.data?.description === 'string'">
                    {{ item.data.description }}
                </p>
                <dl>
                    <div v-for="[key, value] in facts" :key="key">
                        <dt>{{ key }}</dt>
                        <dd>{{ value }}</dd>
                    </div>
                </dl>
            </section>
            <p v-else class="hint">Pick an item, or click it on the plan</p>
        </aside>
    </main>
</template>
