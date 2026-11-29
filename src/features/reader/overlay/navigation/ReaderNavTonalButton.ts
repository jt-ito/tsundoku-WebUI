/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { SxProps, Theme } from '@mui/material/styles';

// a quiet secondary button: neutral surface, hairline border (the accent is kept for what is on)
export const TONAL_BUTTON_SX: SxProps<Theme> = {
    flex: 1,
    justifyContent: 'start',
    minHeight: 44,
    boxShadow: 'none',
    color: 'var(--text)',
    border: '1px solid var(--border)',
    borderRadius: 'var(--radius-lg)',
    backgroundColor: 'var(--surface-raised)',
    '& .MuiButton-startIcon': { color: 'var(--text-muted)' },
    '&:hover': { backgroundColor: 'var(--surface-hover)', borderColor: 'var(--border-strong)', boxShadow: 'none' },
};
