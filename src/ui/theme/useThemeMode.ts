/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useTheme } from '@mui/material/styles';
import { useAppThemeContext } from '@/features/theme/AppThemeContext.tsx';
import { ThemeMode } from '@/features/theme/AppTheme.types.ts';

/**
 * Light/dark toggle. Writes the same `themeMode` setting as Settings → Appearance, so it is stored per account on the
 * server and every device follows it.
 */
export const useThemeMode = () => {
    const theme = useTheme();
    const { themeMode, setThemeMode } = useAppThemeContext();
    const resolved = theme.palette.mode;

    return {
        /** the stored choice: light, dark or system */
        themeMode,
        /** what is on screen right now */
        resolved,
        setThemeMode,
        toggle: () => setThemeMode(resolved === 'dark' ? ThemeMode.LIGHT : ThemeMode.DARK),
    };
};
