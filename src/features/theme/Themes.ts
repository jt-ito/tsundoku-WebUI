/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { CssVarsThemeOptions } from '@mui/material/styles';
import { t } from '@lingui/core/macro';

/** CSS variables of src/ui/theme/tokens.css by name without the leading "--", e.g. `bg` or `surface-raised` */
export type ThemeTokens = Partial<Record<string, string>>;

export type TBaseTheme = {
    isCustom: boolean;
    getName: () => string;
    muiTheme: Omit<CssVarsThemeOptions, 'activeMode'>;
    /**
     * Full color schemes: neutrals (backgrounds, surfaces, text) for the light and dark mode. Without it the theme only
     * changes the accent and keeps the neutrals of tokens.css. Applied by ThemeBridge; pure black mode still wins over
     * the dark backgrounds and surfaces.
     */
    tokens?: { light?: ThemeTokens; dark?: ThemeTokens };
};

type ModeColors = {
    accent: string;
    /** text on the accent (buttons): a light accent needs dark text, which MUI's automatic pick may not choose */
    onAccent: string;
    secondary: string;
};

const colorScheme = ({ accent, onAccent, secondary }: ModeColors) => ({
    palette: {
        primary: { main: accent, contrastText: onAccent },
        secondary: { main: secondary },
    },
});

/** only the accent changes, the neutrals stay those of tokens.css */
const accentTheme = (getName: () => string, dark: ModeColors, light: ModeColors): TBaseTheme => ({
    isCustom: false,
    getName,
    muiTheme: { colorSchemes: { light: colorScheme(light), dark: colorScheme(dark) } },
});

/** accent and neutrals */
const schemeTheme = (
    getName: () => string,
    dark: ModeColors & { tokens: ThemeTokens },
    light: ModeColors & { tokens: ThemeTokens },
): TBaseTheme => ({
    ...accentTheme(getName, dark, light),
    tokens: { light: light.tokens, dark: dark.tokens },
});

export const themes = {
    default: {
        isCustom: false,
        getName: () => t`Default`,
        muiTheme: {
            colorSchemes: {
                light: {
                    palette: {
                        primary: {
                            main: '#5b74ef',
                        },
                        secondary: {
                            main: '#efd65b',
                        },
                    },
                },
                dark: {
                    palette: {
                        primary: {
                            main: '#5b74ef',
                        },
                        secondary: {
                            main: '#efd65b',
                        },
                    },
                },
            },
        },
    },
    // ---- accent themes: the standard neutrals, only the accent changes ----
    sora: accentTheme(
        () => t`Sora`,
        { accent: '#4ea8f2', onAccent: '#111111', secondary: '#f2a54e' },
        { accent: '#1769b8', onAccent: '#ffffff', secondary: '#f2a54e' },
    ),
    lagoon: accentTheme(
        () => t`Lagoon`,
        { accent: '#33bfae', onAccent: '#111111', secondary: '#e8836b' },
        { accent: '#0b7a6e', onAccent: '#ffffff', secondary: '#e8836b' },
    ),
    matcha: accentTheme(
        () => t`Matcha`,
        { accent: '#86c063', onAccent: '#111111', secondary: '#b06cc8' },
        { accent: '#3f7a22', onAccent: '#ffffff', secondary: '#b06cc8' },
    ),
    wisteria: accentTheme(
        () => t`Wisteria`,
        { accent: '#a389f4', onAccent: '#111111', secondary: '#d8c35c' },
        { accent: '#6a45d4', onAccent: '#ffffff', secondary: '#d8c35c' },
    ),
    sakura: accentTheme(
        () => t`Sakura`,
        { accent: '#f27aa2', onAccent: '#111111', secondary: '#5fc7b0' },
        { accent: '#be2f62', onAccent: '#ffffff', secondary: '#5fc7b0' },
    ),
    persimmon: accentTheme(
        () => t`Persimmon`,
        { accent: '#f5894a', onAccent: '#111111', secondary: '#4a9ef5' },
        { accent: '#b8501a', onAccent: '#ffffff', secondary: '#4a9ef5' },
    ),
    yuzu: accentTheme(
        () => t`Yuzu`,
        { accent: '#e8c13a', onAccent: '#111111', secondary: '#5a7df0' },
        { accent: '#8a6a00', onAccent: '#ffffff', secondary: '#5a7df0' },
    ),
    graphite: accentTheme(
        () => t`Graphite`,
        { accent: '#e3e6ea', onAccent: '#111111', secondary: '#9ba1ab' },
        { accent: '#24282d', onAccent: '#ffffff', secondary: '#9ba1ab' },
    ),

    // ---- full color schemes: accent and neutrals ----
    midnight: schemeTheme(
        () => t`Midnight`,
        {
            accent: '#7b93ff',
            onAccent: '#111111',
            secondary: '#ffc46b',
            tokens: {
                bg: '#0d1221',
                'bg-subtle': '#0a0f1e',
                surface: '#121726',
                'surface-raised': '#161c2b',
                'surface-overlay': '#1a1f2f',
                'cover-placeholder': '#181d2d',
                text: '#e6e9f5',
                'text-muted': '#98a0bd',
                'text-faint': '#69718f',
            },
        },
        {
            accent: '#3a52d6',
            onAccent: '#ffffff',
            secondary: '#b57a10',
            tokens: {
                bg: '#f2f4fb',
                'bg-subtle': '#eaecf3',
                surface: '#ffffff',
                'surface-raised': '#ffffff',
                'surface-overlay': '#ffffff',
                'cover-placeholder': '#e1e3ea',
                text: '#141a2e',
                'text-muted': '#545d7a',
                'text-faint': '#828aa6',
            },
        },
    ),
    fjord: schemeTheme(
        () => t`Fjord`,
        {
            accent: '#82aee0',
            onAccent: '#111111',
            secondary: '#e0b482',
            tokens: {
                bg: '#1a1f27',
                'bg-subtle': '#171c24',
                surface: '#1f242c',
                'surface-raised': '#242931',
                'surface-overlay': '#282d36',
                'cover-placeholder': '#252b33',
                text: '#e3e8ef',
                'text-muted': '#99a3b2',
                'text-faint': '#6b7585',
            },
        },
        {
            accent: '#3a6aa3',
            onAccent: '#ffffff',
            secondary: '#a36a3a',
            tokens: {
                bg: '#eef1f5',
                'bg-subtle': '#e6e9ed',
                surface: '#f8fbff',
                'surface-raised': '#fafdff',
                'surface-overlay': '#fafdff',
                'cover-placeholder': '#dee0e4',
                text: '#1a202a',
                'text-muted': '#56606f',
                'text-faint': '#828b99',
            },
        },
    ),
    'sumi and washi': schemeTheme(
        () => t`Sumi & Washi`,
        {
            accent: '#e0574a',
            onAccent: '#111111',
            secondary: '#c9a86a',
            tokens: {
                bg: '#141312',
                'bg-subtle': '#11100f',
                surface: '#191817',
                'surface-raised': '#1e1d1b',
                'surface-overlay': '#21201f',
                'cover-placeholder': '#1f1e1d',
                text: '#ece7df',
                'text-muted': '#a39d93',
                'text-faint': '#726c63',
            },
        },
        {
            accent: '#b3302a',
            onAccent: '#ffffff',
            secondary: '#7a6a3a',
            tokens: {
                bg: '#efebe3',
                'bg-subtle': '#e7e3db',
                surface: '#f9f5ed',
                'surface-raised': '#fbf7ef',
                'surface-overlay': '#fbf7ef',
                'cover-placeholder': '#dfdbd3',
                text: '#1c1915',
                'text-muted': '#5f5850',
                'text-faint': '#8a8278',
            },
        },
    ),
    sepia: schemeTheme(
        () => t`Sepia`,
        {
            accent: '#dba75c',
            onAccent: '#111111',
            secondary: '#7fb0c4',
            tokens: {
                bg: '#1b1713',
                'bg-subtle': '#181410',
                surface: '#201c18',
                'surface-raised': '#25211d',
                'surface-overlay': '#292520',
                'cover-placeholder': '#26221e',
                text: '#ebe1d3',
                'text-muted': '#a9997f',
                'text-faint': '#7a6c57',
            },
        },
        {
            accent: '#93601c',
            onAccent: '#ffffff',
            secondary: '#2e6a80',
            tokens: {
                bg: '#f3ebdd',
                'bg-subtle': '#ebe3d5',
                surface: '#fdf5e7',
                'surface-raised': '#fff7e9',
                'surface-overlay': '#fff7e9',
                'cover-placeholder': '#e2dbcd',
                text: '#3a2d20',
                'text-muted': '#6d5c48',
                'text-faint': '#958470',
            },
        },
    ),
    moss: schemeTheme(
        () => t`Moss`,
        {
            accent: '#93c46e',
            onAccent: '#111111',
            secondary: '#c4936e',
            tokens: {
                bg: '#131714',
                'bg-subtle': '#101411',
                surface: '#181c19',
                'surface-raised': '#1d211e',
                'surface-overlay': '#202521',
                'cover-placeholder': '#1e221f',
                text: '#e4ebe3',
                'text-muted': '#9aa699',
                'text-faint': '#6b776a',
            },
        },
        {
            accent: '#4a7a2b',
            onAccent: '#ffffff',
            secondary: '#8a5a2e',
            tokens: {
                bg: '#eff3ec',
                'bg-subtle': '#e7ebe4',
                surface: '#f9fdf6',
                'surface-raised': '#fbfff8',
                'surface-overlay': '#fbfff8',
                'cover-placeholder': '#dfe2dc',
                text: '#172016',
                'text-muted': '#55624f',
                'text-faint': '#828d7d',
            },
        },
    ),
    plum: schemeTheme(
        () => t`Plum`,
        {
            accent: '#c88ef2',
            onAccent: '#111111',
            secondary: '#8ef2c8',
            tokens: {
                bg: '#17121b',
                'bg-subtle': '#140f18',
                surface: '#1c1720',
                'surface-raised': '#211c25',
                'surface-overlay': '#251f29',
                'cover-placeholder': '#221d26',
                text: '#ede5f2',
                'text-muted': '#a698b0',
                'text-faint': '#76687f',
            },
        },
        {
            accent: '#8a3cbc',
            onAccent: '#ffffff',
            secondary: '#2a8a62',
            tokens: {
                bg: '#f6f1f8',
                'bg-subtle': '#eee9f0',
                surface: '#fffbff',
                'surface-raised': '#fffdff',
                'surface-overlay': '#fffdff',
                'cover-placeholder': '#e5e0e7',
                text: '#21162a',
                'text-muted': '#62526c',
                'text-faint': '#8e7f98',
            },
        },
    ),
    'sakura night': schemeTheme(
        () => t`Sakura Night`,
        {
            accent: '#f48fb1',
            onAccent: '#111111',
            secondary: '#8fd4f4',
            tokens: {
                bg: '#1a1417',
                'bg-subtle': '#171114',
                surface: '#1f191c',
                'surface-raised': '#241e21',
                'surface-overlay': '#282125',
                'cover-placeholder': '#251f22',
                text: '#f1e6ea',
                'text-muted': '#ad9aa2',
                'text-faint': '#7d6b73',
            },
        },
        {
            accent: '#b83a68',
            onAccent: '#ffffff',
            secondary: '#2a7aa0',
            tokens: {
                bg: '#fbf3f5',
                'bg-subtle': '#f3ebed',
                surface: '#ffffff',
                'surface-raised': '#ffffff',
                'surface-overlay': '#ffffff',
                'cover-placeholder': '#eae2e4',
                text: '#2a1820',
                'text-muted': '#6e5560',
                'text-faint': '#9a838d',
            },
        },
    ),

    // ---- the themes from before ----
    lavender: {
        isCustom: false,
        getName: () => t`Lavender`,
        muiTheme: {
            colorSchemes: {
                light: {
                    palette: {
                        primary: {
                            main: '#6D41C8',
                        },
                        secondary: {
                            main: '#9bc841',
                        },
                        background: {
                            paper: '#E4D5F8',
                            default: '#EDE2FF',
                        },
                    },
                },
                dark: {
                    palette: {
                        primary: {
                            main: '#a076fd',
                        },
                        secondary: {
                            main: '#d2fd76',
                        },
                        background: {
                            paper: '#1d193b',
                            default: '#111129',
                        },
                    },
                },
            },
        },
    },
    dune: {
        isCustom: false,
        getName: () => t`Dune`,
        muiTheme: {
            colorSchemes: {
                light: {
                    palette: {
                        primary: {
                            main: '#897869',
                        },
                        secondary: {
                            main: '#697a89',
                        },
                    },
                },
                dark: {
                    palette: {
                        primary: {
                            main: '#897869',
                        },
                        secondary: {
                            main: '#697a89',
                        },
                    },
                },
            },
        },
    },
    rosegold: {
        isCustom: false,
        getName: () => t`Rosegold`,
        muiTheme: {
            colorSchemes: {
                light: {
                    palette: {
                        primary: {
                            main: '#C07F7A',
                        },
                        secondary: {
                            main: '#7ABBC0',
                        },
                        background: {
                            paper: '#EAE1E0',
                            default: '#F3EFEE',
                        },
                    },
                },
                dark: {
                    palette: {
                        primary: {
                            main: '#E9A7A1',
                        },
                        secondary: {
                            main: '#A1E3E9',
                        },
                    },
                },
            },
        },
    },
    'forest dew': {
        isCustom: false,
        getName: () => t`Forest Dew`,
        muiTheme: {
            colorSchemes: {
                light: {
                    palette: {
                        primary: {
                            main: '#53a584',
                        },
                        secondary: {
                            main: '#a55374',
                        },
                    },
                },
                dark: {
                    palette: {
                        primary: {
                            main: '#53a584',
                        },
                        secondary: {
                            main: '#a55374',
                        },
                    },
                },
            },
        },
    },
    'montain sunset': {
        isCustom: false,
        getName: () => t`Mountain Sunset`,
        muiTheme: {
            colorSchemes: {
                light: {
                    palette: {
                        primary: {
                            main: '#974258',
                        },
                        secondary: {
                            main: '#429780',
                        },
                        background: {
                            paper: '#e5d6da',
                            default: '#f7f3f4',
                        },
                    },
                },
                dark: {
                    palette: {
                        primary: {
                            main: '#c55a77',
                        },
                        secondary: {
                            main: '#5ac5a8',
                        },
                    },
                },
            },
        },
    },
    crimson: {
        isCustom: false,
        getName: () => t`Crimson`,
        muiTheme: {
            colorSchemes: {
                light: {
                    palette: {
                        primary: {
                            main: '#DC143C',
                        },
                        secondary: {
                            main: '#14DCB4',
                        },
                    },
                },
                dark: {
                    palette: {
                        primary: {
                            main: '#DC143C',
                        },
                        secondary: {
                            main: '#14DCB4',
                        },
                    },
                },
            },
        },
    },
    'minty miracles': {
        isCustom: false,
        getName: () => t`Minty Miracles`,
        muiTheme: {
            colorSchemes: {
                light: {
                    palette: {
                        primary: {
                            main: '#00c56a',
                        },
                        secondary: {
                            main: '#c5005c',
                        },
                        background: {
                            paper: '#d6eae0',
                            default: '#e9f3ee',
                        },
                    },
                },
                dark: {
                    palette: {
                        primary: {
                            main: '#5CE6A1',
                        },
                        secondary: {
                            main: '#E65CA1',
                        },
                    },
                },
            },
        },
    },
    'orange juice': {
        isCustom: false,
        getName: () => t`Orange Juice`,
        muiTheme: {
            colorSchemes: {
                light: {
                    palette: {
                        primary: {
                            main: '#e74c00',
                        },
                        secondary: {
                            main: '#009ae7',
                        },
                        background: {
                            paper: '#ede3d3',
                            default: '#f5f0e8',
                        },
                    },
                },
                dark: {
                    palette: {
                        primary: {
                            main: '#ffb546',
                        },
                        secondary: {
                            main: '#4690ff',
                        },
                    },
                },
            },
        },
    },
    'bright pink': {
        isCustom: false,
        getName: () => t`Bright Pink`,
        muiTheme: {
            colorSchemes: {
                light: {
                    palette: {
                        primary: {
                            main: '#FF007F',
                        },
                        secondary: {
                            main: '#00FF80',
                        },
                    },
                },
                dark: {
                    palette: {
                        primary: {
                            main: '#FF007F',
                        },
                        secondary: {
                            main: '#00FF80',
                        },
                    },
                },
            },
        },
    },
    veronica: {
        isCustom: false,
        getName: () => t`Veronica`,
        muiTheme: {
            colorSchemes: {
                light: {
                    palette: {
                        primary: {
                            main: '#A020F0',
                        },
                        secondary: {
                            main: '#70F020',
                        },
                    },
                },
                dark: {
                    palette: {
                        primary: {
                            main: '#A020F0',
                        },
                        secondary: {
                            main: '#70F020',
                        },
                    },
                },
            },
        },
    },
    'tree frog green': {
        isCustom: false,
        getName: () => t`Tree Frog Green`,
        muiTheme: {
            colorSchemes: {
                light: {
                    palette: {
                        primary: {
                            main: '#4f9513',
                        },
                        secondary: {
                            main: '#581395',
                        },
                        background: {
                            paper: '#dde6d0',
                            default: '#edf1e6',
                        },
                    },
                },
                dark: {
                    palette: {
                        primary: {
                            main: '#8ace31',
                        },
                        secondary: {
                            main: '#7531CE',
                        },
                    },
                },
            },
        },
    },
    'ying and yang': {
        isCustom: false,
        getName: () => t`Ying & Yang`,
        muiTheme: {
            colorSchemes: {
                light: {
                    palette: {
                        primary: {
                            main: '#000',
                        },
                        secondary: {
                            main: '#fff',
                        },
                        background: {
                            paper: '#efefef',
                            default: '#fff',
                        },
                    },
                },
                dark: {
                    palette: {
                        primary: {
                            main: '#fff',
                        },
                        secondary: {
                            main: '#000',
                        },
                    },
                },
            },
        },
    },

    // for accessibility: pure black / white, strong accents and borders; last in the list
    'high contrast': schemeTheme(
        () => t`High Contrast`,
        {
            accent: '#ffd60a',
            onAccent: '#111111',
            secondary: '#5ac8ff',
            tokens: {
                bg: '#000000',
                'bg-subtle': '#000000',
                surface: '#0a0a0a',
                'surface-raised': '#141414',
                'surface-overlay': '#1a1a1a',
                'cover-placeholder': '#1a1a1a',
                text: '#ffffff',
                'text-muted': '#c8c8c8',
                'text-faint': '#a0a0a0',
                border: 'rgb(255 255 255 / 0.28)',
                'border-strong': 'rgb(255 255 255 / 0.5)',
            },
        },
        {
            accent: '#0038b8',
            onAccent: '#ffffff',
            secondary: '#8a2000',
            tokens: {
                bg: '#ffffff',
                'bg-subtle': '#f7f7f7',
                surface: '#ffffff',
                'surface-raised': '#ffffff',
                'surface-overlay': '#ffffff',
                'cover-placeholder': '#eeeeee',
                text: '#000000',
                'text-muted': '#333333',
                'text-faint': '#5c5c5c',
                border: 'rgb(0 0 0 / 0.3)',
                'border-strong': 'rgb(0 0 0 / 0.55)',
            },
        },
    ),
} as const satisfies Record<string, TBaseTheme>;
