/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { mix } from 'polished';
import { LOGO_PATHS } from '@/ui/components/AppLogo.tsx';

// the dark the disc is mixed with, as in AppLogo
const DISC_DARK = '#0c0d0f';
// the background of the home screen icon (index.html / the manifest use the same)
const HOME_SCREEN_BACKGROUND = '#121417';

const GLYPH_COLORS = ['#fdfdfd', '#f9f9f9'];

const buildLogoSvg = (accent: string): string => {
    const glyph = LOGO_PATHS.map(
        (d, index) =>
            `<path d="${d}" fill="${GLYPH_COLORS[index]}" stroke="${GLYPH_COLORS[index]}" stroke-width="2.8" stroke-linejoin="round"/>`,
    ).join('');

    return `<svg xmlns="http://www.w3.org/2000/svg" version="1.1" viewBox="0 0 100 100" width="100" height="100"><circle cx="50" cy="50" r="50" fill="${accent}"/><circle cx="50" cy="50" r="39" fill="${mix(0.45, accent, DISC_DARK)}"/>${glyph}</svg>`;
};

const setIconHref = (selector: string, href: string) => {
    document.querySelector<HTMLLinkElement>(selector)?.setAttribute('href', href);
};

/** the logo as a PNG (for browsers that do not use SVG icons, and the home screen) */
const renderPng = (svgUrl: string, size: number, padding: number, background?: string): Promise<string> =>
    new Promise((resolve, reject) => {
        const image = new Image();
        image.onload = () => {
            const canvas = document.createElement('canvas');
            canvas.width = size;
            canvas.height = size;
            const context = canvas.getContext('2d');
            if (!context) {
                reject(new Error('No canvas context'));
                return;
            }
            if (background) {
                context.fillStyle = background;
                context.fillRect(0, 0, size, size);
            }
            context.drawImage(image, padding, padding, size - padding * 2, size - padding * 2);
            resolve(canvas.toDataURL('image/png'));
        };
        image.onerror = () => reject(new Error('The favicon could not be drawn'));
        image.src = svgUrl;
    });

/**
 * Points the tab icon (SVG and PNG) and the home screen icon at the logo in the given accent, like the logo in the
 * app. index.html keeps the default accent as what shows before the app has started. An installed app's icon comes
 * from the manifest and stays as it is.
 */
export const updateFavicons = async (accent: string): Promise<void> => {
    const svgUrl = `data:image/svg+xml,${encodeURIComponent(buildLogoSvg(accent))}`;
    setIconHref('link[rel="icon"][type="image/svg+xml"]', svgUrl);

    const [tabIcon, homeScreenIcon] = await Promise.all([
        renderPng(svgUrl, 96, 0),
        // padded like the static icon, so the logo is not cut by the rounded corners of the home screen
        renderPng(svgUrl, 180, 26, HOME_SCREEN_BACKGROUND),
    ]);
    setIconHref('link[rel="icon"][type="image/png"]', tabIcon);
    setIconHref('link[rel="apple-touch-icon"]', homeScreenIcon);
};
