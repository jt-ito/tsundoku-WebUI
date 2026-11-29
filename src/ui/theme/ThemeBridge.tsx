/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useEffect, useLayoutEffect } from 'react';
import { useTheme } from '@mui/material/styles';
import { useAppThemeContext } from '@/features/theme/AppThemeContext.tsx';
import { AppStorage } from '@/lib/storage/AppStorage.ts';
import { defaultPromiseErrorHandler } from '@/lib/DefaultPromiseErrorHandler.ts';
import { updateFavicons } from '@/ui/theme/dynamicFavicon.ts';
import '@/ui/theme/tokens.css';

/**
 * The user's theme (Settings → Appearance: theme, accent, light/dark/system, pure black, custom themes, font) is still
 * resolved by the existing AppThemeContext. This copies the parts the new design system needs onto <html>, so the new
 * UI and the legacy screens always show the same mode and accent.
 */
export const ThemeBridge = () => {
    const theme = useTheme();
    const { shouldUsePureBlackMode } = useAppThemeContext();

    const { mode } = theme.palette;
    const accent = theme.palette.primary.main;
    const accentContrast = theme.palette.primary.contrastText;
    const { fontFamily } = theme.typography;
    // the neutrals of a full color scheme (Themes.ts `tokens`); without them tokens.css applies
    const { tsuTokens } = theme;

    useLayoutEffect(() => {
        const root = document.documentElement;
        root.dataset.theme = mode;
        root.classList.add('tsu-root');
        if (mode === 'dark' && shouldUsePureBlackMode) {
            root.dataset.pureBlack = '';
        } else {
            delete root.dataset.pureBlack;
        }
        root.style.setProperty('--accent', accent);
        root.style.setProperty('--accent-contrast', accentContrast);
        const tokenNames = Object.keys(tsuTokens ?? {});
        tokenNames.forEach((name) => root.style.setProperty(`--${name}`, tsuTokens?.[name] ?? ''));
        // MUI's default stack is Roboto; only take the font when a theme picked a real one
        if (fontFamily && !fontFamily.startsWith('"Roboto"')) {
            root.style.setProperty('--font-sans', fontFamily);
            delete root.dataset.defaultFont;
        } else {
            root.style.removeProperty('--font-sans');
            root.dataset.defaultFont = '';
        }

        // browser chrome (Android status bar, PWA title bar) follows the new background
        const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
        document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg);
        // index.html paints this color before the app loads (no flash of the old theme's background on start). The
        // legacy theme provider stores its own color from an effect that runs after this one, so write it after.
        const timeout = setTimeout(() => AppStorage.local.setItem('theme_background', bg));
        return () => {
            clearTimeout(timeout);
            // another theme or mode: the defaults of tokens.css come back before the next values are set
            tokenNames.forEach((name) => root.style.removeProperty(`--${name}`));
        };
    }, [mode, accent, accentContrast, fontFamily, shouldUsePureBlackMode, tsuTokens]);

    // the tab icon follows the accent, like the logo in the app
    useEffect(() => {
        updateFavicons(accent).catch(defaultPromiseErrorHandler('ThemeBridge::updateFavicons'));
    }, [accent]);

    return null;
};
