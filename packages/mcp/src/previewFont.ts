import { existsSync } from 'node:fs';

/**
 * The font files the preview tries, in order: the one the API image installs
 * (`fonts-dejavu-core`), then one every Mac has. Loading one known file takes a few
 * milliseconds; scanning all the system's fonts took about 190 of the 220 a preview cost.
 */
export const FONT_FILES = [
    { file: '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', family: 'DejaVu Sans' },
    { file: '/System/Library/Fonts/Supplemental/Arial.ttf', family: 'Arial' },
] as const;

export type PreviewFont =
    | {
          fontFiles: string[];
          loadSystemFonts: false;
          defaultFontFamily: string;
          sansSerifFamily: string;
      }
    | { loadSystemFonts: true };

/** Resvg's font options for a preview: the first known file there is, else the system's fonts. */
export function previewFont(exists: (file: string) => boolean = existsSync): PreviewFont {
    const found = FONT_FILES.find(({ file }) => exists(file));
    return found
        ? {
              fontFiles: [found.file],
              loadSystemFonts: false,
              defaultFontFamily: found.family,
              sansSerifFamily: found.family,
          }
        : { loadSystemFonts: true };
}
