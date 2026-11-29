/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { SxProps, Theme } from '@mui/material/styles';

/**
 * Lists of settings and options (the legacy settings pages): a centred column of quiet rows, in the look of the new
 * settings screen. Colors are the design tokens (src/ui/theme/tokens.css).
 */
export const CARD_LIST_SX: SxProps<Theme> = {
    maxWidth: 760,
    mx: 'auto',
    pt: 1,
    pb: 6,
    px: { xs: 0.5, sm: 2 },
    '& .MuiListItemButton-root, & .MuiListItem-root:not(.MuiListSubheader-root)': {
        margin: '1px 0',
        width: '100%',
        boxSizing: 'border-box',
        borderRadius: 'var(--radius-md)',
        backgroundColor: 'transparent',
        transition: 'background-color 120ms var(--ease-out)',
    },
    // clickable rows (links, dialog openers): the whole row is the target
    '& .MuiListItemButton-root': {
        minHeight: 52,
        padding: '8px 12px',
    },
    // a label next to an inline switch / select: only the control is interactive
    '& .MuiListItem-root:not(.MuiListItemButton-root):not(.MuiListSubheader-root)': {
        minHeight: 48,
        padding: '6px 12px',
    },
    '& .MuiListItemText-secondary': { fontSize: 'var(--text-sm)', lineHeight: 1.4 },
    '& .MuiListItemButton-root:hover, & .MuiListItem-root:not(.MuiListItemButton-root):not(.MuiListSubheader-root):hover':
        { backgroundColor: 'var(--surface-hover)' },
    '& .MuiListItemButton-root:active': { transform: 'scale(0.99)' },
    '& .MuiListItemIcon-root': { minWidth: 40, color: 'var(--text-muted)' },
    '& .MuiListItemIcon-root svg': { width: 20, height: 20 },
    '& .MuiListItemText-primary': { fontSize: 'var(--text-md)', fontWeight: 500 },
    '& .MuiListSubheader-root': { px: 1.5 },
};
