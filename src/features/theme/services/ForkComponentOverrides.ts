/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { Components, Theme } from '@mui/material/styles';
import { alpha, keyframes } from '@mui/material/styles';

/*
 * MUI components drawn with the design tokens of the new UI (src/ui/theme/tokens.css), so the screens that still use
 * MUI (settings, reader overlays, dialogs) look like the rest. Colors are CSS variables: they follow light/dark, pure
 * black and the accent without rebuilding the theme. A user theme's own component overrides still win (deep-merged on
 * top in ThemeCreator).
 */

const EASE = 'var(--ease-out)';

const popIn = keyframes`
    from { opacity: 0; transform: translateY(6px) scale(0.98); }
    to { opacity: 1; transform: none; }
`;

/** kept for older callers; maps to the token shadows */
export const ELEVATION = {
    sm: 'var(--shadow-sm)',
    md: 'var(--shadow-md)',
    lg: 'var(--shadow-lg)',
    xl: 'var(--shadow-lg)',
} as const;

/** kept for older callers; no glow in the new design */
export const activeIconGlow = (_theme: Theme) => ({});

/** kept for older callers: the raised panel color */
export const darkPanelColor = (_theme: Theme, _lift = 0) => 'var(--surface-overlay)';

export const glassSurface = (color: string, opacity = 0.8, blur = 16) => ({
    backgroundColor: color.startsWith('var(')
        ? `color-mix(in oklab, ${color} ${opacity * 100}%, transparent)`
        : alpha(color, opacity),
    backdropFilter: `blur(${blur}px) saturate(160%)`,
    WebkitBackdropFilter: `blur(${blur}px) saturate(160%)`,
});

const overlaySurface = {
    backgroundColor: 'var(--surface-overlay)',
    backgroundImage: 'none',
    border: 'none',
    boxShadow: 'var(--shadow-lg)',
    color: 'var(--text)',
};

export const FORK_COMPONENT_OVERRIDES: Components<Theme> = {
    MuiPaper: {
        styleOverrides: {
            root: {
                backgroundImage: 'none',
                backgroundColor: 'var(--surface)',
                color: 'var(--text)',
            },
        },
    },
    MuiButtonBase: {
        defaultProps: {
            // the ripple reads as Material; the new UI presses instead
            disableRipple: true,
        },
    },
    MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: {
            root: {
                textTransform: 'none',
                borderRadius: 'var(--radius-md)',
                fontWeight: 500,
                letterSpacing: 0,
                boxShadow: 'none',
                transition: `background-color 120ms ${EASE}, border-color 120ms ${EASE}, color 120ms ${EASE}, transform 120ms ${EASE}`,
                '&:active': { transform: 'scale(0.97)' },
                '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: 2 },
            },
            contained: {
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
                '&:hover': {
                    backgroundColor: 'color-mix(in oklab, var(--accent) 88%, var(--text))',
                    boxShadow: 'none',
                },
            },
            outlined: {
                borderColor: 'var(--border-strong)',
                color: 'var(--text)',
                '&:hover': { borderColor: 'var(--border-strong)', backgroundColor: 'var(--surface-hover)' },
            },
            text: {
                color: 'var(--text-muted)',
                '&:hover': { backgroundColor: 'var(--surface-hover)', color: 'var(--text)' },
            },
        },
    },
    MuiIconButton: {
        styleOverrides: {
            root: {
                borderRadius: 'var(--radius-md)',
                transition: `background-color 120ms ${EASE}, color 120ms ${EASE}, transform 120ms ${EASE}`,
                '&:hover': { backgroundColor: 'var(--surface-hover)' },
                '&:active': { transform: 'scale(0.94)' },
                '&.Mui-focusVisible': { outline: '2px solid var(--accent)', outlineOffset: 1 },
            },
        },
    },
    MuiFab: {
        styleOverrides: {
            root: {
                boxShadow: 'var(--shadow-md)',
                textTransform: 'none',
                border: '1px solid var(--border-strong)',
                backgroundColor: 'var(--surface-overlay)',
                color: 'var(--text)',
                transition: `transform 150ms ${EASE}, background-color 150ms ${EASE}, opacity 250ms ${EASE}`,
                '&:hover': { backgroundColor: 'var(--surface-overlay)' },
                '&:active': { transform: 'scale(0.95)', boxShadow: 'var(--shadow-md)' },
            },
            primary: {
                border: 'none',
                backgroundColor: 'var(--accent)',
                color: 'var(--accent-contrast)',
                '&:hover': { backgroundColor: 'color-mix(in oklab, var(--accent) 88%, var(--text))' },
            },
        },
    },
    MuiChip: {
        styleOverrides: {
            root: {
                borderRadius: 'var(--radius-full)',
                fontWeight: 500,
                height: 28,
            },
            outlined: {
                borderColor: 'var(--border-strong)',
                color: 'var(--text-muted)',
            },
            filled: {
                backgroundColor: 'var(--surface-active)',
                color: 'var(--text)',
            },
            colorPrimary: {
                backgroundColor: 'var(--accent-soft)',
                color: 'var(--accent-text)',
            },
        },
    },
    MuiTabs: {
        styleOverrides: {
            root: {
                minHeight: 44,
                borderBottom: '1px solid var(--border)',
            },
            indicator: {
                height: 2,
                borderRadius: 2,
                backgroundColor: 'var(--accent)',
                transition: `all 250ms ${EASE}`,
            },
        },
    },
    MuiTab: {
        styleOverrides: {
            root: {
                minHeight: 44,
                textTransform: 'none',
                fontWeight: 500,
                fontSize: 'var(--text-md)',
                color: 'var(--text-muted)',
                '&.Mui-selected': { color: 'var(--text)' },
            },
        },
    },
    MuiCard: {
        styleOverrides: {
            root: {
                backgroundColor: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-lg)',
                boxShadow: 'none',
            },
        },
    },
    MuiCardActionArea: {
        styleOverrides: {
            root: {
                transition: `background-color 120ms ${EASE}`,
                '&:hover': { backgroundColor: 'var(--surface-hover)' },
            },
            focusHighlight: { display: 'none' },
        },
    },
    MuiOutlinedInput: {
        styleOverrides: {
            root: {
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--surface)',
                '& .MuiOutlinedInput-notchedOutline': { borderColor: 'var(--border-strong)' },
                '&:hover .MuiOutlinedInput-notchedOutline': {
                    borderColor: 'color-mix(in oklab, var(--border-strong) 100%, var(--text) 15%)',
                },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: 'var(--accent)', borderWidth: 1 },
            },
        },
    },
    MuiInputLabel: {
        styleOverrides: {
            root: { color: 'var(--text-muted)', '&.Mui-focused': { color: 'var(--accent-text)' } },
        },
    },
    // a compact switch: neutral track, accent when on, white thumb
    MuiSwitch: {
        styleOverrides: {
            root: { width: 52, height: 32, padding: 7 },
            switchBase: {
                padding: 9,
                '&.Mui-checked': {
                    transform: 'translateX(20px)',
                    color: '#fff',
                    '& + .MuiSwitch-track': { backgroundColor: 'var(--accent)', opacity: 1 },
                },
                '&:hover': { backgroundColor: 'transparent' },
            },
            thumb: { width: 14, height: 14, boxShadow: 'none', backgroundColor: '#fff' },
            track: {
                borderRadius: 9,
                backgroundColor: 'var(--border-strong)',
                opacity: 1,
                transition: `background-color 200ms ${EASE}`,
            },
        },
    },
    MuiCheckbox: {
        styleOverrides: {
            root: { color: 'var(--text-faint)', '&.Mui-checked': { color: 'var(--accent)' } },
        },
    },
    MuiRadio: {
        styleOverrides: {
            root: { color: 'var(--text-faint)', '&.Mui-checked': { color: 'var(--accent)' } },
        },
    },
    MuiSlider: {
        styleOverrides: {
            root: { color: 'var(--accent)', height: 4 },
            rail: { backgroundColor: 'var(--surface-active)', opacity: 1 },
            thumb: {
                width: 16,
                height: 16,
                backgroundColor: '#fff',
                boxShadow: 'var(--shadow-sm)',
                '&:hover, &.Mui-focusVisible': { boxShadow: '0 0 0 6px var(--accent-soft)' },
            },
        },
    },
    MuiList: {
        styleOverrides: {
            root: { paddingTop: 4, paddingBottom: 4 },
        },
    },
    // section titles in settings and lists: quiet, sentence case
    MuiListSubheader: {
        styleOverrides: {
            root: {
                backgroundColor: 'var(--bg)',
                color: 'var(--text-muted)',
                fontSize: 'var(--text-sm)',
                fontWeight: 600,
                lineHeight: '40px',
                letterSpacing: 0,
                textTransform: 'none',
                paddingTop: 12,
            },
        },
    },
    MuiListItemButton: {
        styleOverrides: {
            root: {
                borderRadius: 'var(--radius-md)',
                marginLeft: 8,
                marginRight: 8,
                transition: `background-color 120ms ${EASE}`,
                '&:hover': { backgroundColor: 'var(--surface-hover)' },
                '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: 'var(--accent-soft)' },
            },
        },
    },
    MuiListItemIcon: {
        styleOverrides: {
            root: { color: 'var(--text-muted)', minWidth: 40 },
        },
    },
    MuiListItemText: {
        styleOverrides: {
            primary: { fontWeight: 500 },
            secondary: { color: 'var(--text-muted)' },
        },
    },
    MuiDivider: {
        styleOverrides: {
            root: { borderColor: 'var(--border)' },
        },
    },
    MuiDialog: {
        styleOverrides: {
            paper: {
                ...overlaySurface,
                borderRadius: 'var(--radius-xl)',
                animation: `${popIn} 200ms ${EASE}`,
            },
        },
    },
    MuiBackdrop: {
        styleOverrides: {
            root: {
                backgroundColor: 'var(--scrim)',
                '&.MuiBackdrop-invisible': { backgroundColor: 'transparent' },
            },
        },
    },
    MuiDialogTitle: {
        styleOverrides: {
            root: { fontSize: 'var(--text-lg)', fontWeight: 600, letterSpacing: '-0.01em' },
        },
    },
    MuiDrawer: {
        styleOverrides: {
            paper: {
                ...overlaySurface,
                boxShadow: 'var(--shadow-lg)',
            },
        },
    },
    MuiPopover: {
        styleOverrides: {
            paper: {
                ...overlaySurface,
                borderRadius: 'var(--radius-lg)',
                animation: `${popIn} 160ms ${EASE}`,
            },
        },
    },
    MuiMenu: {
        styleOverrides: {
            list: { padding: 4 },
        },
    },
    MuiMenuItem: {
        styleOverrides: {
            root: {
                borderRadius: 'var(--radius-sm)',
                minHeight: 36,
                fontSize: 'var(--text-md)',
                '&:hover': { backgroundColor: 'var(--surface-hover)' },
                '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: 'var(--accent-soft)' },
            },
        },
    },
    MuiTooltip: {
        // a tooltip under the cursor on its way out kept itself open (interactive): close when the trigger is left
        defaultProps: { disableInteractive: true },
        styleOverrides: {
            tooltip: {
                backgroundColor: 'var(--text)',
                color: 'var(--bg)',
                fontSize: 'var(--text-xs)',
                fontWeight: 500,
                borderRadius: 'var(--radius-sm)',
                padding: '5px 8px',
            },
        },
    },
    MuiAppBar: {
        defaultProps: { elevation: 0 },
        styleOverrides: {
            root: {
                backgroundColor: 'var(--chrome-bg)',
                backgroundImage: 'none',
                color: 'var(--text)',
                backdropFilter: 'saturate(160%) blur(12px)',
                WebkitBackdropFilter: 'saturate(160%) blur(12px)',
                borderBottom: '1px solid var(--border)',
                boxShadow: 'none',
            },
        },
    },
    MuiAlert: {
        styleOverrides: {
            root: { borderRadius: 'var(--radius-md)' },
        },
    },
    MuiLinearProgress: {
        styleOverrides: {
            root: { borderRadius: 4, backgroundColor: 'var(--surface-active)' },
            bar: { borderRadius: 4, backgroundColor: 'var(--accent)' },
        },
    },
    MuiCircularProgress: {
        styleOverrides: {
            root: { color: 'var(--accent)' },
        },
    },
};
