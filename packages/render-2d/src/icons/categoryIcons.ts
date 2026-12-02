// Plan icons for the built-in Zone Categories (ADR-0010, ADR-0018), by icon id from the
// collection; replace or add any through `Theme.categoryIcons`. Categories whose Zones show their
// own name (a booth, a room, a bay, a shop's unit) and ways through (an aisle, a corridor) have
// none: an icon there is noise.

import { iconCollection, iconSvg } from './collection.ts';

/** The collection's icon id for each built-in category that has one. */
export const categoryIconIds: Record<string, string> = {
    // Facilities, the same in every Kind.
    wc: 'toilet',
    info: 'info',
    'first-aid': 'briefcase-medical',
    parking: 'square-parking',
    entrance: 'door-open',
    reception: 'concierge-bell',
    storage: 'archive',
    // Food and drink.
    cafe: 'coffee',
    restaurant: 'utensils',
    'food-court': 'utensils-crossed',
    kitchen: 'cooking-pot',
    bar: 'wine',
    'dining-room': 'utensils',
    'break-room': 'coffee',
    // Shops in a shopping centre: what a visitor looks for.
    supermarket: 'shopping-cart',
    fashion: 'shirt',
    shoes: 'footprints',
    kids: 'toy-brick',
    electronics: 'smartphone',
    home: 'lamp',
    sports: 'dumbbell',
    beauty: 'sparkles',
    jewellery: 'gem',
    optics: 'glasses',
    pharmacy: 'pill',
    books: 'book-open',
    services: 'scissors',
    bank: 'banknote',
    entertainment: 'gamepad-2',
    cinema: 'clapperboard',
    'parcel-lockers': 'mailbox',
    'parents-room': 'baby',
    // Events.
    stage: 'theater',
    lounge: 'sofa',
    registration: 'clipboard-list',
    cloakroom: 'shirt',
    press: 'mic',
    // Offices.
    'meeting-room': 'users',
    'open-space': 'laptop',
    'phone-booth': 'phone',
    print: 'printer',
    'server-room': 'server',
    office: 'briefcase',
    // Shops and warehouses.
    checkout: 'shopping-cart',
    'fitting-room': 'shirt',
    stockroom: 'package',
    'customer-service': 'info',
    'loading-dock': 'truck',
    staging: 'boxes',
    charging: 'battery-charging',
    // Homes.
    living: 'sofa',
    bedroom: 'bed',
    bathroom: 'bath',
    balcony: 'sun',
    terrace: 'sun',
    study: 'lamp-desk',
};

/** The inside of each built-in category's icon: the shapes within its 24 × 24 `<svg>`. */
export const categoryIconBodies: Record<string, string> = Object.fromEntries(
    Object.entries(categoryIconIds).map(([category, id]) => [category, iconCollection[id]!]),
);

/** The default icon for each Zone Category that has one, as SVG markup. */
export const categoryIcons: Record<string, string> = Object.fromEntries(
    Object.entries(categoryIconBodies).map(([category, body]) => [category, iconSvg(body)]),
);
