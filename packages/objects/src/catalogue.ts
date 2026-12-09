// The built-in catalogue (ADR-0040): every Object Type a plan may use. Footprints and heights are
// read from the models by `pnpm --filter @areaform/objects footprints`, never typed in here.
import { SIZES } from './sizes.ts';

/** The interface languages of the Editor and the View. */
export type Language = 'en' | 'pl' | 'uk' | 'ru';

/** The catalogue's groups, in the order the Editor shows them. */
export const OBJECT_GROUPS = ['tables', 'seating', 'storage', 'shop', 'plants'] as const;
export type ObjectGroup = (typeof OBJECT_GROUPS)[number];

export interface ObjectType {
    /** Its id, as Objects in a Document name it: lowercase with hyphens, a length last. */
    id: string;
    /** Its name in each language. */
    name: Record<Language, string>;
    /** Width (X) and depth (plan Y) on the floor, metres, at rotation 0. */
    footprint: [number, number];
    /** Height, metres. */
    height: number;
    /** The Space Kinds it suits, listed first for them in the Editor's catalogue. */
    kinds: string[];
    /** What it is: the group the Editor's catalogue shows it in. */
    group: ObjectGroup;
    /** What it is for, in a sentence or two, in each language: the catalogue's detail strip. */
    description: Record<Language, string>;
    /** May stand over another Object without a Problem: a chair pushed under a desk. */
    tucks?: boolean;
    /** A plant: natural colours, no `accent`. */
    plant?: boolean;
}

type Entry = Omit<ObjectType, 'footprint' | 'height'>;

const ENTRIES: Entry[] = [
    {
        id: 'desk-1.6m',
        name: { en: 'Desk, 1.6 m', pl: 'Biurko, 1,6 m', uk: 'Стіл, 1,6 м', ru: 'Стол, 1,6 м' },
        group: 'tables',
        description: {
            en: 'A desk for one person to work at. An office chair tucks under its front.',
            pl: 'Biurko do pracy dla jednej osoby. Krzesło biurowe wsuwa się pod jego przód.',
            uk: 'Стіл для роботи однієї людини. Офісне крісло засувається під його передній край.',
            ru: 'Стол для работы одного человека. Офисное кресло задвигается под его передний край.',
        },
        kinds: ['office'],
    },
    {
        id: 'chair-office',
        name: {
            en: 'Office chair',
            pl: 'Krzesło biurowe',
            uk: 'Офісне крісло',
            ru: 'Офисное кресло',
        },
        group: 'seating',
        description: {
            en: 'Tucks under a desk or a meeting table. Placed on its own, it never snaps to a Wall: it belongs at a desk.',
            pl: 'Wsuwa się pod biurko lub stół konferencyjny. Postawione osobno nigdy nie przyciąga się do ściany: jego miejsce jest przy biurku.',
            uk: 'Засувається під стіл або стіл для нарад. Поставлене окремо, ніколи не притягується до стіни: його місце біля столу.',
            ru: 'Задвигается под стол или стол для переговоров. Поставленное отдельно, никогда не притягивается к стене: его место у стола.',
        },
        kinds: ['office'],
        tucks: true,
    },
    {
        id: 'table-meeting-2.4m',
        name: {
            en: 'Meeting table, 2.4 m',
            pl: 'Stół konferencyjny, 2,4 m',
            uk: 'Стіл для нарад, 2,4 м',
            ru: 'Стол для переговоров, 2,4 м',
        },
        group: 'tables',
        description: {
            en: 'A table for meetings of six to eight, with chairs on both long sides.',
            pl: 'Stół na spotkania od sześciu do ośmiu osób, z krzesłami po obu dłuższych stronach.',
            uk: 'Стіл для нарад на шість–вісім людей, з кріслами з обох довгих боків.',
            ru: 'Стол для встреч на шесть–восемь человек, с креслами по обеим длинным сторонам.',
        },
        kinds: ['office', 'exhibition'],
    },
    {
        id: 'table-cafe-0.7m',
        name: {
            en: 'Café table, 0.7 m',
            pl: 'Stolik kawiarniany, 0,7 m',
            uk: 'Столик для кав’ярні, 0,7 м',
            ru: 'Столик для кафе, 0,7 м',
        },
        group: 'tables',
        description: {
            en: 'A small square table on one post, for two or four. Café chairs and stools tuck under it.',
            pl: 'Mały kwadratowy stolik na jednej nodze, dla dwóch lub czterech osób. Krzesła i stołki wsuwają się pod niego.',
            uk: 'Невеликий квадратний столик на одній ніжці, на двох чи чотирьох. Стільці й табурети засуваються під нього.',
            ru: 'Небольшой квадратный столик на одной ножке, на двоих или четверых. Стулья и табуреты задвигаются под него.',
        },
        kinds: ['cafe', 'exhibition', 'mall'],
    },
    {
        id: 'chair-cafe',
        name: {
            en: 'Café chair',
            pl: 'Krzesło kawiarniane',
            uk: 'Стілець для кав’ярні',
            ru: 'Стул для кафе',
        },
        group: 'seating',
        description: {
            en: 'A light chair with a metal frame. Tucks under a café table.',
            pl: 'Lekkie krzesło na metalowej ramie. Wsuwa się pod stolik.',
            uk: 'Легкий стілець на металевому каркасі. Засувається під столик.',
            ru: 'Лёгкий стул на металлическом каркасе. Задвигается под столик.',
        },
        kinds: ['cafe', 'exhibition', 'mall'],
        tucks: true,
    },
    {
        id: 'stool-bar',
        name: {
            en: 'Bar stool',
            pl: 'Hoker',
            uk: 'Барний стілець',
            ru: 'Барный стул',
        },
        group: 'seating',
        description: {
            en: 'A tall stool with a foot rest, in a row along a bar or a counter.',
            pl: 'Wysoki stołek z podnóżkiem, w rzędzie przy barze lub ladzie.',
            uk: 'Високий табурет із підставкою для ніг, у ряд уздовж бару чи прилавка.',
            ru: 'Высокий табурет с подставкой для ног, в ряд вдоль бара или прилавка.',
        },
        kinds: ['cafe', 'exhibition', 'mall'],
        tucks: true,
    },
    {
        id: 'stool',
        name: {
            en: 'Stool',
            pl: 'Taboret',
            uk: 'Табурет',
            ru: 'Табурет',
        },
        group: 'seating',
        description: {
            en: 'A low stool without a back, for a short talk at a small table on a stand or in a café.',
            pl: 'Niski taboret bez oparcia, na krótką rozmowę przy stoliku na stoisku lub w kawiarni.',
            uk: 'Низький табурет без спинки, для короткої розмови за столиком на стенді чи в кав’ярні.',
            ru: 'Низкий табурет без спинки, для короткого разговора за столиком на стенде или в кафе.',
        },
        kinds: ['cafe', 'exhibition'],
        tucks: true,
    },
    {
        id: 'cabinet-0.8m',
        name: { en: 'Cabinet, 0.8 m', pl: 'Szafka, 0,8 m', uk: 'Шафка, 0,8 м', ru: 'Тумба, 0,8 м' },
        group: 'storage',
        description: {
            en: 'A low cabinet with doors for files and supplies. Stands with its back to a Wall.',
            pl: 'Niska szafka z drzwiczkami na dokumenty i materiały. Stoi tyłem do ściany.',
            uk: 'Низька шафка з дверцятами для документів і приладдя. Стоїть спиною до стіни.',
            ru: 'Низкая тумба с дверцами для документов и принадлежностей. Стоит спиной к стене.',
        },
        kinds: ['office'],
    },
    {
        id: 'sofa-2m',
        name: { en: 'Sofa, 2 m', pl: 'Sofa, 2 m', uk: 'Диван, 2 м', ru: 'Диван, 2 м' },
        group: 'seating',
        description: {
            en: 'A three-seat sofa for a lounge, a waiting area or a stand.',
            pl: 'Trzyosobowa sofa do strefy wypoczynku, poczekalni lub stoiska.',
            uk: 'Тримісний диван для зони відпочинку, очікування чи стенду.',
            ru: 'Трёхместный диван для зоны отдыха, ожидания или стенда.',
        },
        kinds: ['office', 'exhibition', 'mall', 'flat'],
    },
    ...(['0.6', '0.9', '1.2'] as const).map((length): Entry => ({
        id: `shelf-${length}m`,
        name: {
            en: `Shelf, ${length} m`,
            pl: `Regał, ${length.replace('.', ',')} m`,
            uk: `Стелаж, ${length.replace('.', ',')} м`,
            ru: `Стеллаж, ${length.replace('.', ',')} м`,
        },
        group: 'storage',
        description: {
            en: 'Open shelves to stand along a Wall, its back flush against it.',
            pl: 'Otwarte półki do ustawienia wzdłuż ściany, tyłem przy niej.',
            uk: 'Відкриті полиці, щоб стояти вздовж стіни, спиною впритул до неї.',
            ru: 'Открытые полки, чтобы стоять вдоль стены, спиной вплотную к ней.',
        },
        kinds: ['store', 'mall', 'warehouse'],
    })),
    {
        id: 'shelf-island-1.2m',
        name: {
            en: 'Island shelf, 1.2 m',
            pl: 'Regał wyspowy, 1,2 m',
            uk: 'Острівний стелаж, 1,2 м',
            ru: 'Островной стеллаж, 1,2 м',
        },
        group: 'shop',
        description: {
            en: 'Shelves on both sides, to stand in the middle of a shop with aisles all round.',
            pl: 'Półki z obu stron, do ustawienia na środku sklepu z alejkami dookoła.',
            uk: 'Полиці з обох боків, щоб стояти посеред магазину з проходами навколо.',
            ru: 'Полки с обеих сторон, чтобы стоять посреди магазина с проходами вокруг.',
        },
        kinds: ['store', 'mall'],
    },
    {
        id: 'counter-1.6m',
        name: {
            en: 'Counter, 1.6 m',
            pl: 'Lada, 1,6 m',
            uk: 'Прилавок, 1,6 м',
            ru: 'Прилавок, 1,6 м',
        },
        group: 'shop',
        description: {
            en: 'A counter to serve or pay at, in a shop, a café or on a stand.',
            pl: 'Lada do obsługi lub płatności: w sklepie, kawiarni lub na stoisku.',
            uk: 'Прилавок для обслуговування чи оплати: у магазині, кав’ярні чи на стенді.',
            ru: 'Прилавок для обслуживания или оплаты: в магазине, кафе или на стенде.',
        },
        kinds: ['store', 'mall', 'cafe', 'exhibition'],
    },
    {
        id: 'rack-clothes-1.2m',
        name: {
            en: 'Clothes rail, 1.2 m',
            pl: 'Wieszak na ubrania, 1,2 m',
            uk: 'Вішак для одягу, 1,2 м',
            ru: 'Вешало для одежды, 1,2 м',
        },
        group: 'shop',
        description: {
            en: 'A rail to hang clothes on, open from both sides.',
            pl: 'Drążek do wieszania ubrań, dostępny z obu stron.',
            uk: 'Штанга для одягу, доступна з обох боків.',
            ru: 'Штанга для одежды, доступная с обеих сторон.',
        },
        kinds: ['store', 'mall'],
    },
    {
        id: 'plant-pot',
        name: {
            en: 'Pot plant',
            pl: 'Roślina w doniczce',
            uk: 'Рослина в горщику',
            ru: 'Растение в горшке',
        },
        group: 'plants',
        description: {
            en: 'A plant in a pot, to soften a corner or mark an entrance.',
            pl: 'Roślina w doniczce, by ożywić kąt lub zaznaczyć wejście.',
            uk: 'Рослина в горщику, щоб пом’якшити кут чи позначити вхід.',
            ru: 'Растение в горшке, чтобы смягчить угол или отметить вход.',
        },
        kinds: ['office', 'store', 'mall', 'cafe', 'exhibition', 'flat'],
        plant: true,
    },
];

/** Every Type in the catalogue, in the order the Editor lists them. */
export const OBJECT_TYPES: readonly ObjectType[] = ENTRIES.map((entry) => {
    const size = SIZES[entry.id];
    if (!size) throw new Error(`No model size for ${entry.id}: run the footprints script`);
    return { ...entry, ...size };
});

const BY_ID = new Map(OBJECT_TYPES.map((type) => [type.id, type]));

/** The Type with this id, or undefined for one this catalogue does not know (drawn as a box). */
export const objectType = (id: string): ObjectType | undefined => BY_ID.get(id);

/** The catalogue's groups, those with a Type suiting the Space Kind first, each in catalogue order. */
export function groupsFor(
    kind: string,
): { group: ObjectGroup; types: ObjectType[]; suited: boolean }[] {
    const groups = OBJECT_GROUPS.map((group) => {
        const types = OBJECT_TYPES.filter((type) => type.group === group);
        return { group, types, suited: types.some((type) => type.kinds.includes(kind)) };
    }).filter(({ types }) => types.length > 0);
    return [...groups.filter((g) => g.suited), ...groups.filter((g) => !g.suited)];
}

/** The Types for a Space Kind first, then the rest, each part in catalogue order. */
export function typesFor(kind: string): { suited: ObjectType[]; others: ObjectType[] } {
    const suited = OBJECT_TYPES.filter((type) => type.kinds.includes(kind));
    return { suited, others: OBJECT_TYPES.filter((type) => !suited.includes(type)) };
}

/** The footprint and height an unknown Type is drawn with: a plain box (ADR-0040). */
export const UNKNOWN_SIZE = { footprint: [0.6, 0.6] as [number, number], height: 0.75 };

/** A Type's footprint, width and depth in metres before turning; the plain box for an unknown one. */
export function footprintOf(typeId: string): [number, number] {
    return objectType(typeId)?.footprint ?? UNKNOWN_SIZE.footprint;
}

/**
 * Where a Type's model is: `<base><id>.glb`, or without `base` the package's own `models/` file.
 * Written as one `new URL` of a pattern so a bundler such as Vite ships every model with the
 * code, content-hashed beside its chunks, and the address follows wherever the app is served.
 */
export function modelUrl(id: string, base?: string | URL) {
    if (base === undefined) return new URL(`../models/${id}.glb`, import.meta.url).href;
    // A folder given without its last slash: a file name must not replace the folder's own name.
    const folder = String(base).endsWith('/') ? String(base) : `${String(base)}/`;
    return new URL(`${encodeURIComponent(id)}.glb`, folder).href;
}
