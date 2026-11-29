/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import Stack from '@mui/material/Stack';
import Button from '@mui/material/Button';
import SettingsIcon from '@mui/icons-material/Settings';
import GridViewIcon from '@mui/icons-material/GridView';
import { memo, useState } from 'react';
import { useLingui } from '@lingui/react/macro';
import { TONAL_BUTTON_SX } from '@/features/reader/overlay/navigation/ReaderNavTonalButton.ts';
import { ReaderPageThumbnails } from '@/features/reader/overlay/navigation/components/ReaderPageThumbnails.tsx';
import { ReaderNavBarDesktopPageScale } from '@/features/reader/overlay/navigation/desktop/quick-settings/components/ReaderNavBarDesktopPageScale.tsx';
import { ReaderNavBarDesktopReadingMode } from '@/features/reader/overlay/navigation/desktop/quick-settings/components/ReaderNavBarDesktopReadingMode.tsx';
import { ReaderNavBarDesktopOffsetDoubleSpread } from '@/features/reader/overlay/navigation/desktop/quick-settings/components/ReaderNavBarDesktopOffsetDoubleSpread.tsx';
import { ReaderNavBarDesktopReadingDirection } from '@/features/reader/overlay/navigation/desktop/quick-settings/components/ReaderNavBarDesktopReadingDirection.tsx';
import type { ReaderNavBarDesktopProps } from '@/features/reader/overlay/ReaderOverlay.types.ts';
import { ReaderNavBarSide } from '@/features/reader/Reader.types.ts';
import { ReaderService } from '@/features/reader/services/ReaderService.ts';
import { ReaderNavBarDesktopAutoScroll } from '@/features/reader/auto-scroll/settings/quick-setting/ReaderNavBarDesktopAutoScroll.tsx';
import { useReaderSettingsStore } from '@/features/reader/stores/ReaderStore.ts';

const BaseReaderNavBarDesktopQuickSettings = ({ openSettings }: Pick<ReaderNavBarDesktopProps, 'openSettings'>) => {
    const { t } = useLingui();
    const [isThumbnailsOpen, setIsThumbnailsOpen] = useState(false);
    const {
        readingMode,
        shouldOffsetDoubleSpreads,
        pageScaleMode,
        shouldStretchPage,
        readingDirection,
        autoScroll,
        navBarSide,
    } = useReaderSettingsStore(
        'readingMode',
        'shouldOffsetDoubleSpreads',
        'pageScaleMode',
        'shouldStretchPage',
        'readingDirection',
        'autoScroll',
        'navBarSide',
    );

    return (
        <Stack sx={{ gap: 1 }}>
            <ReaderNavBarDesktopReadingMode
                readingMode={readingMode}
                setReadingMode={(value) => ReaderService.updateSetting('readingMode', value)}
                isDefaultable
                onDefault={() => ReaderService.deleteSetting('readingMode')}
            />
            <ReaderNavBarDesktopOffsetDoubleSpread
                readingMode={readingMode.value}
                shouldOffsetDoubleSpreads={shouldOffsetDoubleSpreads.value}
                setShouldOffsetDoubleSpreads={(value) => ReaderService.setOffsetDoubleSpreads(value)}
            />
            <ReaderNavBarDesktopPageScale
                pageScaleMode={pageScaleMode}
                shouldStretchPage={shouldStretchPage}
                updateSetting={ReaderService.updateSetting}
                isDefaultable
                onDefault={() => ReaderService.deleteSetting('pageScaleMode')}
            />
            <ReaderNavBarDesktopReadingDirection
                readingDirection={readingDirection}
                setReadingDirection={(value) => ReaderService.updateSetting('readingDirection', value)}
                isDefaultable
                onDefault={() => ReaderService.deleteSetting('readingDirection')}
            />
            <ReaderNavBarDesktopAutoScroll
                autoScroll={autoScroll}
                setAutoScroll={(...args) => ReaderService.updateSetting('autoScroll', ...args)}
            />
            <Stack sx={{ flexDirection: 'row', gap: 1, pt: 0.5 }}>
                <Button
                    onClick={() => setIsThumbnailsOpen(true)}
                    size="large"
                    sx={TONAL_BUTTON_SX}
                    startIcon={<GridViewIcon />}
                >
                    {t`Pages`}
                </Button>
                <Button onClick={() => openSettings()} size="large" sx={TONAL_BUTTON_SX} startIcon={<SettingsIcon />}>
                    {t`Settings`}
                </Button>
            </Stack>
            <ReaderPageThumbnails
                open={isThumbnailsOpen}
                onClose={() => setIsThumbnailsOpen(false)}
                // the other side than the settings panel
                anchor={navBarSide === ReaderNavBarSide.RIGHT ? 'left' : 'right'}
            />
        </Stack>
    );
};

export const ReaderNavBarDesktopQuickSettings = memo(BaseReaderNavBarDesktopQuickSettings);
