/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { memo, useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Virtuoso } from 'react-virtuoso';
import { StringParam, useQueryParam } from 'use-query-params';
import { fromEvent } from 'file-selector';
import { useWindowEvent } from '@mantine/hooks';
import { useLingui } from '@lingui/react/macro';
import { plural } from '@lingui/core/macro';
import { AlertTriangle, ArrowRightLeft, Blocks, Compass, Globe, Pin, PinOff, Plus, Settings2 } from 'lucide-react';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import type { GetSourcesListQuery } from '@/lib/graphql/generated/graphql.ts';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { SearchParam } from '@/base/Base.types.ts';
import { STABLE_EMPTY_ARRAY } from '@/base/Base.constants.ts';
import { DefaultLanguage, languageCodeToName } from '@/base/utils/Languages.ts';
import { makeToast } from '@/base/utils/Toast.ts';
import { getErrorMessage } from '@/lib/HelperFunctions.ts';
import { defaultPromiseErrorHandler } from '@/lib/DefaultPromiseErrorHandler.ts';
import { i18n } from '@/i18n';
import { useAppTitle } from '@/features/navigation-bar/hooks/useAppTitle.ts';
import { useAppAction } from '@/features/navigation-bar/hooks/useAppAction.ts';
import {
    createUpdateMetadataServerSettings,
    useMetadataServerSettings,
} from '@/features/settings/services/ServerSettingsMetadata.ts';
import { Sources as SourceService } from '@/features/source/services/Sources.ts';
import { SourceContentType } from '@/features/source/Source.types.ts';
import { SourceLanguageSelect } from '@/features/source/components/SourceLanguageSelect.tsx';
import { createUpdateSourceMetadata, useGetSourceMetadata } from '@/features/source/services/SourceMetadata.ts';
import { AppbarSearch } from '@/base/components/AppbarSearch.tsx';
import { LanguageSelect } from '@/base/components/inputs/LanguageSelect.tsx';
import { BrowseTab } from '@/features/browse/Browse.types.ts';
import { useExtensionUpdateCount } from '@/features/browse/extensions/hooks/useExtensionUpdateCount.ts';
import type { InstalledStates, TExtension } from '@/features/extension/Extensions.types.ts';
import { ExtensionAction, ExtensionGroupState, ExtensionState } from '@/features/extension/Extensions.types.ts';
import {
    filterExtensions,
    getInstalledState,
    getLanguagesFromExtensions,
    groupExtensionsByLanguage,
    isNsfw,
    isPinnedOrLastUsedSource,
    translateExtensionLanguage,
    updateExtension,
} from '@/features/extension/Extensions.utils.ts';
import {
    EXTENSION_ACTION_TO_FAILURE_TRANSLATION_MAP,
    EXTENSION_ACTION_TO_NEXT_ACTION_MAP,
    EXTENSION_ACTION_TO_STATE_MAP,
    INSTALLED_STATE_TO_TRANSLATION_MAP,
} from '@/features/extension/Extensions.constants.ts';
import { Migration } from '@/features/migration/screens/Migration.tsx';
import { CoverImage } from '@/ui/components/CoverImage.tsx';
import { Button, cx, EmptyState, IconButton, Pill, Segmented, Skeleton } from '@/ui/components/primitives.tsx';
import s from '@/ui/browse/browse.module.css';

type Source = GetSourcesListQuery['sources']['nodes'][number];
type Row<T> = { kind: 'header'; key: string; group: string } | { kind: 'item'; key: string; item: T; group: string };

const flatten = <T,>(groups: [string, T[]][], keyOf: (item: T) => string): Row<T>[] =>
    groups.flatMap(([group, items]) => [
        { kind: 'header' as const, key: `h-${group}`, group },
        ...items.map((item) => ({ kind: 'item' as const, key: `${group}-${keyOf(item)}`, item, group })),
    ]);

const ListSkeleton = () => (
    <div className={s.skeleton} aria-busy>
        {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} style={{ height: 56 }} />
        ))}
    </div>
);

/** languages, and the special groups (last used, pinned, installed, obsolete) */
const groupLabel = (group: string) => translateExtensionLanguage(group);

/* ---------------------------------------------------------------- sources */

const SourceRow = memo(
    ({ source, showLanguage, showStore }: { source: Source; showLanguage: boolean; showStore: boolean }) => {
        const { t } = useLingui();
        const { isPinned } = useGetSourceMetadata(source);
        const update = createUpdateSourceMetadata(source, (e) =>
            makeToast(t`Could not pin the source`, 'error', getErrorMessage(e)),
        );
        const name = SourceService.isLocalSource(source) ? t`Local source` : source.name;
        const browse = (contentType: SourceContentType) => ({
            to: AppRoutes.sources.children.browse.path(source.id),
            state: AppRoutes.sources.children.browse.state({ contentType, clearCache: true }),
        });
        const store = source.extension.extensionStore;

        return (
            <div className={s.row}>
                <Link {...browse(SourceContentType.POPULAR)} className={s.rowLink}>
                    <CoverImage
                        src={requestManager.getValidImgUrlFor(source.iconUrl)}
                        alt=""
                        aspect="1"
                        className={s.icon}
                    />
                    <span className={s.body}>
                        <span className={s.name}>{name}</span>
                        {(showLanguage || isNsfw(source.contentWarning) || (showStore && store)) && (
                            <span className={s.meta}>
                                {showLanguage && <span>{languageCodeToName(source.lang)}</span>}
                                {showStore && store && <span>{store.name}</span>}
                                {isNsfw(source.contentWarning) && <Pill tone="danger">18+</Pill>}
                            </span>
                        )}
                    </span>
                </Link>
                <span className={s.actions}>
                    {source.supportsLatest && (
                        <Button size="sm" variant="ghost" asChild>
                            <Link {...browse(SourceContentType.LATEST)}>{t`Latest`}</Link>
                        </Button>
                    )}
                    <IconButton
                        size="sm"
                        label={isPinned ? t`Unpin` : t`Pin to the top`}
                        className={cx(s.pin, isPinned && s.pinned)}
                        onClick={() => update('isPinned', !isPinned)}
                    >
                        {isPinned ? <PinOff /> : <Pin />}
                    </IconButton>
                </span>
            </div>
        );
    },
);

const SourcesList = () => {
    const { t } = useLingui();
    const navigate = useNavigate();
    const { languages: shownLanguages, setLanguages } = SourceService.useLanguages();
    const {
        settings: { showNsfw, lastUsedSourceId },
    } = useMetadataServerSettings();
    const { data, loading, error, refetch } = requestManager.useGetSourceList();
    const sources = data?.sources.nodes ?? STABLE_EMPTY_ARRAY;

    const filtered = useMemo(
        () =>
            SourceService.filter(sources, {
                isNsfw: showNsfw ? undefined : false,
                languages: shownLanguages,
                keepLocalSource: true,
                enabled: true,
            }),
        [sources, shownLanguages, showNsfw],
    );
    const forLanguageFilter = useMemo(
        () => SourceService.filter(sources, { isNsfw: showNsfw ? undefined : false, removeLocalSource: true }),
        [sources, showNsfw],
    );
    const languages = useMemo(
        () => SourceService.getLanguages(forLanguageFilter, { excludeLocalSource: true }),
        [forLanguageFilter],
    );
    const showStore = useMemo(() => SourceService.areFromMultipleStores(filtered), [filtered]);
    const rows = useMemo(() => {
        const lastUsed = SourceService.getLastUsedSource(lastUsedSourceId, filtered);
        const groups = Object.entries(SourceService.groupByLanguage(filtered, { withPinnedGroup: true }));
        return flatten<Source>(
            lastUsed ? [[DefaultLanguage.LAST_USED_SOURCE, [lastUsed]], ...groups] : groups,
            (source) => source.id,
        );
    }, [filtered, lastUsedSourceId]);

    useAppAction(
        <>
            <IconButton
                label={t`Search all sources`}
                onClick={() => navigate(AppRoutes.sources.children.searchAll.path())}
            >
                <Globe />
            </IconButton>
            <SourceLanguageSelect
                selectedLanguages={shownLanguages}
                setSelectedLanguages={setLanguages}
                languages={languages}
                sources={forLanguageFilter}
            />
        </>,
        [t, shownLanguages, languages, forLanguageFilter],
    );

    if (loading && !sources.length) {
        return <ListSkeleton />;
    }
    if (error) {
        return (
            <EmptyState
                icon={<AlertTriangle />}
                title={t`Could not load the sources`}
                actions={
                    <Button
                        variant="primary"
                        onClick={() => refetch().catch(defaultPromiseErrorHandler('Browse::sources'))}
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
            <EmptyState
                icon={<Compass />}
                title={t`No sources yet`}
                actions={
                    <Button variant="primary" asChild>
                        <Link to={`${AppRoutes.browse.path()}?${SearchParam.TAB}=${BrowseTab.EXTENSIONS}`}>
                            {t`Install extensions`}
                        </Link>
                    </Button>
                }
            >
                {t`Sources come from extensions. Install one for a site you read on.`}
            </EmptyState>
        );
    }

    return (
        <>
            <Link to={AppRoutes.sources.children.searchAll.path()} className={s.globalSearch}>
                <Globe aria-hidden />
                {t`Search all sources at once`}
            </Link>
            <Virtuoso
                useWindowScroll
                data={rows}
                increaseViewportBy={600}
                computeItemKey={(_, row) => row.key}
                itemContent={(_, row) =>
                    row.kind === 'header' ? (
                        <h2 className={s.group}>{groupLabel(row.group)}</h2>
                    ) : (
                        <SourceRow
                            source={row.item}
                            showLanguage={isPinnedOrLastUsedSource(row.group)}
                            showStore={showStore}
                        />
                    )
                }
            />
        </>
    );
};

/* ------------------------------------------------------------- extensions */

const BUSY_STATES: InstalledStates[] = [
    ExtensionState.UPDATING,
    ExtensionState.INSTALLING,
    ExtensionState.UNINSTALLING,
];

const ExtensionRow = memo(
    ({
        extension,
        onChanged,
        showStore,
        forcedState,
    }: {
        extension: TExtension;
        onChanged: () => void;
        showStore: boolean;
        forcedState?: ExtensionState;
    }) => {
        const { t } = useLingui();
        const { name, lang, versionName, isInstalled, hasUpdate, isObsolete, pkgName, iconUrl, contentWarning } =
            extension;
        const [localState, setLocalState] = useState<InstalledStates>(
            getInstalledState(isInstalled, isObsolete, hasUpdate),
        );
        const state = forcedState ?? localState;
        const isBusy = BUSY_STATES.includes(state);

        useEffect(() => {
            setLocalState(getInstalledState(isInstalled, isObsolete, hasUpdate));
        }, [isInstalled, isObsolete, hasUpdate]);

        const run = async (action: ExtensionAction) => {
            try {
                setLocalState(EXTENSION_ACTION_TO_STATE_MAP[action]);
                await updateExtension(pkgName, isObsolete, action);
                setLocalState(EXTENSION_ACTION_TO_NEXT_ACTION_MAP[action]);
                onChanged();
            } catch {
                setLocalState(getInstalledState(isInstalled, isObsolete, hasUpdate));
            }
        };

        const onAction = () => {
            const action = state === ExtensionState.OBSOLETE ? ExtensionAction.UNINSTALL : state;
            if (Object.values(ExtensionAction).includes(action as ExtensionAction)) {
                run(action as ExtensionAction).catch(defaultPromiseErrorHandler(`ExtensionRow(${action})`));
            }
        };

        // the main action is loud only when it matters: installing something new or updating
        const variant = (() => {
            if (state === ExtensionAction.UPDATE) {
                return 'primary' as const;
            }
            if (state === ExtensionAction.INSTALL) {
                return 'soft' as const;
            }
            return 'ghost' as const;
        })();

        const icon = (
            <CoverImage src={requestManager.getValidImgUrlFor(iconUrl)} alt="" aspect="1" className={s.icon} />
        );
        const body = (
            <span className={s.body}>
                <span className={s.name}>{name}</span>
                <span className={s.meta}>
                    {isInstalled && <span>{languageCodeToName(lang)}</span>}
                    <span className="tsu-num">{versionName}</span>
                    {showStore && extension.extensionStore && <span>{extension.extensionStore.name}</span>}
                    {isObsolete && <Pill tone="warning">{t`Obsolete`}</Pill>}
                    {isNsfw(contentWarning) && <Pill tone="danger">18+</Pill>}
                </span>
            </span>
        );

        return (
            <div className={s.row}>
                {isInstalled ? (
                    <Link to={AppRoutes.extension.children.info.path(pkgName)} className={s.rowLink}>
                        {icon}
                        {body}
                    </Link>
                ) : (
                    <div className={s.rowLink}>
                        {icon}
                        {body}
                    </div>
                )}
                <span className={s.actions}>
                    {isInstalled && (
                        <IconButton size="sm" label={t`Extension settings`} asChild>
                            <Link to={AppRoutes.extension.children.info.path(pkgName)}>
                                <Settings2 />
                            </Link>
                        </IconButton>
                    )}
                    <Button size="sm" variant={variant} disabled={isBusy} onClick={onAction} className={s.actionButton}>
                        {isBusy && <span className={s.spinner} aria-hidden />}
                        {t(INSTALLED_STATE_TO_TRANSLATION_MAP[state])}
                    </Button>
                </span>
            </div>
        );
    },
);

const ExtensionsList = () => {
    const { t } = useLingui();
    const [fetchExtensions, { data, loading, error }] = requestManager.useExtensionListFetch();
    const storesRequest = requestManager.useGetExtensionStores();
    const {
        settings: { browseLanguages, showNsfw },
    } = useMetadataServerSettings();
    const updateSetting = createUpdateMetadataServerSettings<'browseLanguages'>((e) =>
        makeToast(t`Could not save the languages`, 'error', getErrorMessage(e)),
    );
    const [query] = useQueryParam(SearchParam.QUERY, StringParam);
    const [updatingIds, setUpdatingIds] = useState<string[]>([]);
    const [refreshKey, setRefreshKey] = useState({});
    const onChanged = useCallback(() => setRefreshKey({}), []);

    useEffect(() => {
        fetchExtensions().catch(defaultPromiseErrorHandler('Browse::extensions'));
    }, [refreshKey]);

    const all = data?.fetchExtensions?.extensions ?? STABLE_EMPTY_ARRAY;
    const languages = useMemo(() => getLanguagesFromExtensions(all), [all]);
    const byLanguage = useMemo(
        () => filterExtensions(all, { selectedLanguages: browseLanguages, showNsfw }),
        [all, browseLanguages, showNsfw],
    );
    const searched = useMemo(() => filterExtensions(byLanguage, { query }), [byLanguage, query]);
    const groups = useMemo(() => groupExtensionsByLanguage(searched), [searched]);
    const rows = useMemo(() => flatten<TExtension>(groups, (extension) => extension.pkgName), [groups]);
    const names = useMemo(() => byLanguage.map((extension) => extension.name), [byLanguage]);
    const showStore = useMemo(
        () =>
            all.length > 1 &&
            all.some((extension) => extension.extensionStore?.indexUrl !== all[0].extensionStore?.indexUrl),
        [all],
    );

    const install = (file: File) => {
        if (!/\.(apk|jar)$/i.test(file.name)) {
            makeToast(t`Choose an .apk or .jar extension file`, 'error');
            return;
        }
        makeToast(t`Installing ${file.name}…`, 'info');
        requestManager
            .installExternalExtension(file)
            .response.then(() => {
                onChanged();
                makeToast(t`Extension installed`, 'success');
            })
            .catch((e) => makeToast(t`Could not install the extension`, 'error', getErrorMessage(e)));
    };
    const pickFile = () => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.apk,.jar';
        input.onchange = () => input.files?.[0] && install(input.files[0]);
        input.click();
    };

    // drop an .apk/.jar anywhere on the page to install it
    useWindowEvent('drop', async (e) => {
        e.preventDefault();
        const [file] = await fromEvent(e);
        if (file) {
            install(file as File);
        }
    });
    useWindowEvent('dragover', (e) => e.preventDefault());

    useAppAction(
        <>
            <AppbarSearch searchHistoryKey="extensions" suggestions={names} />
            <IconButton label={t`Install from a file`} onClick={pickFile}>
                <Plus />
            </IconButton>
            <LanguageSelect
                selectedLanguages={browseLanguages}
                setSelectedLanguages={(value: string[]) => updateSetting('browseLanguages', value)}
                languages={languages}
            />
        </>,
        [t, browseLanguages, languages, names],
    );

    if ((loading || storesRequest.loading) && !all.length) {
        return <ListSkeleton />;
    }
    const loadError = storesRequest.error ?? error;
    if (loadError) {
        return (
            <EmptyState
                icon={<AlertTriangle />}
                title={t`Could not load the extensions`}
                actions={
                    <Button
                        variant="primary"
                        onClick={() => {
                            storesRequest.refetch().catch(defaultPromiseErrorHandler('Browse::stores'));
                            fetchExtensions().catch(defaultPromiseErrorHandler('Browse::extensions'));
                        }}
                    >
                        {t`Try again`}
                    </Button>
                }
            >
                {getErrorMessage(loadError)}
            </EmptyState>
        );
    }
    if (!all.length && !storesRequest.data?.extensionStores.totalCount) {
        return (
            <EmptyState
                icon={<Blocks />}
                title={t`Add an extension store first`}
                actions={
                    <Button variant="primary" asChild>
                        <Link to={AppRoutes.settings.children.browse.children.extensionStores.path}>
                            {t`Add extension store`}
                        </Link>
                    </Button>
                }
            >
                {t`Extensions come from stores (repositories). Add the address of one to see what you can install.`}
            </EmptyState>
        );
    }

    const updateAll = (ids: string[]) => {
        setUpdatingIds(ids);
        requestManager
            .updateExtensions(ids, { update: true })
            .response.then(onChanged)
            .catch((e) =>
                makeToast(
                    /* lingui-extract-ignore */
                    i18n.t({
                        ...EXTENSION_ACTION_TO_FAILURE_TRANSLATION_MAP[ExtensionAction.UPDATE],
                        values: { count: ids.length },
                    }),
                    'error',
                    getErrorMessage(e),
                ),
            )
            .finally(() => setUpdatingIds([]));
    };

    return (
        <Virtuoso
            useWindowScroll
            data={rows}
            increaseViewportBy={600}
            computeItemKey={(_, row) => row.key}
            itemContent={(_, row) => {
                if (row.kind === 'header') {
                    const isUpdates = row.group === ExtensionGroupState.UPDATE_PENDING;
                    const ids = isUpdates
                        ? (groups.find(([group]) => group === row.group)?.[1] ?? []).map((ext) => ext.pkgName)
                        : [];
                    return (
                        <div className={s.groupRow}>
                            <h2 className={s.group}>
                                {isUpdates
                                    ? plural(ids.length, { one: '# update', other: '# updates' })
                                    : groupLabel(row.group)}
                            </h2>
                            {isUpdates && (
                                <Button
                                    size="sm"
                                    variant="primary"
                                    disabled={!!updatingIds.length}
                                    onClick={() => updateAll(ids)}
                                >
                                    {t`Update all`}
                                </Button>
                            )}
                        </div>
                    );
                }
                return (
                    <ExtensionRow
                        extension={row.item}
                        onChanged={onChanged}
                        showStore={showStore}
                        forcedState={updatingIds.includes(row.item.pkgName) ? ExtensionState.UPDATING : undefined}
                    />
                );
            }}
        />
    );
};

/* ----------------------------------------------------------------- screen */

type Tab = BrowseTab.SOURCES | BrowseTab.EXTENSIONS | BrowseTab.MIGRATE;

export function BrowseScreen() {
    const { t } = useLingui();
    const updates = useExtensionUpdateCount();
    const [tabParam, setTabParam] = useQueryParam(SearchParam.TAB, StringParam);
    const tab: Tab = [BrowseTab.EXTENSIONS, BrowseTab.MIGRATE].includes(tabParam as BrowseTab)
        ? (tabParam as Tab)
        : BrowseTab.SOURCES;

    useAppTitle(t`Browse`);

    return (
        <div className={s.page}>
            <div className={s.switch}>
                <Segmented<Tab>
                    label={t`Browse`}
                    value={tab}
                    onChange={(value) => setTabParam(value, 'replaceIn')}
                    options={[
                        { value: BrowseTab.SOURCES, label: t`Sources`, icon: <Compass /> },
                        {
                            value: BrowseTab.EXTENSIONS,
                            label: (
                                <>
                                    {t`Extensions`}
                                    {updates > 0 && (
                                        <Pill tone="accent" className="tsu-num">
                                            {updates}
                                        </Pill>
                                    )}
                                </>
                            ),
                            icon: <Blocks />,
                        },
                        { value: BrowseTab.MIGRATE, label: t`Migrate`, icon: <ArrowRightLeft /> },
                    ]}
                />
            </div>
            {tab === BrowseTab.SOURCES && <SourcesList />}
            {tab === BrowseTab.EXTENSIONS && <ExtensionsList />}
            {tab === BrowseTab.MIGRATE && <Migration />}
        </div>
    );
}
