/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useLingui } from '@lingui/react/macro';
import type { MessageDescriptor } from '@lingui/core';
import { msg } from '@lingui/core/macro';
import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    Check,
    LayoutGrid,
    List,
    Minus,
    MousePointerClick,
    SquareStack,
} from 'lucide-react';
import type { CategoryIdInfo } from '@/features/category/Category.types.ts';
import type { GqlMetaHolder } from '@/features/metadata/Metadata.types.ts';
import { createUpdateCategoryMetadata, useGetCategoryMetadata } from '@/features/category/services/CategoryMetadata.ts';
import type { LibraryOptions, LibrarySortMode } from '@/features/library/Library.types.ts';
import {
    createUpdateMetadataServerSettings,
    useMetadataServerSettings,
} from '@/features/settings/services/ServerSettingsMetadata.ts';
import { GridLayout } from '@/base/Base.types.ts';
import { makeToast } from '@/base/utils/Toast.ts';
import { getErrorMessage } from '@/lib/HelperFunctions.ts';
import {
    Button,
    cx,
    Menu,
    MenuContent,
    MenuLabel,
    MenuRadioGroup,
    MenuRadioItem,
    MenuSeparator,
    MenuTrigger,
    Segmented,
    Tooltip,
} from '@/ui/components/primitives.tsx';
import s from '@/ui/library/library.module.css';

type TriStateKey = 'hasUnreadChapters' | 'hasReadChapters' | 'hasDownloadedChapters' | 'hasBookmarkedChapters';

const FILTERS: { key: TriStateKey; label: MessageDescriptor }[] = [
    { key: 'hasUnreadChapters', label: msg`Unread` },
    { key: 'hasReadChapters', label: msg`Started` },
    { key: 'hasDownloadedChapters', label: msg`Downloaded` },
    { key: 'hasBookmarkedChapters', label: msg`Bookmarked` },
];

const SORT_MODES: { value: LibrarySortMode; label: MessageDescriptor }[] = [
    { value: 'alphabetically', label: msg`Title` },
    { value: 'lastRead', label: msg`Last read` },
    { value: 'latestFetchedChapter', label: msg`New chapters` },
    { value: 'latestUploadedChapter', label: msg`Latest upload` },
    { value: 'unreadChapters', label: msg`Unread chapters` },
    { value: 'totalChapters', label: msg`Total chapters` },
    { value: 'dateAdded', label: msg`Date added` },
    { value: 'random', label: msg`Random` },
];

type ChipState = 'off' | 'include' | 'exclude';

const chipStateOf = (value: boolean | null | undefined): ChipState => {
    if (value === true) {
        return 'include';
    }
    if (value === false) {
        return 'exclude';
    }
    return 'off';
};

/** off → only these → hide these → off */
const nextTriState = (value: boolean | null | undefined) => {
    if (value === true) {
        return false;
    }
    if (value === false) {
        return undefined;
    }
    return true;
};

export const LibraryFilterBar = ({ category }: { category: CategoryIdInfo & GqlMetaHolder }) => {
    const { t } = useLingui();
    const options = useGetCategoryMetadata(category);
    const update = createUpdateCategoryMetadata<keyof LibraryOptions>(category, (e) =>
        makeToast(t`Could not save the filter`, 'error', getErrorMessage(e)),
    );
    const {
        settings: { gridLayout },
    } = useMetadataServerSettings();
    const updateSetting = createUpdateMetadataServerSettings<'gridLayout'>((e) =>
        makeToast(t`Could not save the layout`, 'error', getErrorMessage(e)),
    );

    const sortBy = options.sortBy ?? 'alphabetically';
    const sortDesc = !!options.sortDesc;
    const sortLabel = SORT_MODES.find((mode) => mode.value === sortBy)?.label ?? SORT_MODES[0].label;
    const activeFilters = FILTERS.filter(({ key }) => options[key] != null);

    return (
        <div className={s.filterBar} role="toolbar" aria-label={t`Filter and sort`}>
            <div className={s.chips}>
                {FILTERS.map(({ key, label }) => {
                    const value = options[key];
                    const state = chipStateOf(value);
                    const name = t(label);
                    const copy: Record<ChipState, { aria: string; title: string; pressed: boolean | 'mixed' }> = {
                        off: { aria: name, title: t`Show only ${name}`, pressed: false },
                        include: { aria: t`${name}: only`, title: t`Hide ${name}`, pressed: true },
                        exclude: { aria: t`${name}: hidden`, title: t`Stop filtering by ${name}`, pressed: 'mixed' },
                    };
                    return (
                        <button
                            key={key}
                            type="button"
                            className={s.chip}
                            data-state={state}
                            aria-pressed={copy[state].pressed}
                            aria-label={copy[state].aria}
                            title={copy[state].title}
                            onClick={() => update(key, nextTriState(value))}
                        >
                            {state === 'include' && <Check aria-hidden />}
                            {state === 'exclude' && <Minus aria-hidden />}
                            {name}
                        </button>
                    );
                })}
                {activeFilters.length > 0 && (
                    <button
                        type="button"
                        className={s.clear}
                        onClick={() => activeFilters.forEach(({ key }) => update(key, undefined))}
                    >
                        {t`Clear`}
                    </button>
                )}
            </div>

            <div className={s.barEnd}>
                <Tooltip
                    content={t`Ctrl/⌘-click adds or removes one, Shift-click selects a range. On touch, long-press.`}
                >
                    <button type="button" className={s.selectHint}>
                        <MousePointerClick aria-hidden />
                        {t`Right-click to select`}
                    </button>
                </Tooltip>
                <Menu>
                    <MenuTrigger asChild>
                        <Button variant="ghost" size="sm" aria-label={t`Sort: ${t(sortLabel)}`}>
                            <ArrowUpDown aria-hidden />
                            <span className={s.hideOnPhone}>{t(sortLabel)}</span>
                        </Button>
                    </MenuTrigger>
                    <MenuContent>
                        <MenuLabel>{t`Sort by`}</MenuLabel>
                        <MenuRadioGroup
                            value={sortBy}
                            onValueChange={(value) => update('sortBy', value as LibrarySortMode)}
                        >
                            {SORT_MODES.map((mode) => (
                                <MenuRadioItem key={mode.value} value={mode.value}>
                                    {t(mode.label)}
                                </MenuRadioItem>
                            ))}
                        </MenuRadioGroup>
                        <MenuSeparator />
                        <MenuRadioGroup
                            value={sortDesc ? 'desc' : 'asc'}
                            onValueChange={(value) => update('sortDesc', value === 'desc')}
                        >
                            <MenuRadioItem value="asc" icon={<ArrowUp />}>
                                {t`Ascending`}
                            </MenuRadioItem>
                            <MenuRadioItem value="desc" icon={<ArrowDown />}>
                                {t`Descending`}
                            </MenuRadioItem>
                        </MenuRadioGroup>
                    </MenuContent>
                </Menu>
                <Segmented<string>
                    className={cx(s.layoutSwitch)}
                    label={t`Layout`}
                    value={String(gridLayout ?? GridLayout.Compact)}
                    onChange={(value) => updateSetting('gridLayout', Number(value) as GridLayout)}
                    options={[
                        {
                            value: String(GridLayout.Comfortable),
                            label: null,
                            icon: <LayoutGrid />,
                            ariaLabel: t`Grid`,
                        },
                        {
                            value: String(GridLayout.Compact),
                            label: null,
                            icon: <SquareStack />,
                            ariaLabel: t`Compact grid`,
                        },
                        { value: String(GridLayout.List), label: null, icon: <List />, ariaLabel: t`List` },
                    ]}
                />
            </div>
        </div>
    );
};
