/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { CSSProperties, ReactNode } from 'react';
import { forwardRef, memo, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { GridComponents } from 'react-virtuoso';
import { VirtuosoGrid } from 'react-virtuoso';
import { useLingui } from '@lingui/react/macro';
import { Heart, SearchX } from 'lucide-react';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { GridLayout } from '@/base/Base.types.ts';
import { usePress } from '@/base/hooks/usePress.ts';
import { Mangas } from '@/features/manga/services/Mangas.ts';
import { useManageMangaLibraryState } from '@/features/manga/hooks/useManageMangaLibraryState.tsx';
import { useMetadataServerSettings } from '@/features/settings/services/ServerSettingsMetadata.ts';
import type { MangaCardMode } from '@/features/manga/Manga.types.ts';
import { CoverImage } from '@/ui/components/CoverImage.tsx';
import { cx, EmptyState, Pill, Skeleton } from '@/ui/components/primitives.tsx';
import s from '@/ui/source/source.module.css';

export type SourceGridManga = {
    id: number;
    title: string;
    thumbnailUrl?: string | null;
    thumbnailUrlLastFetched?: string | null;
    inLibrary: boolean;
    sourceId: string;
    chapters?: { totalCount: number };
};

/**
 * A cover from a source. Tap opens the series; long press (or right click) adds it to / removes it from the library
 * right there, as before.
 */
const SourceTile = memo(
    ({ manga, layout, mode }: { manga: SourceGridManga; layout: GridLayout; mode: MangaCardMode }) => {
        const { t } = useLingui();
        const { updateLibraryState, isInLibrary } = useManageMangaLibraryState(manga, true);
        const press = usePress({
            onPress: () => {},
            onLongPress: useCallback(
                (event: { preventDefault?: () => void }) => {
                    event.preventDefault?.();
                    updateLibraryState();
                },
                [updateLibraryState],
            ),
        });
        const linkProps = {
            to: AppRoutes.manga.path(manga.id),
            state: Mangas.createLocationState(manga, mode),
            onContextMenu: (event: React.MouseEvent) => {
                event.preventDefault();
                updateLibraryState();
            },
            ...press,
        };
        const inLibraryBadge = isInLibrary && (
            <Pill tone="accent" className={s.inLibrary}>
                <Heart aria-hidden />
                {t`In library`}
            </Pill>
        );

        if (layout === GridLayout.List) {
            return (
                <Link {...linkProps} className={cx(s.row, isInLibrary && s.dimmed)}>
                    <CoverImage src={Mangas.getThumbnailUrl(manga)} alt="" className={s.rowCover} />
                    <span className={s.rowTitle}>{manga.title}</span>
                    {inLibraryBadge}
                </Link>
            );
        }
        const isCompact = layout === GridLayout.Compact;
        return (
            <Link {...linkProps} className={cx(s.tile, isCompact && s.compact, isInLibrary && s.dimmed)}>
                <span className={s.coverWrap}>
                    <CoverImage src={Mangas.getThumbnailUrl(manga)} alt="" />
                    {inLibraryBadge && <span className={s.badge}>{inLibraryBadge}</span>}
                    {isCompact && <span className={s.compactTitle}>{manga.title}</span>}
                </span>
                {!isCompact && <span className={s.title}>{manga.title}</span>}
            </Link>
        );
    },
);

const makeComponents = (layout: GridLayout, width: number): GridComponents => ({
    List: forwardRef(({ style, children, className, ...props }, ref) => (
        <div
            ref={ref}
            {...props}
            style={{ ...style, '--tile-w': `${width}px` } as CSSProperties}
            className={cx(className, layout === GridLayout.List ? s.list : s.grid)}
        >
            {children}
        </div>
    )),
    Item: ({ children, ...props }) => (
        <div {...props} className={s.item}>
            {children}
        </div>
    ),
});

const Skeletons = ({ layout, width, count }: { layout: GridLayout; width: number; count: number }) => (
    <div
        className={layout === GridLayout.List ? s.list : s.grid}
        style={{ '--tile-w': `${width}px` } as CSSProperties}
        aria-busy
    >
        {Array.from({ length: count }, (_, i) =>
            layout === GridLayout.List ? (
                <Skeleton key={i} style={{ height: 64 }} />
            ) : (
                <Skeleton key={i} style={{ aspectRatio: '2 / 3' }} />
            ),
        )}
    </div>
);

export const SourceGrid = ({
    mangas,
    hasNextPage,
    loadMore,
    isLoading,
    layout,
    mode = 'source',
    emptyTitle,
    emptyText,
}: {
    mangas: SourceGridManga[];
    hasNextPage: boolean;
    loadMore: () => void;
    isLoading: boolean;
    layout: GridLayout;
    mode?: MangaCardMode;
    emptyTitle: string;
    emptyText?: ReactNode;
}) => {
    const {
        settings: { mangaGridItemWidth },
    } = useMetadataServerSettings();
    const components = useMemo(() => makeComponents(layout, mangaGridItemWidth), [layout, mangaGridItemWidth]);

    if (!mangas.length) {
        if (isLoading) {
            return <Skeletons layout={layout} width={mangaGridItemWidth} count={18} />;
        }
        return (
            <EmptyState icon={<SearchX />} title={emptyTitle}>
                {emptyText}
            </EmptyState>
        );
    }

    return (
        <>
            <VirtuosoGrid
                useWindowScroll
                overscan={800}
                data={mangas}
                components={components}
                computeItemKey={(_, manga) => manga.id}
                endReached={() => hasNextPage && loadMore()}
                itemContent={(_, manga) => <SourceTile manga={manga} layout={layout} mode={mode} />}
            />
            {isLoading && (
                <div className={s.more}>
                    <Skeletons layout={layout} width={mangaGridItemWidth} count={6} />
                </div>
            )}
        </>
    );
};

/** a horizontal row of covers (global search: the first results of one source) */
export const SourceShelf = ({
    mangas,
    isLoading,
    mode = 'source',
    label,
}: {
    mangas: SourceGridManga[];
    isLoading: boolean;
    mode?: MangaCardMode;
    label: string;
}) => {
    if (isLoading && !mangas.length) {
        return (
            <div className={s.shelf} aria-busy aria-label={label}>
                {Array.from({ length: 6 }, (_, i) => (
                    <Skeleton key={i} className={s.shelfItem} style={{ aspectRatio: '2 / 3' }} />
                ))}
            </div>
        );
    }
    return (
        <ul className={s.shelf} aria-label={label}>
            {mangas.map((manga) => (
                <li key={manga.id} className={s.shelfItem}>
                    <SourceTile manga={manga} layout={GridLayout.Comfortable} mode={mode} />
                </li>
            ))}
        </ul>
    );
};
