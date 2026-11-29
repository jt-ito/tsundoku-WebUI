/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { MouseEvent } from 'react';
import { memo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useLingui } from '@lingui/react/macro';
import { Check, Download, Play } from 'lucide-react';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { Mangas } from '@/features/manga/services/Mangas.ts';
import { Chapters } from '@/features/chapter/services/Chapters.ts';
import { MANGA_STATUS_TO_COLOR, MANGA_STATUS_TO_TRANSLATION } from '@/features/manga/Manga.constants.ts';
import { MangaStatus } from '@/lib/graphql/generated/graphql-base.types.ts';
import { GridLayout } from '@/base/Base.types.ts';
import { usePress } from '@/base/hooks/usePress.ts';
import type { GetMangasLibraryQuery } from '@/lib/graphql/generated/graphql.ts';
import { CoverImage } from '@/ui/components/CoverImage.tsx';
import { cx, Pill } from '@/ui/components/primitives.tsx';
import s from '@/ui/library/library.module.css';

/** the objects useGetVisibleLibraryMangas returns are the ones the library query loaded */
export type LibraryManga = GetMangasLibraryQuery['mangas']['nodes'][number];

export type TileSettings = {
    layout: GridLayout;
    showUnreadBadge: boolean;
    showDownloadBadge: boolean;
    showStatusBadge: boolean;
    showUnknownStatusBadge: boolean;
    showContinueReadingButton: boolean;
};

const STATUS_TONE = {
    success: 'success',
    info: 'neutral',
    warning: 'warning',
    error: 'danger',
    default: 'neutral',
} as const;

type Props = {
    manga: LibraryManga;
    settings: TileSettings;
    isSelected: boolean;
    isSelectMode: boolean;
    onSelect: (id: number, selected: boolean, options?: { selectRange?: boolean }) => void;
};

export const MangaTile = memo(({ manga, settings, isSelected, isSelectMode, onSelect }: Props) => {
    const { t } = useLingui();
    const { id, title, unreadCount, downloadCount, status, firstUnreadChapter } = manga;
    const to = AppRoutes.manga.path(id);

    // tap opens the series; in selection mode it toggles. Ctrl/⌘-click toggles and Shift-click selects a range without
    // opening anything; long press / right click start selecting.
    const handlePress = useCallback(
        (event: MouseEvent | React.TouchEvent) => {
            const { ctrlKey, metaKey, shiftKey } = event as MouseEvent;
            if (!isSelectMode && !ctrlKey && !metaKey && !shiftKey) {
                return;
            }
            event.preventDefault();
            onSelect(id, shiftKey || !isSelected, { selectRange: shiftKey });
        },
        [isSelectMode, isSelected, id, onSelect],
    );
    const onContextMenu = useCallback(
        (event: MouseEvent) => {
            event.preventDefault();
            onSelect(id, event.shiftKey || !isSelected, { selectRange: event.shiftKey });
        },
        [id, isSelected, onSelect],
    );
    const press = usePress({
        onPress: handlePress,
        onLongPress: useCallback(
            (event: { preventDefault?: () => void }) => {
                event.preventDefault?.();
                onSelect(id, true);
            },
            [id, onSelect],
        ),
    });

    const showStatus =
        settings.showStatusBadge && !!status && (settings.showUnknownStatusBadge || status !== MangaStatus.Unknown);

    const badges = (
        <>
            {settings.showUnreadBadge && unreadCount > 0 && (
                <Pill tone="accent" mono title={t`${unreadCount} unread`}>
                    {unreadCount}
                </Pill>
            )}
            {settings.showDownloadBadge && downloadCount > 0 && (
                <Pill tone="onImage" mono title={t`${downloadCount} downloaded`}>
                    <Download aria-hidden />
                    {downloadCount}
                </Pill>
            )}
        </>
    );

    const continueButton = settings.showContinueReadingButton && firstUnreadChapter && !isSelectMode && (
        <Link
            to={`${to}/chapter/${firstUnreadChapter.sourceOrder}`}
            state={Chapters.getReaderOpenChapterLocationState(firstUnreadChapter)}
            className={s.continue}
            aria-label={t`Continue reading ${title}`}
            title={t`Continue reading`}
            onClick={(e) => e.stopPropagation()}
        >
            <Play aria-hidden />
        </Link>
    );

    const statusPill = showStatus && (
        <Pill tone={settings.layout === GridLayout.List ? STATUS_TONE[MANGA_STATUS_TO_COLOR[status]] : 'onImage'}>
            {t(MANGA_STATUS_TO_TRANSLATION[status])}
        </Pill>
    );

    if (settings.layout === GridLayout.List) {
        return (
            <Link
                to={to}
                className={cx(s.row, isSelected && s.selected)}
                aria-selected={isSelectMode ? isSelected : undefined}
                {...press}
                onContextMenu={onContextMenu}
            >
                <CoverImage src={Mangas.getThumbnailUrl(manga)} alt="" className={s.rowCover} />
                <span className={s.rowBody}>
                    <span className={s.rowTitle}>{title}</span>
                    <span className={s.rowMeta}>
                        {badges}
                        {statusPill}
                    </span>
                </span>
                {continueButton}
                {isSelected && (
                    <span className={s.check} aria-hidden>
                        <Check />
                    </span>
                )}
            </Link>
        );
    }

    const isCompact = settings.layout === GridLayout.Compact;

    return (
        <Link
            to={to}
            className={cx(s.tile, isCompact && s.compact, isSelected && s.selected)}
            aria-selected={isSelectMode ? isSelected : undefined}
            {...press}
            onContextMenu={onContextMenu}
        >
            <span className={s.coverWrap}>
                <CoverImage src={Mangas.getThumbnailUrl(manga)} alt="" />
                <span className={s.badges}>{badges}</span>
                {statusPill && <span className={s.status}>{statusPill}</span>}
                {continueButton}
                {isCompact && (
                    <span className={s.compactTitle} title={title}>
                        {title}
                    </span>
                )}
                {isSelected && (
                    <span className={s.check} aria-hidden>
                        <Check />
                    </span>
                )}
            </span>
            {!isCompact && (
                <span className={s.tileTitle} title={title}>
                    {title}
                </span>
            )}
        </Link>
    );
});
