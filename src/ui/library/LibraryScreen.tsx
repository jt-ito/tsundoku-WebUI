/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { CSSProperties } from 'react';
import { forwardRef, useCallback, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { GridComponents, VirtuosoGridHandle } from 'react-virtuoso';
import { VirtuosoGrid } from 'react-virtuoso';
import { NumberParam, StringParam, useQueryParam } from 'use-query-params';
import { useLingui } from '@lingui/react/macro';
import { plural } from '@lingui/core/macro';
import { AlertTriangle, Globe, LayoutGrid, SearchX } from 'lucide-react';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import type {
    GetCategoriesLibraryQuery,
    GetCategoriesLibraryQueryVariables,
    GetMangasCountQuery,
    GetMangasCountQueryVariables,
    MangaChapterStatFieldsFragment,
} from '@/lib/graphql/generated/graphql.ts';
import { GET_CATEGORIES_LIBRARY } from '@/lib/graphql/category/CategoryQuery.ts';
import { GET_MANGAS_COUNT } from '@/lib/graphql/manga/MangaQuery.ts';
import { MANGA_CHAPTER_STAT_FIELDS } from '@/lib/graphql/manga/MangaFragments.ts';
import { useMetadataServerSettings } from '@/features/settings/services/ServerSettingsMetadata.ts';
import { useGetVisibleLibraryMangas } from '@/features/library/hooks/useGetVisibleLibraryMangas.ts';
import { useLibraryCategoryFilter } from '@/features/library/hooks/useLibraryCategoryFilter.ts';
import { useSelectableCollection } from '@/base/collection/hooks/useSelectableCollection.ts';
import { SelectableCollectionSelectMode } from '@/base/collection/components/SelectableCollectionSelectMode.tsx';
import { SelectionFAB } from '@/base/collection/components/SelectionFAB.tsx';
import { MangaActionMenuItems } from '@/features/manga/components/MangaActionMenuItems.tsx';
import { LibraryToolbarMenu } from '@/features/library/components/LibraryToolbarMenu.tsx';
import { AppbarSearch } from '@/base/components/AppbarSearch.tsx';
import { UpdateChecker } from '@/features/updates/components/UpdateChecker.tsx';
import { SyncButton } from '@/features/sync/components/SyncButton.tsx';
import { useAppTitle } from '@/features/navigation-bar/hooks/useAppTitle.ts';
import { useAppAction } from '@/features/navigation-bar/hooks/useAppAction.ts';
import { useNavBarContext } from '@/features/navigation-bar/NavbarContext.tsx';
import { useHorizontalSwipe } from '@/base/hooks/useHorizontalSwipe.ts';
import { Mangas } from '@/features/manga/services/Mangas.ts';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { SearchParam, GridLayout } from '@/base/Base.types.ts';
import { STABLE_EMPTY_ARRAY } from '@/base/Base.constants.ts';
import type { MangaIdInfo } from '@/features/manga/Manga.types.ts';
import { defaultPromiseErrorHandler } from '@/lib/DefaultPromiseErrorHandler.ts';
import { Button, cx, EmptyState, Pill, Skeleton } from '@/ui/components/primitives.tsx';
import type { LibraryManga, TileSettings } from '@/ui/library/MangaTile.tsx';
import { MangaTile } from '@/ui/library/MangaTile.tsx';
import { LibraryFilterBar } from '@/ui/library/LibraryFilterBar.tsx';
import { ScrollButtons } from '@/ui/library/ScrollButtons.tsx';
import { LetterIndex } from '@/ui/library/LetterIndex.tsx';
import { MediaQuery } from '@/base/utils/MediaQuery.tsx';
import s from '@/ui/library/library.module.css';

type Category = GetCategoriesLibraryQuery['categories']['nodes'][number];

/* ------------------------------------------------------------------- tabs */

const CategoryTabs = ({
    tabs,
    activeId,
    onChange,
    getCount,
    showCount,
}: {
    tabs: Category[];
    activeId: number;
    onChange: (id: number) => void;
    getCount: (tab: Category) => number | string;
    showCount: boolean;
}) => {
    const { t } = useLingui();
    const listRef = useRef<HTMLDivElement>(null);

    const moveFocus = (event: React.KeyboardEvent, index: number) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
        if (!step) {
            return;
        }
        event.preventDefault();
        const next = tabs[(index + step + tabs.length) % tabs.length];
        onChange(next.id);
        listRef.current?.querySelector<HTMLButtonElement>(`[data-id="${next.id}"]`)?.focus();
    };

    return (
        <div
            ref={listRef}
            className={s.tabs}
            role="tablist"
            aria-label={t`Categories`}
            // the mouse wheel scrolls the tabs sideways without scrolling the page
            onWheel={(e) => {
                const list = e.currentTarget;
                if (e.deltaY && list.scrollWidth > list.clientWidth) {
                    list.scrollLeft += e.deltaY;
                }
            }}
        >
            {tabs.map((tab, index) => {
                const isActive = tab.id === activeId;
                return (
                    <button
                        key={tab.id}
                        data-id={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        tabIndex={isActive ? 0 : -1}
                        className={s.tab}
                        onClick={() => onChange(tab.id)}
                        onKeyDown={(e) => moveFocus(e, index)}
                        ref={(el) => {
                            if (isActive && el) {
                                el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                            }
                        }}
                    >
                        {tab.name}
                        {showCount && <span className={cx(s.tabCount, 'tsu-mono')}>{getCount(tab)}</span>}
                    </button>
                );
            })}
        </div>
    );
};

/* ------------------------------------------------------------------- grid */

const gridComponents = (layout: GridLayout, width: number): GridComponents => ({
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
        <div {...props} className={s.gridItem}>
            {children}
        </div>
    ),
});

const GridSkeleton = ({ layout, width }: { layout: GridLayout; width: number }) => (
    <div
        className={layout === GridLayout.List ? s.list : s.grid}
        style={{ '--tile-w': `${width}px` } as CSSProperties}
        aria-busy
        aria-label="Loading"
    >
        {Array.from({ length: 18 }, (_, i) =>
            layout === GridLayout.List ? (
                <Skeleton key={i} style={{ height: 64 }} />
            ) : (
                <div key={i}>
                    <Skeleton style={{ aspectRatio: '2 / 3' }} />
                    {layout === GridLayout.Comfortable && (
                        <Skeleton style={{ height: 12, width: '70%', marginTop: 10, borderRadius: 4 }} />
                    )}
                </div>
            ),
        )}
    </div>
);

/* ----------------------------------------------------------------- screen */

export function LibraryScreen() {
    const { t } = useLingui();
    const {
        settings: {
            showTabSize,
            swipeBetweenCategories,
            gridLayout,
            mangaGridItemWidth,
            showUnreadBadge,
            showDownloadBadge,
            showUnknownStatusBadge,
            showContinueReadingButton,
        },
    } = useMetadataServerSettings();

    /* ---- data: the same queries and hooks as the previous library screen ---- */

    const categoriesResponse = requestManager.useGetCategories<
        GetCategoriesLibraryQuery,
        GetCategoriesLibraryQueryVariables
    >(GET_CATEGORIES_LIBRARY);
    const tabs: Category[] =
        categoriesResponse.data?.categories.nodes.filter(
            // an empty Default tab stays hidden, unless the user brought it back after deleting it
            (category) =>
                category.id !== 0 ||
                category.mangas.totalCount ||
                category.meta.some((meta) => meta.key === 'default_category_restored'),
        ) ?? STABLE_EMPTY_ARRAY;

    const librarySizeResponse = requestManager.useGetMangas<GetMangasCountQuery, GetMangasCountQueryVariables>(
        GET_MANGAS_COUNT,
        { condition: { inLibrary: true } },
    );
    const librarySize = librarySizeResponse.data?.mangas.totalCount ?? 0;

    const [tabParam, setTabParam] = useQueryParam(SearchParam.TAB, NumberParam);
    const [query] = useQueryParam(SearchParam.QUERY, StringParam);
    const activeTab = tabs.find((tab) => tab.id === tabParam) ?? tabs[0];

    const categoryMangaResponse = requestManager.useGetCategoryMangas(activeTab?.id, { skip: !activeTab });
    const categoryFilter = useLibraryCategoryFilter(
        activeTab,
        categoryMangaResponse.data?.mangas.nodes ?? STABLE_EMPTY_ARRAY,
    );
    const mangaError = categoryMangaResponse.error ?? categoryFilter.error;
    const isMangaLoading = categoryMangaResponse.loading || categoryFilter.isLoading;

    const { visibleMangas, searchSuggestions, showFilteredOutMessage, filterKey, isSortedByTitle } =
        useGetVisibleLibraryMangas(categoryFilter.mangas, activeTab);
    const mangas = visibleMangas as LibraryManga[];

    const retry = useCallback(
        () => categoryMangaResponse.refetch().catch(defaultPromiseErrorHandler('LibraryScreen::refetch')),
        [categoryMangaResponse.refetch, activeTab],
    );

    /* ---- selection ---- */

    const mangaIds = useMemo(() => mangas.map((manga) => manga.id), [mangas]);
    const [isSelectMode, setIsSelectMode] = useState(false);
    const selection = useSelectableCollection<MangaIdInfo['id'], string>(mangas.length, {
        itemIds: mangaIds,
        currentKey: activeTab?.id.toString(),
        initialState: undefined,
    });
    const selectedIdSet = useMemo(() => new Set(selection.selectedItemIds), [selection.selectedItemIds]);
    const handleSelect = useCallback(
        (id: number, selected: boolean, options?: { selectRange?: boolean }) => {
            setIsSelectMode(!!(selection.selectedItemIds.length + (selected ? 1 : -1)));
            selection.handleSelection(id, selected, options);
        },
        [selection.handleSelection, selection.selectedItemIds.length],
    );
    const exitSelection = () => {
        setIsSelectMode(false);
        selection.clearSelection();
    };
    const selectedMangas = useMemo(
        () =>
            selection.selectedItemIds
                .map((id) =>
                    Mangas.getFromCache<MangaChapterStatFieldsFragment>(
                        id,
                        MANGA_CHAPTER_STAT_FIELDS,
                        'MANGA_CHAPTER_STAT_FIELDS',
                    ),
                )
                .filter((manga) => !!manga),
        [selection.selectedItemIds.length, mangas],
    );

    /* ---- top bar ---- */

    const isPhone = MediaQuery.useIsMobileWidth();
    const { isCollapsed, appBarHeight } = useNavBarContext();
    const showTabs = tabs.length > 1 && (isPhone || isCollapsed);
    const showCategoryInTitle = tabs.length > 1 && !showTabs && !!activeTab;
    useAppTitle(
        <span className={s.title}>
            {showCategoryInTitle ? (
                <>
                    <span className={s.titleParent}>{t`Library`}</span>
                    <span className={s.titleSep} aria-hidden>
                        /
                    </span>
                    {activeTab.name}
                </>
            ) : (
                t`Library`
            )}
            {showTabSize && !!librarySize && (
                <Pill tone="neutral" className="tsu-num">
                    {showCategoryInTitle ? activeTab.mangas.totalCount : librarySize}
                </Pill>
            )}
        </span>,
        t`Library`,
        [t, showTabSize, librarySize, showCategoryInTitle, activeTab?.name],
    );

    const suggestionTitles = useMemo(() => searchSuggestions.map((manga) => manga.title), [searchSuggestions]);
    useAppAction(
        <>
            {!isSelectMode && activeTab && (
                <>
                    <AppbarSearch searchHistoryKey="library" suggestions={suggestionTitles} liveSearch />
                    <LibraryToolbarMenu category={activeTab} mangas={mangas} />
                    <SyncButton />
                    <UpdateChecker
                        categoryId={activeTab.id}
                        categoryName={activeTab.name}
                        handleFinishedUpdate={retry}
                    />
                </>
            )}
            {!!mangas.length && (
                <SelectableCollectionSelectMode
                    isActive={isSelectMode}
                    areAllItemsSelected={selection.areAllItemsForKeySelected}
                    areNoItemsSelected={selection.areNoItemsForKeySelected}
                    onSelectAll={(selectAll) => selection.handleSelectAll(selectAll, [...new Set(mangaIds)])}
                    onModeChange={(checked) => {
                        setIsSelectMode(checked);
                        if (checked) {
                            selection.handleSelectAll(true, [...new Set(mangaIds)]);
                        } else {
                            tabs.forEach((tab) => selection.handleSelectAll(false, [], tab.id.toString()));
                        }
                    }}
                />
            )}
        </>,
        [
            isSelectMode,
            selection.areNoItemsForKeySelected,
            selection.areAllItemsForKeySelected,
            activeTab,
            mangas,
            suggestionTitles,
        ],
    );

    /* ---- tabs + swipe ---- */

    const moveTab = (step: number) => {
        const index = tabs.findIndex((tab) => tab.id === activeTab?.id);
        const target = tabs[index + step];
        if (target) {
            setTabParam(target.id);
        }
    };
    const swipeHandlers = useHorizontalSwipe({
        onSwipeLeft: () => moveTab(1),
        onSwipeRight: () => moveTab(-1),
        ignoreSelector: '[role="tablist"], [role="toolbar"], [role="dialog"]',
    });
    const getTabCount = (tab: Category) => {
        if (isMangaLoading || tab !== activeTab || mangas.length === tab.mangas.totalCount) {
            return tab.mangas.totalCount;
        }
        return `${mangas.length}/${tab.mangas.totalCount}`;
    };

    /* ---- grid ---- */

    const gridHandleRef = useRef<VirtuosoGridHandle>(null);
    const tileSettings: TileSettings = useMemo(
        () => ({
            layout: gridLayout,
            showUnreadBadge,
            showDownloadBadge,
            showStatusBadge: true,
            showUnknownStatusBadge,
            showContinueReadingButton,
        }),
        [gridLayout, showUnreadBadge, showDownloadBadge, showUnknownStatusBadge, showContinueReadingButton],
    );
    const components = useMemo(() => gridComponents(gridLayout, mangaGridItemWidth), [gridLayout, mangaGridItemWidth]);
    const titles = useMemo(() => mangas.map((manga) => manga.title), [mangas]);

    /* ---- states ---- */

    const loadError = categoriesResponse.error ?? librarySizeResponse.error;
    if (loadError) {
        return (
            <EmptyState
                icon={<AlertTriangle />}
                title={t`Could not load your library`}
                actions={
                    <Button
                        variant="primary"
                        onClick={() => {
                            categoriesResponse.refetch().catch(defaultPromiseErrorHandler('LibraryScreen::categories'));
                            librarySizeResponse.refetch().catch(defaultPromiseErrorHandler('LibraryScreen::size'));
                        }}
                    >
                        {t`Try again`}
                    </Button>
                }
            >
                {loadError.message}
            </EmptyState>
        );
    }

    // only before the first answer: a refetch (the server said the data changed) also reports loading, and swapping the
    // grid for the skeleton then would reload every cover and lose the scroll position
    if (
        (categoriesResponse.loading && !categoriesResponse.data) ||
        (librarySizeResponse.loading && !librarySizeResponse.data)
    ) {
        return (
            <div className={s.page}>
                <GridSkeleton layout={gridLayout} width={mangaGridItemWidth} />
            </div>
        );
    }

    if (!tabs.length || !activeTab) {
        return (
            <EmptyState
                icon={<LayoutGrid />}
                title={t`Your library is empty`}
                actions={
                    <Button variant="primary" asChild>
                        <Link to={AppRoutes.browse.path()}>{t`Browse sources`}</Link>
                    </Button>
                }
            >
                {t`Add series from a source and they show up here.`}
            </EmptyState>
        );
    }

    let content;
    if (isMangaLoading && !mangas.length) {
        content = <GridSkeleton layout={gridLayout} width={mangaGridItemWidth} />;
    } else if (mangaError) {
        content = (
            <EmptyState
                icon={<AlertTriangle />}
                title={t`Could not load this category`}
                actions={
                    <Button variant="primary" onClick={retry}>
                        {t`Try again`}
                    </Button>
                }
            >
                {mangaError.message}
            </EmptyState>
        );
    } else if (!mangas.length) {
        content = showFilteredOutMessage ? (
            <EmptyState
                icon={<SearchX />}
                title={query ? t`Nothing matches "${query}"` : t`No series match the filters`}
            >
                {query ? t`Try another title, or search all sources.` : t`Change the filters in the library options.`}
            </EmptyState>
        ) : (
            <EmptyState icon={<LayoutGrid />} title={t`This category is empty`}>
                {t`Move series here from their page or with selection in another category.`}
            </EmptyState>
        );
    } else {
        content = (
            <VirtuosoGrid
                // a new key when filters change avoids https://github.com/petyosi/react-virtuoso/issues/12
                key={`${filterKey}-${gridLayout}`}
                ref={gridHandleRef}
                useWindowScroll
                overscan={600}
                data={mangas}
                components={components}
                computeItemKey={(_, manga) => manga.id}
                itemContent={(_, manga: LibraryManga) => (
                    <MangaTile
                        manga={manga}
                        settings={tileSettings}
                        isSelected={selectedIdSet.has(manga.id)}
                        isSelectMode={isSelectMode}
                        onSelect={handleSelect}
                    />
                )}
            />
        );
    }

    return (
        <div className={s.page} {...(swipeBetweenCategories ? swipeHandlers : undefined)}>
            <div className={s.stickyBar} style={{ top: appBarHeight }}>
                {showTabs && (
                    <CategoryTabs
                        tabs={tabs}
                        activeId={activeTab.id}
                        onChange={setTabParam}
                        getCount={getTabCount}
                        showCount={showTabSize}
                    />
                )}
                {isSelectMode ? (
                    <div className={s.selectBar} role="status">
                        <span className={s.selectCount}>
                            {plural(selection.selectedItemIds.length, { one: '# selected', other: '# selected' })}
                        </span>
                        <span className={s.selectHelp}>
                            {t`Right-click or Ctrl/⌘-click to add or remove, Shift-click for a range. Actions are in the button at the bottom right.`}
                        </span>
                        <Button size="sm" variant="secondary" onClick={exitSelection}>
                            {t`Done`}
                        </Button>
                    </div>
                ) : (
                    <LibraryFilterBar category={activeTab} />
                )}
            </div>
            {!!query && (
                <Link to={AppRoutes.sources.children.searchAll.path(query)} className={s.globalSearch}>
                    <Globe aria-hidden />
                    <span>{t`Search all sources for "${query}"`}</span>
                </Link>
            )}
            <div className={s.content}>{content}</div>

            {isSelectMode && (
                <SelectionFAB title={plural(selection.selectedItemIds.length, { one: '# series', other: '# series' })}>
                    {(handleClose, setHideMenu) => (
                        <MangaActionMenuItems
                            selectedMangas={selectedMangas}
                            onClose={() => {
                                handleClose();
                                exitSelection();
                            }}
                            setHideMenu={setHideMenu}
                        />
                    )}
                </SelectionFAB>
            )}
            {!query && isSortedByTitle && !!mangas.length && (
                <LetterIndex titles={titles} gridHandleRef={gridHandleRef} topOffset={showTabs ? 96 : 52} />
            )}
            <ScrollButtons contentKey={filterKey + mangas.length} isRaised={isSelectMode} />
        </div>
    );
}
