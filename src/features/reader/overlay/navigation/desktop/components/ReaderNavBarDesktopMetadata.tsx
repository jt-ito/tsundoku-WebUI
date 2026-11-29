/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import Stack from '@mui/material/Stack';
import Link from '@mui/material/Link';

import { Link as RouterLink } from 'react-router-dom';
import { memo } from 'react';
import { CustomTooltip } from '@/base/components/CustomTooltip.tsx';
import { TypographyMaxLines } from '@/base/components/texts/TypographyMaxLines.tsx';
import { AppRoutes } from '@/base/AppRoute.constants.ts';

export const ReaderNavBarDesktopMetadata = memo(
    ({
        mangaId,
        mangaTitle,
        chapterTitle,
        scanlator,
    }: {
        mangaId: number;
        mangaTitle: string;
        chapterTitle: string;
        scanlator?: string | null;
    }) => (
        <Stack>
            <CustomTooltip title={mangaTitle} placement="right">
                <TypographyMaxLines
                    lines={3}
                    variant="h6"
                    component="h1"
                    sx={{ fontSize: 'var(--text-xl)', fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.2 }}
                >
                    <Link
                        component={RouterLink}
                        to={AppRoutes.manga.path(mangaId)}
                        sx={{ textDecoration: 'none', color: 'inherit' }}
                    >
                        {mangaTitle}
                    </Link>
                </TypographyMaxLines>
            </CustomTooltip>
            <CustomTooltip title={chapterTitle} placement="right">
                <TypographyMaxLines
                    lines={4}
                    variant="body1"
                    component="h2"
                    sx={{ mt: 0.5, color: 'var(--text-muted)', fontWeight: 500 }}
                >
                    {chapterTitle}
                </TypographyMaxLines>
            </CustomTooltip>
            {scanlator && (
                <CustomTooltip title={scanlator} placement="right">
                    <TypographyMaxLines lines={4} variant="body2" component="h3" sx={{ color: 'var(--text-faint)' }}>
                        {scanlator}
                    </TypographyMaxLines>
                </CustomTooltip>
            )}
        </Stack>
    ),
);
