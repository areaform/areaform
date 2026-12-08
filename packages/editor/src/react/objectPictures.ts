// The pictures of Object Types the catalogue and Properties show (ADR-0040 update: catalogue
// cards): one picture maker for the whole Editor, made on the first picture asked for.
import { isWebGLAvailable, type ObjectPictures } from '@areaform/render-3d';
import { createContext, useContext, useEffect, useState } from 'react';

/** Hands out the one picture maker, made when first asked; null where WebGL is missing. */
export interface PictureSource {
    get(): Promise<ObjectPictures | null>;
    dispose(): void;
}

/**
 * A source making its picture maker on first use, so nothing 3D loads until a picture is shown:
 * Three.js comes in its own chunk then, as for the 3D view, not with the Editor.
 * `accent` gives the colour of the parts that take an Object's accent, read then: the brand
 * colour, the page's `--af-accent` or else the plan's (ADR-0033).
 */
export function lazyPictures(accent: () => string | undefined = () => undefined): PictureSource {
    let pictures: Promise<ObjectPictures | null> | undefined;
    let disposed = false;
    return {
        get() {
            pictures ??= isWebGLAvailable()
                ? import('./pictureMaker.ts').then(({ createObjectPictures }) => {
                      const colour = accent();
                      const made = createObjectPictures(colour ? { accent: colour } : {});
                      // Disposed while Three.js was loading: the maker is not wanted any more.
                      if (disposed) {
                          made.dispose();
                          return null;
                      }
                      return made;
                  })
                : Promise.resolve(null);
            return pictures;
        },
        dispose() {
            disposed = true;
            void pictures?.then((made) => made?.dispose());
            pictures = undefined;
        },
    };
}

/** `--af-accent`'s default: Areaform's own blue. */
const DEFAULT_ACCENT = '#2f6fdb';

/**
 * The `--af-accent` a host's page sets on `element` or above it; undefined when it leaves
 * Areaform's own, so the plan's brand colour applies.
 */
export function pageAccent(element: Element | null): string | undefined {
    if (!element) return undefined;
    const value = getComputedStyle(element).getPropertyValue('--af-accent').trim();
    return value && value.toLowerCase() !== DEFAULT_ACCENT ? value : undefined;
}

export const PicturesContext = createContext<PictureSource | null>(null);

/** The picture of `typeId` once drawn, or undefined until then (and always without WebGL). */
export function useObjectPicture(typeId: string): string | undefined {
    const source = useContext(PicturesContext);
    const [picture, setPicture] = useState<{ typeId: string; url: string }>();
    useEffect(() => {
        if (!source) return;
        let live = true;
        source
            .get()
            .then((pictures) => pictures?.get(typeId))
            .then(
                (url) => live && url !== undefined && setPicture({ typeId, url }),
                () => {}, // no picture: the footprint stays
            );
        return () => {
            live = false;
        };
    }, [source, typeId]);
    return picture?.typeId === typeId ? picture.url : undefined;
}
