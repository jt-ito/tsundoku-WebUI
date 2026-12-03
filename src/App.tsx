/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import CssBaseline from '@mui/material/CssBaseline';
import type { PropsWithChildren, ReactNode } from 'react';
import React, { useEffect, useLayoutEffect, useState } from 'react';
import { Navigate, Outlet, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { loadErrorMessages, loadDevMessages } from '@apollo/client/dev';
import { loadable } from 'react-lazily/loadable';
import Box from '@mui/material/Box';
import { AwaitableComponent } from 'awaitable-component';
import { WebViewModal } from '@/features/webview/components/WebViewModal.tsx';
import { AppContext } from '@/base/contexts/AppContext.tsx';
import { AppShell } from '@/ui/shell/AppShell.tsx';
import { ThemeBridge } from '@/ui/theme/ThemeBridge.tsx';
import { TooltipProvider } from '@/ui/components/primitives.tsx';
import { CommandPaletteProvider } from '@/ui/shell/CommandPalette.tsx';
import { ACTIVITY_PATH, HOME_PATH } from '@/ui/shell/navItems.tsx';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { WebUIUpdateChecker } from '@/features/app-updates/components/WebUIUpdateChecker.tsx';
import { ServerUpdateChecker } from '@/features/app-updates/components/ServerUpdateChecker.tsx';
import { lazyLoadFallback } from '@/base/utils/LazyLoad.tsx';
import { ErrorBoundary } from '@/base/components/feedback/ErrorBoundary.tsx';
import { useNavBarContext } from '@/features/navigation-bar/NavbarContext.tsx';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { MediaQuery } from '@/base/utils/MediaQuery.tsx';
import { BrowseTab } from '@/features/browse/Browse.types.ts';
import { LoginPage } from '@/features/authentication/screens/LoginPage.tsx';
import { AuthGuard } from '@/features/authentication/components/AuthGuard.tsx';
import { SearchParam } from '@/base/Base.types.ts';
import { defaultPromiseErrorHandler } from '@/lib/DefaultPromiseErrorHandler.ts';
import { ReactRouter } from '@/lib/react-router/ReactRouter.ts';
import { AuthManager } from '@/features/authentication/AuthManager.ts';
import { ImageProcessingType } from '@/features/settings/Settings.types.ts';
import { MigrationFABIndicator } from '@/features/migration/components/MigrationFABIndicator.tsx';
import { MigrationManager } from '@/features/migration/MigrationManager.ts';
import { useReloadOnNewVersion } from '@/lib/utils/ReloadOnNewVersion.ts';
import { PullToRefresh } from '@/base/components/PullToRefresh.tsx';
import { usePinchZoomOnlyInReader } from '@/lib/utils/PinchZoom.ts';
import { useBlurInputOnScroll } from '@/lib/utils/BlurInputOnScroll.ts';
import { SplashScreen } from '@/ui/components/SplashScreen.tsx';
import { OfflineBanner } from '@/features/offline/components/OfflineBanner.tsx';
import { OfflineProgressSync } from '@/features/offline/OfflineProgressSync.ts';
import { d } from 'koration';
import { OffsetContainer } from '@/base/OffsetComponent.tsx';
import { useLibraryShareEvents } from '@/features/library/hooks/useLibraryShareEvents.ts';

const { Downloads } = loadable(() => import('@/features/downloads/screens/Downloads.tsx'), lazyLoadFallback);
const { LibraryScreen: Library } = loadable(() => import('@/ui/library/LibraryScreen.tsx'), lazyLoadFallback);
const { HomeScreen } = loadable(() => import('@/ui/home/HomeScreen.tsx'), lazyLoadFallback);
const { SeriesScreen } = loadable(() => import('@/ui/series/SeriesScreen.tsx'), lazyLoadFallback);
const { ActivityScreen } = loadable(() => import('@/ui/activity/ActivityScreen.tsx'), lazyLoadFallback);
const { BrowseScreen } = loadable(() => import('@/ui/browse/BrowseScreen.tsx'), lazyLoadFallback);
const { SettingsScreen } = loadable(() => import('@/ui/settings/SettingsScreen.tsx'), lazyLoadFallback);
const { SearchAll } = loadable(() => import('@/features/global-search/screens/SearchAll.tsx'), lazyLoadFallback);
const { MigrationManualSearch } = loadable(
    () => import('@/features/migration/screens/MigrationManualSearch.tsx'),
    lazyLoadFallback,
);
const { About } = loadable(() => import('@/features/settings/screens/About.tsx'), lazyLoadFallback);
const { Backup } = loadable(() => import('@/features/backup/screens/Backup.tsx'), lazyLoadFallback);
const { CategorySettings } = loadable(
    () => import('@/features/category/screens/CategorySettings.tsx'),
    lazyLoadFallback,
);
const { SourceConfigure } = loadable(
    () => import('@/features/source/configuration/screens/SourceConfigure.tsx'),
    lazyLoadFallback,
);
const { SourceMangas } = loadable(() => import('@/features/source/browse/screens/SourceMangas.tsx'), lazyLoadFallback);
const { ExtensionInfo } = loadable(
    () => import('@/features/extension/info/screens/ExtensionInfo.tsx'),
    lazyLoadFallback,
);
const { LibrarySettings } = loadable(() => import('@/features/library/screens/LibrarySettings.tsx'), lazyLoadFallback);
const { DownloadSettings } = loadable(
    () => import('@/features/downloads/screens/DownloadSettings.tsx'),
    lazyLoadFallback,
);
const { ImagesSettings } = loadable(() => import('@/features/settings/screens/ImagesSettings.tsx'), lazyLoadFallback);
const { ImageProcessingSetting } = loadable(
    () => import('@/features/settings/screens/ImageProcessingSetting.tsx'),
    lazyLoadFallback,
);
const { ServerSettings } = loadable(() => import('@/features/settings/screens/ServerSettings.tsx'), lazyLoadFallback);
const { BrowseSettings } = loadable(() => import('@/features/browse/screens/BrowseSettings.tsx'), lazyLoadFallback);
const { WebUISettings } = loadable(() => import('@/features/settings/screens/WebUISettings.tsx'), lazyLoadFallback);
const { Migration } = loadable(() => import('@/features/migration/screens/Migration.tsx'), lazyLoadFallback);
const { DeviceSetting } = loadable(() => import('@/features/device/screens/DeviceSetting.tsx'), lazyLoadFallback);
const { OfflineStorageSettings } = loadable(
    () => import('@/features/offline/screens/OfflineStorageSettings.tsx'),
    lazyLoadFallback,
);
const { TrackingSettings } = loadable(
    () => import('@/features/tracker/screens/TrackingSettings.tsx'),
    lazyLoadFallback,
);
const { TrackerOAuthLogin } = loadable(
    () => import('@/features/tracker/screens/TrackerOAuthLogin.tsx'),
    lazyLoadFallback,
);
const { LibraryDuplicates } = loadable(
    () => import('@/features/library/screens/LibraryDuplicates.tsx'),
    lazyLoadFallback,
);
const { LibraryShare } = loadable(() => import('@/features/library/screens/LibraryShare.tsx'), lazyLoadFallback);
const { Appearance } = loadable(() => import('@/features/settings/screens/Appearance.tsx'), lazyLoadFallback);
const { GlobalReaderSettings } = loadable(
    () => import('@/features/reader/settings/screens/GlobalReaderSettings.tsx'),
    lazyLoadFallback,
);
const { More } = loadable(() => import('@/features/settings/screens/More.tsx'), lazyLoadFallback);
const { Reader } = loadable(() => import('@/features/reader/screens/Reader.tsx'), lazyLoadFallback);
const { HistorySettings } = loadable(() => import('@/features/history/screens/HistorySettings.tsx'), lazyLoadFallback);
const { ExtensionStores } = loadable(
    () => import('@/features/extension/store/screens/ExtensionStores.tsx'),
    lazyLoadFallback,
);

if (import.meta.env.DEV) {
    // Adds messages only in a dev environment
    loadDevMessages();
    loadErrorMessages();
}

const ScrollToTop = () => {
    const { pathname } = useLocation();

    useLayoutEffect(() => {
        window.scrollTo(0, 0);
    }, [pathname]);

    return null;
};

const InitializeGuard = ({ children }: PropsWithChildren) => {
    const [isInitialized, setIsInitialized] = useState(false);

    useEffect(() => {
        type RequestConfig = [string, () => Promise<unknown>][];
        type InFlightRequest = [string, Promise<unknown>];

        const initialRequests: RequestConfig = [
            ['globalMeta', () => requestManager.getGlobalMeta().response],
            ['serverSettings', () => requestManager.getServerSettings().response],
        ];

        const executeRequests = async (requests: RequestConfig, timeout: number = d(5).seconds.inWholeMilliseconds) => {
            const runningRequests = requests.map(([key, fn]) => [key, fn()] satisfies InFlightRequest);

            const failedRequests = runningRequests.filter(async ([_, request]) => {
                try {
                    await request;

                    return false;
                } catch (e) {
                    return true;
                }
            });

            if (failedRequests.length) {
                await new Promise((resolve) => {
                    setTimeout(resolve, timeout);
                });

                return executeRequests(
                    requests.filter(([key]) => !failedRequests.some(([k]) => k === key)),
                    (timeout * 1.5) % d(2).minutes.inWholeMilliseconds,
                );
            }
        };

        executeRequests(initialRequests).catch(defaultPromiseErrorHandler('InitializeGuard'));

        setIsInitialized(true);
    }, []);

    if (isInitialized) {
        return children;
    }

    return <SplashScreen />;
};

const InitialBackgroundRequests = () => {
    // Load the full download status once on startup to fill the cache
    requestManager.useGetDownloadStatus({ nextFetchPolicy: 'standby' });

    const [fetchExtensionList] = requestManager.useExtensionListFetch();

    useEffect(() => {
        // Fetch extension list on startup to show up-to-date number of available extension updates in the navigation bar
        // without having to open the extensions page.
        fetchExtensionList().catch(defaultPromiseErrorHandler('App::InitialBackgroundRequests: extension list'));

        // send the reading progress that was made without the server, now and whenever it can be reached again
        OfflineProgressSync.start();
    }, []);

    return null;
};

/**
 * Creates permanent subscriptions to always have the latest data.
 *
 * E.g. in case a view is open, which does not subscribe to the download updates, finished downloads are never received
 * and thus, data of existing chapters/mangas in the cache get outdated
 */
const EXTENSION_REFRESH_MIN_INTERVAL_MS = 30_000;

const BackgroundSubscriptions = () => {
    const { isAuthRequired, accessToken } = AuthManager.useSession();

    const skipConnection = isAuthRequired === null || (isAuthRequired && !accessToken);

    requestManager.useDownloadSubscription({ skip: skipConnection });
    requestManager.useUpdaterSubscription({ skip: skipConnection });
    requestManager.useWebUIUpdateSubscription({ skip: skipConnection });
    requestManager.useExtensionsChangedSubscription({ skip: skipConnection });
    requestManager.useDataChangedSubscription({ skip: skipConnection });
    useLibraryShareEvents(skipConnection);

    // A safety net for the subscription (a phone drops its connection while the page is in the background): ask for the
    // extension list again when the page is shown again, at most every 30 seconds. Nothing is asked while it is hidden.
    useEffect(() => {
        if (skipConnection) {
            return () => {};
        }

        let lastRefresh = 0;
        const refresh = () => {
            if (
                document.visibilityState !== 'visible' ||
                Date.now() - lastRefresh < EXTENSION_REFRESH_MIN_INTERVAL_MS
            ) {
                return;
            }
            lastRefresh = Date.now();
            requestManager.refreshLibraryShares().catch(() => {});
            requestManager.refreshExtensionList();
        };

        document.addEventListener('visibilitychange', refresh);
        window.addEventListener('focus', refresh);

        return () => {
            document.removeEventListener('visibilitychange', refresh);
            window.removeEventListener('focus', refresh);
        };
    }, [skipConnection]);
    requestManager.useSyncSubscription({ skip: skipConnection });

    return null;
};

const ReactRouterSetter = () => {
    const navigate = useNavigate();

    useEffect(() => {
        ReactRouter.setNavigateFn(navigate);
    }, []);

    return null;
};

const PinchZoomGuard = () => {
    usePinchZoomOnlyInReader();
    useBlurInputOnScroll();

    return null;
};

const ReloadOnNewVersion = () => {
    useReloadOnNewVersion();

    return null;
};

const ResumeMigration = () => {
    useEffect(() => {
        if (!MigrationManager.isActive()) {
            navigator.locks
                ?.request('migration-executor', async () => {
                    const resumed = await MigrationManager.resume();
                    if (resumed) {
                        await MigrationManager.awaitCompletion();
                    }
                })
                .catch(defaultPromiseErrorHandler('ResumeMigration'));
        }
    }, []);

    return null;
};

const PrivateRoutes = () => {
    const isAuthenticated = AuthManager.useIsAuthenticated();

    if (!isAuthenticated) {
        return (
            <Navigate
                to={{
                    pathname: AppRoutes.authentication.children.login.path,
                    search: `${SearchParam.REDIRECT}=${window.location.pathname}`,
                }}
                replace
            />
        );
    }

    return <Outlet />;
};

const MainApp = () => {
    const { navBarWidth, appBarHeight, bottomBarHeight } = useNavBarContext();
    const isMobileWidth = MediaQuery.useIsMobileWidth();

    return (
        <Box
            id="appMainContainer"
            component="main"
            sx={{
                minHeight: `calc(100vh - ${appBarHeight + bottomBarHeight}px - env(safe-area-inset-bottom))`,
                // 100vh is the tallest the screen gets (browser toolbars hidden) so on phones the page could always be
                // scrolled a bit, which left the top of every page under the app bar
                '@supports (height: 100dvh)': {
                    minHeight: `calc(100dvh - ${appBarHeight + bottomBarHeight}px - env(safe-area-inset-bottom))`,
                },
                width: `calc(100vw - (100vw - 100%) - ${navBarWidth}px)`,
                minWidth: `calc(100vw - (100vw - 100%) - ${navBarWidth}px)`,
                maxWidth: `calc(100vw - (100vw - 100%) - ${navBarWidth}px)`,
                position: 'relative',
                mt: `${appBarHeight}px`,
                pb: `calc(${bottomBarHeight}px + env(safe-area-inset-bottom))`,
                pr: 'env(safe-area-inset-right)',
            }}
        >
            <ErrorBoundary>
                <Routes>
                    <Route path={AppRoutes.authentication.match}>
                        <Route path={AppRoutes.authentication.children.login.match} element={<LoginPage />} />
                    </Route>

                    <Route element={<PrivateRoutes />}>
                        {/* General Routes */}
                        <Route path={AppRoutes.root.match} element={<Navigate to={HOME_PATH} replace />} />
                        <Route path="home" element={<HomeScreen />} />
                        <Route
                            path={AppRoutes.matchAll.match}
                            element={<Navigate to={AppRoutes.root.path} replace />}
                        />
                        {isMobileWidth && <Route path={AppRoutes.more.match} element={<More />} />}
                        <Route path={AppRoutes.about.match} element={<About />} />
                        <Route path={AppRoutes.settings.match}>
                            <Route index element={<SettingsScreen />} />
                            <Route path={AppRoutes.settings.children.categories.match} element={<CategorySettings />} />
                            <Route path={AppRoutes.settings.children.reader.match} element={<GlobalReaderSettings />} />
                            <Route path={AppRoutes.settings.children.library.match}>
                                <Route index element={<LibrarySettings />} />
                                <Route
                                    path={AppRoutes.settings.children.library.children.duplicates.match}
                                    element={<LibraryDuplicates />}
                                />
                                <Route
                                    path={AppRoutes.settings.children.library.children.share.match}
                                    element={<LibraryShare />}
                                />
                            </Route>
                            <Route path={AppRoutes.settings.children.download.match}>
                                <Route index element={<DownloadSettings />} />
                                {/* TODO: deprecated - got moved to "settings/images/processing/downloads" */}
                                <Route
                                    path={AppRoutes.settings.children.download.children.conversions.match}
                                    element={
                                        <Navigate
                                            to={AppRoutes.settings.children.images.children.processingDownloads.path}
                                            replace
                                        />
                                    }
                                />
                            </Route>
                            <Route path={AppRoutes.settings.children.images.match}>
                                <Route index element={<ImagesSettings />} />
                                <Route
                                    path={AppRoutes.settings.children.images.children.processingDownloads.match}
                                    element={<ImageProcessingSetting type={ImageProcessingType.DOWNLOAD} />}
                                />
                                <Route
                                    path={AppRoutes.settings.children.images.children.processingServe.match}
                                    element={<ImageProcessingSetting type={ImageProcessingType.SERVE} />}
                                />
                            </Route>
                            <Route path={AppRoutes.settings.children.backup.match} element={<Backup />} />
                            <Route path={AppRoutes.settings.children.server.match} element={<ServerSettings />} />
                            <Route path={AppRoutes.settings.children.webui.match} element={<WebUISettings />} />
                            <Route path={AppRoutes.settings.children.browse.match}>
                                <Route index element={<BrowseSettings />} />
                                <Route
                                    path={AppRoutes.settings.children.browse.children.extensionStores.match}
                                    element={<ExtensionStores />}
                                />
                            </Route>
                            <Route path={AppRoutes.settings.children.history.match} element={<HistorySettings />} />
                            <Route path={AppRoutes.settings.children.device.match} element={<DeviceSetting />} />
                            <Route
                                path={AppRoutes.settings.children.offline.match}
                                element={<OfflineStorageSettings />}
                            />
                            <Route path={AppRoutes.settings.children.tracking.match} element={<TrackingSettings />} />
                            <Route path={AppRoutes.settings.children.appearance.match} element={<Appearance />} />
                        </Route>

                        {/* Manga Routes */}

                        <Route path={AppRoutes.sources.match}>
                            {/* TODO: deprecated - "source" and "extension" page got merged into "browse" */}
                            <Route index element={<Navigate to={AppRoutes.browse.path(BrowseTab.SOURCES)} replace />} />
                            <Route path={AppRoutes.sources.children.browse.match} element={<SourceMangas />} />
                            <Route path={AppRoutes.sources.children.configure.match} element={<SourceConfigure />} />
                            <Route path={AppRoutes.sources.children.searchAll.match} element={<SearchAll />} />
                        </Route>
                        <Route path={AppRoutes.extension.match}>
                            {/* TODO: deprecated - "source" and "extension" page got merged into "browse" */}
                            <Route
                                index
                                element={<Navigate to={AppRoutes.browse.path(BrowseTab.EXTENSIONS)} replace />}
                            />
                            <Route path={AppRoutes.extension.children.info.match} element={<ExtensionInfo />} />
                        </Route>
                        <Route path={AppRoutes.downloads.match} element={<Downloads />} />
                        <Route path={AppRoutes.manga.match}>
                            <Route path={AppRoutes.manga.children.reader.match} element={null} />
                            <Route index element={<SeriesScreen />} />
                        </Route>
                        <Route path={AppRoutes.library.match} element={<Library />} />
                        <Route path={AppRoutes.updates.match} element={<Navigate to={ACTIVITY_PATH} replace />} />
                        <Route path="activity" element={<ActivityScreen />} />
                        <Route
                            path={AppRoutes.history.match}
                            element={<Navigate to={`${ACTIVITY_PATH}?tab=read`} replace />}
                        />
                        <Route path={AppRoutes.browse.match} element={<BrowseScreen />} />
                        <Route path={AppRoutes.migrate.match}>
                            <Route index element={<Migration />} />
                            <Route path={AppRoutes.migrate.children.singleMangaSearch.match} element={<SearchAll />} />
                            <Route
                                path={AppRoutes.migrate.children.manualSearch.match}
                                element={<MigrationManualSearch />}
                            />
                        </Route>
                        <Route path={AppRoutes.tracker.match} element={<TrackerOAuthLogin />} />
                    </Route>
                </Routes>
            </ErrorBoundary>
        </Box>
    );
};

const ReaderApp = () => (
    <ErrorBoundary>
        <Routes>
            <Route element={<PrivateRoutes />}>
                <Route path={AppRoutes.matchAll.match} element={<Reader />} />
            </Route>
        </Routes>
    </ErrorBoundary>
);

const OffsetContainerRoot = ({ children }: { children?: ReactNode }) => {
    const { appBarHeight } = useNavBarContext();

    return <OffsetContainer topOffset={appBarHeight}>{children}</OffsetContainer>;
};

export const App: React.FC = () => (
    <AppContext>
        <TooltipProvider>
            <CommandPaletteProvider>
                <ScrollToTop />
                <PinchZoomGuard />
                <PullToRefresh />
                <AwaitableComponent.Root />

                <ReactRouterSetter />

                <CssBaseline enableColorScheme />
                <ThemeBridge />

                <AuthGuard>
                    <InitializeGuard>
                        <ServerUpdateChecker />
                        <WebUIUpdateChecker />
                        <InitialBackgroundRequests />
                        <BackgroundSubscriptions />
                        <ReloadOnNewVersion />
                        <ResumeMigration />

                        <Box sx={{ display: 'flex' }}>
                            <OffsetContainerRoot>
                                <Box
                                    sx={{
                                        flexShrink: 0,
                                        position: 'relative',
                                        height: '100vh',
                                        '@supports (height: 100dvh)': { height: '100dvh' },
                                    }}
                                >
                                    <AppShell />
                                </Box>
                                <Routes>
                                    <Route path={AppRoutes.matchAll.match} element={<MainApp />} />
                                    <Route path={AppRoutes.reader.match} element={<ReaderApp />} />
                                </Routes>
                            </OffsetContainerRoot>
                        </Box>
                        <MigrationFABIndicator />
                        <OfflineBanner />
                        <WebViewModal />
                    </InitializeGuard>
                </AuthGuard>
            </CommandPaletteProvider>
        </TooltipProvider>
    </AppContext>
);
