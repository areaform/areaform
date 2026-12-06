import type { Id } from './model.ts';

// Core ships without DOM or Node typings; this is the one runtime global it relies on.
declare const crypto: {
    randomUUID?: () => string;
    getRandomValues<T extends Uint8Array>(array: T): T;
};

/**
 * A new random id, a version 4 UUID. Browsers offer `crypto.randomUUID` only on secure pages
 * (HTTPS and localhost); a plan on plain HTTP, such as a kiosk on a shop's own network, gets one
 * made from `crypto.getRandomValues`, which every page has.
 */
export function newId(): Id {
    if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6]! & 0x0f) | 0x40; // version 4
    bytes[8] = (bytes[8]! & 0x3f) | 0x80; // the RFC 9562 variant
    const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
