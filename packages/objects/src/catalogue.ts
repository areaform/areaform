// The built-in catalogue (ADR-0040): every Object Type a plan may use. Footprints and heights are
// read from the models by `pnpm --filter @areaform/objects footprints`, never typed in here.
import { MODEL_URLS } from './modelUrls.ts';
import { SIZES } from './sizes.ts';

/** The interface languages of the Editor and the View. */
export type Language = 'en' | 'pl' | 'uk' | 'ru';

/** The catalogue's groups, in the order the Editor shows them. */
export const OBJECT_GROUPS = [
    'tables',
    'seating',
    'storage',
    'shop',
    'plants',
    'seasonal',
] as const;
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
    /**
     * Its own colours for the `base` and `dark` slots, where the colour is the point (a pumpkin's
     * orange, a red heart): the Theme's furniture colours never replace them. `accent` still takes
     * the place's colour.
     */
    colors?: Partial<Record<FixedSlot, string>>;
    /** Small enough to stand where people pass (a pile of gifts): no Problem in a walkway. */
    walkway?: boolean;
    /**
     * How it is made to length (ADR-0044): only along its X, its middle stretched, its ends
     * kept. An Object of it may have a `length` within `min` to `max`; without one it is
     * `footprint[0]` long.
     */
    stretch?: Stretch;
}

/** How an Object Type is made to length (ADR-0044). */
export interface Stretch {
    /** Shortest and longest, metres. */
    min: number;
    max: number;
    /** How far in from each end (−X, +X) the model keeps its shape, metres. */
    ends: [number, number];
    /** A part repeated along the middle (a pair of legs): every how many metres at most. */
    repeat?: number;
}

/** The material slots a Type may fix the colour of; `accent` always takes the place's colour. */
export type FixedSlot = 'base' | 'dark';

/** The Space Kinds the Seasonal Types suit: places that dress up for a holiday, not homes or stores. */
const SEASONAL_KINDS = ['office', 'store', 'mall', 'cafe', 'exhibition'];

type Entry = Omit<ObjectType, 'footprint' | 'height'>;

const ENTRIES: Entry[] = [
    {
        id: 'desk-1.6m',
        name: { en: 'Desk', pl: 'Biurko', uk: 'Стіл', ru: 'Стол' },
        group: 'tables',
        stretch: { min: 1.2, max: 4.8, ends: [0.1, 0.1], repeat: 1.6 },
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
            en: 'Meeting table',
            pl: 'Stół konferencyjny',
            uk: 'Стіл для нарад',
            ru: 'Стол для переговоров',
        },
        group: 'tables',
        stretch: { min: 1.6, max: 6, ends: [0.6, 0.6], repeat: 1.8 },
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
    ...(['0.6', '0.9', '1.2'] as const).map((length): Entry => ({
        id: `shelf-tall-${length}m`,
        name: {
            en: `Tall shelf, ${length} m`,
            pl: `Regał wysoki, ${length.replace('.', ',')} m`,
            uk: `Високий стелаж, ${length.replace('.', ',')} м`,
            ru: `Высокий стеллаж, ${length.replace('.', ',')} м`,
        },
        group: 'storage',
        description: {
            en: 'Tall shelves full of goods, with boxes on top, to stand along a Wall of a shop.',
            pl: 'Wysokie półki pełne towaru, z kartonami na górze, do ustawienia wzdłuż ściany sklepu.',
            uk: 'Високі полиці з товаром і коробками зверху, щоб стояти вздовж стіни магазину.',
            ru: 'Высокие полки с товаром и коробками сверху, чтобы стоять вдоль стены магазина.',
        },
        kinds: ['store', 'mall', 'warehouse'],
    })),
    {
        id: 'shelf-tall-alt-1.2m',
        name: {
            en: 'Tall shelf, 1.2 m, other goods',
            pl: 'Regał wysoki, 1,2 m, inny towar',
            uk: 'Високий стелаж, 1,2 м, інший товар',
            ru: 'Высокий стеллаж, 1,2 м, другой товар',
        },
        group: 'storage',
        description: {
            en: 'The tall shelf with other goods on it, to mix into a long run.',
            pl: 'Regał wysoki z innym towarem, do wplecenia w długi ciąg.',
            uk: 'Високий стелаж з іншим товаром, щоб урізноманітнити довгий ряд.',
            ru: 'Высокий стеллаж с другим товаром, чтобы разнообразить длинный ряд.',
        },
        kinds: ['store', 'mall', 'warehouse'],
    },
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
        id: 'shelf-island-alt-1.2m',
        name: {
            en: 'Island shelf, 1.2 m, other goods',
            pl: 'Regał wyspowy, 1,2 m, inny towar',
            uk: 'Острівний стелаж, 1,2 м, інший товар',
            ru: 'Островной стеллаж, 1,2 м, другой товар',
        },
        group: 'shop',
        description: {
            en: 'The island shelf with other goods on it, to mix into a long row.',
            pl: 'Regał wyspowy z innym towarem, do wplecenia w długi rząd.',
            uk: 'Острівний стелаж з іншим товаром, щоб урізноманітнити довгий ряд.',
            ru: 'Островной стеллаж с другим товаром, чтобы разнообразить длинный ряд.',
        },
        kinds: ['store', 'mall'],
    },
    {
        id: 'shelf-end-0.9m',
        name: {
            en: 'End shelf, 0.9 m',
            pl: 'Regał szczytowy, 0,9 m',
            uk: 'Торцевий стелаж, 0,9 м',
            ru: 'Торцевой стеллаж, 0,9 м',
        },
        group: 'shop',
        description: {
            en: 'Closes the end of a row of island shelves, its back against the row, for goods on offer.',
            pl: 'Zamyka koniec rzędu regałów wyspowych, tyłem do rzędu: na towary w promocji.',
            uk: 'Закриває кінець ряду острівних стелажів, спиною до ряду: для товарів за акцією.',
            ru: 'Закрывает конец ряда островных стеллажей, спиной к ряду: для товаров по акции.',
        },
        kinds: ['store', 'mall'],
    },
    {
        id: 'table-display-1.2m',
        name: {
            en: 'Display table, 1.2 m',
            pl: 'Stół ekspozycyjny, 1,2 m',
            uk: 'Стіл для викладки, 1,2 м',
            ru: 'Стол для выкладки, 1,2 м',
        },
        group: 'shop',
        description: {
            en: 'A low table of goods for the front of a shop, open from every side.',
            pl: 'Niski stół z towarem na przód sklepu, dostępny z każdej strony.',
            uk: 'Низький стіл із товаром для передньої частини магазину, доступний з усіх боків.',
            ru: 'Низкий стол с товаром для передней части магазина, доступный со всех сторон.',
        },
        kinds: ['store', 'mall'],
    },
    {
        id: 'table-nesting',
        name: {
            en: 'Nesting tables',
            pl: 'Stoły wsuwane',
            uk: 'Столи-матрьошка',
            ru: 'Столы-матрёшка',
        },
        group: 'shop',
        description: {
            en: 'Two display tables, one pulled out from under the other, with folded clothes.',
            pl: 'Dwa stoły ekspozycyjne, jeden wysunięty spod drugiego, ze złożonymi ubraniami.',
            uk: 'Два столи для викладки, один висунутий з-під іншого, зі складеним одягом.',
            ru: 'Два стола для выкладки, один выдвинут из-под другого, со сложенной одеждой.',
        },
        kinds: ['store', 'mall'],
    },
    {
        id: 'pallet-boxes',
        name: {
            en: 'Pallet of boxes',
            pl: 'Paleta z kartonami',
            uk: 'Палета з коробками',
            ru: 'Паллета с коробками',
        },
        group: 'shop',
        // Plain wood; the boxes are in the `cardboard` slot.
        colors: { base: '#b8926a' },
        description: {
            en: 'Cardboard boxes on a wooden pallet, at the front of a big shop or in a warehouse.',
            pl: 'Kartony na drewnianej palecie, na przodzie dużego sklepu lub w magazynie.',
            uk: 'Картонні коробки на дерев’яній палеті, у передній частині великого магазину чи на складі.',
            ru: 'Картонные коробки на деревянной паллете, в передней части большого магазина или на складе.',
        },
        kinds: ['store', 'mall', 'warehouse'],
    },
    {
        id: 'counter-1.6m',
        name: {
            en: 'Counter',
            pl: 'Lada',
            uk: 'Прилавок',
            ru: 'Прилавок',
        },
        group: 'shop',
        stretch: { min: 0.8, max: 4, ends: [0.06, 0.4] },
        description: {
            en: 'A counter to serve or pay at, in a shop, a café or on a stand.',
            pl: 'Lada do obsługi lub płatności: w sklepie, kawiarni lub na stoisku.',
            uk: 'Прилавок для обслуговування чи оплати: у магазині, кав’ярні чи на стенді.',
            ru: 'Прилавок для обслуживания или оплаты: в магазине, кафе или на стенде.',
        },
        kinds: ['store', 'mall', 'cafe', 'exhibition'],
    },
    {
        id: 'counter-bar-1.6m',
        name: {
            en: 'Bar counter',
            pl: 'Lada barowa',
            uk: 'Барна стійка',
            ru: 'Барная стойка',
        },
        group: 'shop',
        stretch: { min: 1, max: 4, ends: [0.08, 0.08] },
        description: {
            en: 'A high counter with a foot rail, for bar stools: in a café, at a bar or on a stand.',
            pl: 'Wysoka lada z podnóżkiem, do hokerów: w kawiarni, przy barze lub na stoisku.',
            uk: 'Висока стійка з підставкою для ніг, для барних стільців: у кав’ярні, барі чи на стенді.',
            ru: 'Высокая стойка с подставкой для ног, для барных стульев: в кафе, баре или на стенде.',
        },
        kinds: ['cafe', 'exhibition', 'mall'],
    },
    {
        id: 'display-column',
        name: {
            en: 'Display column',
            pl: 'Kolumna reklamowa',
            uk: 'Рекламна колона',
            ru: 'Рекламная колонна',
        },
        group: 'shop',
        description: {
            en: 'A column with a screen and a band in the booth’s or shop’s colour, on a stand or at a shop door.',
            pl: 'Kolumna z ekranem i pasem w kolorze stoiska lub sklepu: na stoisku lub przy wejściu do sklepu.',
            uk: 'Колона з екраном і смугою в кольорі стенда чи магазину: на стенді чи біля входу в магазин.',
            ru: 'Колонна с экраном и полосой в цвете стенда или магазина: на стенде или у входа в магазин.',
        },
        kinds: ['exhibition', 'mall', 'store'],
    },
    {
        id: 'brochure-rack',
        name: {
            en: 'Brochure rack',
            pl: 'Stojak na ulotki',
            uk: 'Стійка для буклетів',
            ru: 'Стойка для буклетов',
        },
        group: 'shop',
        description: {
            en: 'A zig-zag rack of leaflets for visitors to take, on a stand or at a reception.',
            pl: 'Zygzakowaty stojak z ulotkami dla odwiedzających: na stoisku lub w recepcji.',
            uk: 'Зигзагоподібна стійка з буклетами для відвідувачів: на стенді чи на рецепції.',
            ru: 'Зигзагообразная стойка с буклетами для посетителей: на стенде или на ресепшене.',
        },
        kinds: ['exhibition', 'office', 'mall'],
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
    {
        id: 'plant-tall',
        name: {
            en: 'Tall plant',
            pl: 'Wysoka roślina',
            uk: 'Висока рослина',
            ru: 'Высокое растение',
        },
        group: 'plants',
        description: {
            en: 'A tall floor plant, 1.8 m, for a lobby, a reception or the corner of a big room.',
            pl: 'Wysoka roślina podłogowa, 1,8 m, do holu, recepcji lub w róg dużego pomieszczenia.',
            uk: 'Висока підлогова рослина, 1,8 м, для холу, рецепції чи кута великої кімнати.',
            ru: 'Высокое напольное растение, 1,8 м, для холла, ресепшена или угла большой комнаты.',
        },
        kinds: ['office', 'store', 'mall', 'cafe', 'exhibition', 'flat'],
        plant: true,
    },
    {
        id: 'planter-1.2m',
        name: {
            en: 'Planter, 1.2 m',
            pl: 'Donica, 1,2 m',
            uk: 'Кашпо, 1,2 м',
            ru: 'Кашпо, 1,2 м',
        },
        group: 'plants',
        description: {
            en: 'A long, low planter of greenery, to divide an open space, a café or a terrace. Several in a row make a green wall.',
            pl: 'Długa, niska donica z zielenią, by podzielić open space, kawiarnię lub taras. Kilka w rzędzie tworzy zieloną ścianę.',
            uk: 'Довге низьке кашпо із зеленню, щоб розділити опенспейс, кафе чи терасу. Кілька в ряд утворюють зелену стіну.',
            ru: 'Длинное низкое кашпо с зеленью, чтобы разделить опенспейс, кафе или террасу. Несколько в ряд образуют зелёную стену.',
        },
        kinds: ['office', 'cafe', 'mall', 'exhibition', 'store'],
        plant: true,
    },
    {
        id: 'tree-christmas',
        name: {
            en: 'Christmas tree',
            pl: 'Choinka',
            uk: 'Ялинка',
            ru: 'Ёлка',
        },
        group: 'seasonal',
        description: {
            en: 'A Christmas tree, about 2 m high. Its baubles and star take the colour of the place it stands in.',
            pl: 'Choinka wysoka na około 2 m. Bombki i gwiazda przyjmują kolor miejsca, w którym stoi.',
            uk: 'Ялинка заввишки близько 2 м. Її кульки й зірка беруть колір місця, де вона стоїть.',
            ru: 'Ёлка высотой около 2 м. Её шары и звезда берут цвет места, где она стоит.',
        },
        kinds: SEASONAL_KINDS,
        colors: { base: '#3f6e48', dark: '#6b4a3a' },
    },
    {
        id: 'gifts',
        name: {
            en: 'Gifts',
            pl: 'Prezenty',
            uk: 'Подарунки',
            ru: 'Подарки',
        },
        group: 'seasonal',
        description: {
            en: 'A pile of three wrapped presents, to set under a tree or by an entrance. The ribbons take the place’s colour.',
            pl: 'Stos trzech zapakowanych prezentów, pod choinkę lub przy wejściu. Wstążki przyjmują kolor miejsca.',
            uk: 'Купка з трьох запакованих подарунків, під ялинку чи біля входу. Стрічки беруть колір місця.',
            ru: 'Горка из трёх упакованных подарков, под ёлку или у входа. Ленты берут цвет места.',
        },
        kinds: SEASONAL_KINDS,
        colors: { base: '#b6423c', dark: '#3f6e48' },
        walkway: true,
    },
    {
        id: 'egg-easter',
        name: {
            en: 'Easter egg',
            pl: 'Pisanka',
            uk: 'Великоднє яйце',
            ru: 'Пасхальное яйцо',
        },
        group: 'seasonal',
        description: {
            en: 'A decorative Easter egg on a stand, about 1.2 m high, for a lobby or a mall. Its stripes take the place’s colour.',
            pl: 'Ozdobna pisanka na podstawie, wysoka na około 1,2 m, do holu lub galerii. Jej paski przyjmują kolor miejsca.',
            uk: 'Декоративне великоднє яйце на підставці, заввишки близько 1,2 м, для холу чи торгового центру. Його смуги беруть колір місця.',
            ru: 'Декоративное пасхальное яйцо на подставке, высотой около 1,2 м, для холла или торгового центра. Его полосы берут цвет места.',
        },
        kinds: SEASONAL_KINDS,
        colors: { base: '#f1d98a' },
    },
    {
        id: 'basket-eggs',
        name: {
            en: 'Basket of eggs',
            pl: 'Koszyk z pisankami',
            uk: 'Кошик із писанками',
            ru: 'Корзинка с яйцами',
        },
        group: 'seasonal',
        description: {
            en: 'A wicker basket of painted eggs, for a counter, a table or a corner.',
            pl: 'Wiklinowy koszyk z malowanymi jajkami, na ladę, stół lub do kąta.',
            uk: 'Плетений кошик із розписаними яйцями, на прилавок, стіл чи в куток.',
            ru: 'Плетёная корзинка с крашеными яйцами, на прилавок, стол или в угол.',
        },
        kinds: SEASONAL_KINDS,
        colors: { base: '#f1d98a', dark: '#a77b4f' },
        walkway: true,
    },
    {
        id: 'pumpkin-lantern',
        name: {
            en: 'Jack-o’-lantern',
            pl: 'Lampion z dyni',
            uk: 'Гарбуз-ліхтар',
            ru: 'Тыква-фонарь',
        },
        group: 'seasonal',
        description: {
            en: 'A carved Halloween pumpkin, about 0.6 m high. Its face is its front.',
            pl: 'Wycięta dynia na Halloween, wysoka na około 0,6 m. Jej twarz to jej przód.',
            uk: 'Вирізаний гарбуз на Гелловін, заввишки близько 0,6 м. Його обличчя — це перед.',
            ru: 'Вырезанная тыква на Хэллоуин, высотой около 0,6 м. Её лицо — это перед.',
        },
        kinds: SEASONAL_KINDS,
        colors: { base: '#e07a2e', dark: '#3b2a20' },
    },
    {
        id: 'pumpkins',
        name: {
            en: 'Pumpkins',
            pl: 'Dynie',
            uk: 'Гарбузи',
            ru: 'Тыквы',
        },
        group: 'seasonal',
        description: {
            en: 'A pile of three pumpkins of different sizes, for an entrance, a counter or a corner.',
            pl: 'Trzy dynie różnej wielkości, przy wejściu, ladzie lub w kącie.',
            uk: 'Три гарбузи різного розміру, біля входу, прилавка чи в кутку.',
            ru: 'Три тыквы разного размера, у входа, прилавка или в углу.',
        },
        kinds: SEASONAL_KINDS,
        colors: { base: '#e07a2e', dark: '#3b2a20' },
        walkway: true,
    },
    {
        id: 'heart-frame',
        name: {
            en: 'Heart photo frame',
            pl: 'Serce do zdjęć',
            uk: 'Серце для фото',
            ru: 'Сердце для фото',
        },
        group: 'seasonal',
        description: {
            en: 'A standing heart about 1.9 m high, for people to take photos in, for Valentine’s Day.',
            pl: 'Stojące serce wysokie na około 1,9 m, do robienia zdjęć, na Walentynki.',
            uk: 'Серце заввишки близько 1,9 м, щоб фотографуватися в ньому, на День закоханих.',
            ru: 'Сердце высотой около 1,9 м, чтобы фотографироваться в нём, на День влюблённых.',
        },
        kinds: SEASONAL_KINDS,
        colors: { base: '#c8414b' },
    },
    {
        id: 'heart-stand',
        name: {
            en: 'Heart on a stand',
            pl: 'Serce na stojaku',
            uk: 'Серце на стійці',
            ru: 'Сердце на стойке',
        },
        group: 'seasonal',
        description: {
            en: 'A small red heart on a post, 1.3 m high, for Valentine’s Day: by a counter, a table or a path.',
            pl: 'Małe czerwone serce na słupku, wysokie na 1,3 m, na Walentynki: przy ladzie, stole lub ścieżce.',
            uk: 'Маленьке червоне серце на стійці, заввишки 1,3 м, на День закоханих: біля прилавка, столу чи доріжки.',
            ru: 'Маленькое красное сердце на стойке, высотой 1,3 м, на День влюблённых: у прилавка, стола или дорожки.',
        },
        kinds: SEASONAL_KINDS,
        colors: { base: '#c8414b' },
        walkway: true,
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

/**
 * A footprint, width and depth in metres before turning: a Type's, by its id, the plain box for
 * an unknown one; or an Object's, whose own `length` (ADR-0044) is its width when its Type
 * stretches, kept within the Type's range. This is the one place the rule lives: a length a Type
 * does not take, from an import or a save that did not check it, changes nothing.
 */
export function footprintOf(of: string | { type: string; length?: number }): [number, number] {
    const typeId = typeof of === 'string' ? of : of.type;
    const [width, depth] = objectType(typeId)?.footprint ?? UNKNOWN_SIZE.footprint;
    const own = typeof of === 'string' || of.length === undefined ? undefined : of.length;
    return [(own !== undefined && withinLength(typeId, own)) || width, depth];
}

/** The Types made to length (ADR-0044), in the catalogue's order. */
export const STRETCHING_TYPES: readonly ObjectType[] = OBJECT_TYPES.filter((type) => type.stretch);

/**
 * Why `length` will not do for an Object of `typeId` (ADR-0044), in words an assistant learns
 * from: its Type does not stretch, or it is out of the Type's range. Undefined when it will.
 */
export function lengthProblem(typeId: string, length: number): string | undefined {
    const type = objectType(typeId);
    if (!type?.stretch) return `${typeId} has one length; only ${stretchingTypes()} take a length`;
    const { min, max } = type.stretch;
    if (!(length >= min - 1e-9 && length <= max + 1e-9))
        return `${typeId} is ${min}–${max} m long; ${length} m is out of range`;
    return undefined;
}

/** `length` brought within `typeId`'s range, or undefined for a Type that does not stretch. */
export function withinLength(typeId: string, length: number): number | undefined {
    const stretch = objectType(typeId)?.stretch;
    return stretch && Math.min(Math.max(length, stretch.min), stretch.max);
}

const stretchingTypes = () => STRETCHING_TYPES.map((type) => type.id).join(', ');

/**
 * Where a Type's model is: `<base><id>.glb`, or without `base` the package's own `models/` file.
 * The package's own come from `MODEL_URLS`, one fixed `new URL` per model, so a bundler (Vite,
 * in its dev server too, webpack, Rollup) ships every model with the code and the address follows
 * wherever the app is served. `base` is a full URL or a path on the page's site, such as
 * `/models/`.
 */
export function modelUrl(id: string, base?: string | URL) {
    if (base === undefined) {
        // Own keys only: an id such as `toString` from a plan's JSON is no model.
        if (Object.hasOwn(MODEL_URLS, id)) return MODEL_URLS[id]!().href;
        // No model of that name: an address beside the others, which fails to load like any missing file.
        return new URL(`${encodeURIComponent(id)}.glb`, anyModelUrl()).href;
    }
    // A folder given without its last slash: a file name must not replace the folder's own name.
    const folder = String(base).endsWith('/') ? String(base) : `${String(base)}/`;
    return new URL(`${encodeURIComponent(id)}.glb`, new URL(folder, pageAddress())).href;
}

/** The address of one of the package's models, for the folder they all share. */
function anyModelUrl(): URL {
    return Object.values(MODEL_URLS)[0]!();
}

/** The page's address, for a `base` given as a path; outside a page only a full URL works. */
function pageAddress(): string | undefined {
    return (globalThis as { document?: { baseURI?: string } }).document?.baseURI;
}
