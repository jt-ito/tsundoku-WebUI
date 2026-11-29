/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useLingui } from '@lingui/react/macro';
import { plural } from '@lingui/core/macro';
import { AlertTriangle, ArrowDown, ArrowRightLeft, ArrowUp, ArrowUpDown, ChevronRight } from 'lucide-react';
import { defaultPromiseErrorHandler } from '@/lib/DefaultPromiseErrorHandler.ts';
import { sortByToTranslation, sortOrderToTranslation } from '@/features/migration/Migration.constants.ts';
import { SortBy, SortOrder } from '@/features/migration/Migration.types.ts';
import type { TMigratableSource } from '@/features/migration/Migration.types.ts';
import {
    createUpdateMetadataServerSettings,
    useMetadataServerSettings,
} from '@/features/settings/services/ServerSettingsMetadata.ts';
import { makeToast } from '@/base/utils/Toast.ts';
import { getErrorMessage } from '@/lib/HelperFunctions.ts';
import { Sources } from '@/features/source/services/Sources';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { MigrationManager } from '@/features/migration/MigrationManager.ts';
import { ReactRouter } from '@/lib/react-router/ReactRouter.ts';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { translateExtensionLanguage } from '@/features/extension/Extensions.utils.ts';
import { CoverImage } from '@/ui/components/CoverImage.tsx';
import {
    Button,
    EmptyState,
    Menu,
    MenuContent,
    MenuLabel,
    MenuRadioGroup,
    MenuRadioItem,
    MenuSeparator,
    MenuTrigger,
    Pill,
    Skeleton,
} from '@/ui/components/primitives.tsx';
import s from '@/ui/browse/browse.module.css';

const selectSource = (source: TMigratableSource) => {
    MigrationManager.selectSources([source.id]);
    ReactRouter.navigate(AppRoutes.migrate.path);
};

/** the first step of a migration: pick the source whose series should move to another source */
export const MigrationSelectSource = () => {
    const { t } = useLingui();
    const {
        settings: { migrateSortSettings },
    } = useMetadataServerSettings();
    const updateSetting = createUpdateMetadataServerSettings<'migrateSortSettings'>((e) =>
        makeToast(t`Could not save the sort order`, 'error', getErrorMessage(e)),
    );
    const { sortBy, sortOrder } = migrateSortSettings;
    const {
        sources,
        request: { loading, error, refetch },
    } = Sources.useGetMigratableSources(migrateSortSettings);

    if (loading) {
        return (
            <div className={s.skeleton} aria-busy>
                {Array.from({ length: 4 }, (_, i) => (
                    <Skeleton key={i} style={{ height: 56 }} />
                ))}
            </div>
        );
    }
    if (error) {
        return (
            <EmptyState
                icon={<AlertTriangle />}
                title={t`Could not load your sources`}
                actions={
                    <Button
                        variant="primary"
                        onClick={() => refetch().catch(defaultPromiseErrorHandler('Migration::refetch'))}
                    >
                        {t`Try again`}
                    </Button>
                }
            >
                {getErrorMessage(error)}
            </EmptyState>
        );
    }
    if (!sources.length) {
        return (
            <EmptyState icon={<ArrowRightLeft />} title={t`Nothing to migrate`}>
                {t`Series in your library show up here by source, so you can move them to another source.`}
            </EmptyState>
        );
    }

    return (
        <>
            <div className={s.groupRow}>
                <p className={s.intro}>
                    {t`Move series from one source to another, keeping read chapters, categories and tracking. Pick the source to move away from.`}
                </p>
                <Menu>
                    <MenuTrigger asChild>
                        <Button size="sm" variant="ghost" aria-label={t`Sort: ${t(sortByToTranslation[sortBy])}`}>
                            <ArrowUpDown aria-hidden />
                            {sortBy === SortBy.MANGA_COUNT ? t`Series count` : t`Name`}
                        </Button>
                    </MenuTrigger>
                    <MenuContent>
                        <MenuLabel>{t`Sort by`}</MenuLabel>
                        <MenuRadioGroup
                            value={String(sortBy)}
                            onValueChange={(value) =>
                                updateSetting('migrateSortSettings', { sortBy: Number(value), sortOrder })
                            }
                        >
                            <MenuRadioItem value={String(SortBy.SOURCE_NAME)}>{t`Name`}</MenuRadioItem>
                            <MenuRadioItem value={String(SortBy.MANGA_COUNT)}>{t`Series count`}</MenuRadioItem>
                        </MenuRadioGroup>
                        <MenuSeparator />
                        <MenuRadioGroup
                            value={String(sortOrder)}
                            onValueChange={(value) =>
                                updateSetting('migrateSortSettings', { sortBy, sortOrder: Number(value) })
                            }
                        >
                            <MenuRadioItem value={String(SortOrder.ASC)} icon={<ArrowUp />}>
                                {t(sortOrderToTranslation[SortOrder.ASC])}
                            </MenuRadioItem>
                            <MenuRadioItem value={String(SortOrder.DESC)} icon={<ArrowDown />}>
                                {t(sortOrderToTranslation[SortOrder.DESC])}
                            </MenuRadioItem>
                        </MenuRadioGroup>
                    </MenuContent>
                </Menu>
            </div>
            <ul className={s.plainList}>
                {sources.map((source) => {
                    const name = Sources.isLocalSource(source) ? t`Local source` : source.name;
                    return (
                        <li key={source.id} className={s.row}>
                            <button type="button" className={s.rowButton} onClick={() => selectSource(source)}>
                                <CoverImage
                                    src={requestManager.getValidImgUrlFor(source.iconUrl)}
                                    alt=""
                                    aspect="1"
                                    className={s.icon}
                                />
                                <span className={s.body}>
                                    <span className={s.name}>{name}</span>
                                    <span className={s.meta}>
                                        <span>{translateExtensionLanguage(source.lang)}</span>
                                    </span>
                                </span>
                                <Pill tone="neutral" className="tsu-num" title={t`Series from this source`}>
                                    {plural(source.mangaCount, { one: '# series', other: '# series' })}
                                </Pill>
                                <ChevronRight className={s.chevron} aria-hidden />
                            </button>
                        </li>
                    );
                })}
            </ul>
        </>
    );
};
