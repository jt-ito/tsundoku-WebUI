/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import type { CSSProperties } from 'react';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useLingui } from '@lingui/react/macro';
import {
    ArrowLeft,
    ArrowUpCircle,
    ChevronDown,
    Info,
    Monitor,
    Moon,
    PanelLeftClose,
    PanelLeftOpen,
    Search,
    Settings,
    Sun,
    Users,
} from 'lucide-react';
import { useNavBarContext } from '@/features/navigation-bar/NavbarContext.tsx';
import { MediaQuery } from '@/base/utils/MediaQuery.tsx';
import { useBackButton } from '@/base/hooks/useBackButton.ts';
import { useMetadataServerSettings } from '@/features/settings/services/ServerSettingsMetadata.ts';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { AuthManager } from '@/features/authentication/AuthManager.ts';
import { UserAccountsDialog } from '@/features/authentication/components/UserAccountsDialog.tsx';
import { AppRoutes } from '@/base/AppRoute.constants.ts';
import { ThemeMode } from '@/features/theme/AppTheme.types.ts';
import { useResizeObserver } from '@/base/hooks/useResizeObserver.tsx';
import { GET_CATEGORIES_LIBRARY } from '@/lib/graphql/category/CategoryQuery.ts';
import type { GetCategoriesLibraryQuery, GetCategoriesLibraryQueryVariables } from '@/lib/graphql/generated/graphql.ts';
import { SearchParam } from '@/base/Base.types.ts';
import type { ShellNavItem } from '@/ui/shell/navItems.tsx';
import { HOME_PATH, MORE_ITEM, SETTINGS_ITEM, SHELL_NAV_ITEMS } from '@/ui/shell/navItems.tsx';
import { useCommandPalette } from '@/ui/shell/CommandPalette.tsx';
import { useThemeMode } from '@/ui/theme/useThemeMode.ts';
import { AppLogo } from '@/ui/components/AppLogo.tsx';
import {
    cx,
    IconButton,
    Menu,
    MenuContent,
    MenuItem,
    MenuSeparator,
    MenuTrigger,
    Pill,
    Segmented,
} from '@/ui/components/primitives.tsx';
import s from '@/ui/shell/shell.module.css';

const SIDEBAR_WIDTH = 248;
const SIDEBAR_WIDTH_COLLAPSED = 64;
// categories listed under Library before the rest is folded behind a toggle
const VISIBLE_CATEGORIES = 5;

const useNavItems = () => {
    const {
        settings: { hideHistory },
    } = useMetadataServerSettings();
    return useMemo(() => SHELL_NAV_ITEMS, [hideHistory]);
};

const pathOf = (path: string) => path.split('?')[0];
const isPathActive = (pathname: string, path: string) => {
    const base = pathOf(path);
    return pathname === base || pathname.startsWith(`${base}/`);
};

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
const SEARCH_SHORTCUT = isMac ? '⌘K' : 'Ctrl K';

/* ------------------------------------------------------------ theme toggle */

export const ThemeToggle = () => {
    const { t } = useLingui();
    const { resolved, toggle } = useThemeMode();
    const isDark = resolved === 'dark';
    return (
        <IconButton label={isDark ? t`Switch to light theme` : t`Switch to dark theme`} onClick={toggle}>
            {isDark ? <Sun /> : <Moon />}
        </IconButton>
    );
};

const ThemeModeSegmented = () => {
    const { t } = useLingui();
    const { themeMode, setThemeMode } = useThemeMode();
    return (
        <Segmented<ThemeMode>
            label={t`Theme`}
            value={themeMode}
            onChange={setThemeMode}
            options={[
                { value: ThemeMode.LIGHT, label: t`Light`, icon: <Sun /> },
                { value: ThemeMode.DARK, label: t`Dark`, icon: <Moon /> },
                { value: ThemeMode.SYSTEM, label: t`Auto`, icon: <Monitor /> },
            ]}
        />
    );
};

/* ---------------------------------------------------------------- account */

const AccountMenu = ({ compact }: { compact?: boolean }) => {
    const { t } = useLingui();
    const { isAuthRequired, isInitialized } = AuthManager.useSession();
    const { data } = requestManager.useGetMe({ skip: isAuthRequired === null || !isInitialized });
    const [isAccountsOpen, setIsAccountsOpen] = useState(false);
    const user = data?.me;
    const avatar = (
        <span className={s.avatar} aria-hidden>
            {user?.username.charAt(0).toUpperCase() ?? '?'}
        </span>
    );

    return (
        <>
            <Menu>
                <MenuTrigger asChild>
                    <button
                        type="button"
                        className={cx(s.accountButton, compact && s.accountCompact)}
                        aria-label={t`Account and theme`}
                    >
                        {avatar}
                        {!compact && (
                            <span className={s.accountText}>
                                <span className={s.accountName}>{user?.username ?? t`Not signed in`}</span>
                                {user && <span className={s.accountRole}>{user.role.toLowerCase()}</span>}
                            </span>
                        )}
                    </button>
                </MenuTrigger>
                <MenuContent side={compact ? 'bottom' : 'top'} align={compact ? 'end' : 'start'}>
                    <div className={s.menuTheme}>
                        <ThemeModeSegmented />
                    </div>
                    <MenuSeparator />
                    {user && (
                        <MenuItem icon={<Users />} onSelect={() => setIsAccountsOpen(true)}>
                            {t`Switch or manage accounts`}
                        </MenuItem>
                    )}
                    <MenuItem icon={<Settings />} asChild>
                        <Link to={AppRoutes.settings.path}>{t`Settings`}</Link>
                    </MenuItem>
                    <MenuItem icon={<Info />} asChild>
                        <Link to={AppRoutes.about.path}>{t`About tsundoku`}</Link>
                    </MenuItem>
                </MenuContent>
            </Menu>
            {user && <UserAccountsDialog user={user} open={isAccountsOpen} onClose={() => setIsAccountsOpen(false)} />}
        </>
    );
};

/* ---------------------------------------------------------------- version */

/** the server version above Settings, linking to About; green and saying so when a newer release exists */
const VersionLink = ({ collapsed }: { collapsed: boolean }) => {
    const { t } = useLingui();
    const { data } = requestManager.useGetAbout();
    const { data: updateData } = requestManager.useCheckForServerUpdate({ fetchPolicy: 'cache-only' });
    const about = data?.aboutServer;
    const latest = updateData?.checkForServerUpdates?.find((channel) => channel.channel === about?.buildType)?.tag;
    if (!about) {
        return null;
    }
    const isUpdateAvailable = !!latest && latest !== about.version;
    const label = isUpdateAvailable ? t`Update to ${latest}` : t`Version ${about.version}`;
    let title = about.version;
    if (isUpdateAvailable) {
        title = about.isDocker ? t`Pull the new Docker image to update` : `${about.version} → ${latest}`;
    }

    return (
        <Link
            to={AppRoutes.about.path}
            className={isUpdateAvailable ? s.updateNotice : s.versionLink}
            aria-label={collapsed ? label : undefined}
            title={title}
        >
            {isUpdateAvailable ? <ArrowUpCircle aria-hidden /> : <Info aria-hidden />}
            <span className={s.navLabel}>{label}</span>
        </Link>
    );
};

/* ---------------------------------------------------------------- sidebar */

const NavItemLink = ({ item, collapsed }: { item: ShellNavItem; collapsed: boolean }) => {
    const { t } = useLingui();
    const { pathname } = useLocation();
    const badge = item.useBadge?.() ?? 0;
    const label = t(item.title);
    return (
        <Link
            to={item.path}
            className={s.navLink}
            aria-current={isPathActive(pathname, item.path) ? 'page' : undefined}
            aria-label={collapsed ? label : undefined}
            title={collapsed ? label : undefined}
        >
            <item.Icon aria-hidden />
            <span className={s.navLabel}>{label}</span>
            {!!badge && (
                <Pill tone="neutral" className={cx(s.navBadge, 'tsu-num')}>
                    {badge}
                </Pill>
            )}
        </Link>
    );
};

/** the library's categories, nested under Library in the sidebar */
const CategoryLinks = () => {
    const { t } = useLingui();
    const { pathname, search } = useLocation();
    const [showAll, setShowAll] = useState(false);
    const { data } = requestManager.useGetCategories<GetCategoriesLibraryQuery, GetCategoriesLibraryQueryVariables>(
        GET_CATEGORIES_LIBRARY,
    );
    const categories =
        data?.categories.nodes.filter(
            (category) =>
                category.id !== 0 ||
                category.mangas.totalCount ||
                category.meta.some((meta) => meta.key === 'default_category_restored'),
        ) ?? [];
    if (categories.length < 2) {
        return null;
    }
    const isLibrary = pathname === pathOf(AppRoutes.library.path());
    const tabParam = Number(new URLSearchParams(search).get(SearchParam.TAB));
    const activeId = categories.some((category) => category.id === tabParam) ? tabParam : categories[0].id;
    // folded: the first few, plus the current category so it is never hidden behind the toggle
    const visibleCategories = showAll
        ? categories
        : categories.filter((category, index) => index < VISIBLE_CATEGORIES || category.id === activeId);
    const hiddenCount = categories.length - visibleCategories.length;
    const canToggle = categories.length > VISIBLE_CATEGORIES;

    return (
        <ul className={s.subList}>
            {visibleCategories.map((category) => (
                <li key={category.id}>
                    <Link
                        to={AppRoutes.library.path(category.id.toString())}
                        className={s.subLink}
                        aria-current={isLibrary && category.id === activeId ? 'page' : undefined}
                    >
                        <span className={s.navLabel}>{category.name}</span>
                        <span className={cx(s.subCount, 'tsu-num')}>{category.mangas.totalCount}</span>
                    </Link>
                </li>
            ))}
            {canToggle && (
                <li>
                    <button
                        type="button"
                        className={cx(s.subLink, s.subToggle)}
                        aria-expanded={showAll}
                        onClick={() => setShowAll((value) => !value)}
                    >
                        <ChevronDown aria-hidden className={cx(s.subToggleIcon, showAll && s.subToggleIconOpen)} />
                        <span className={s.navLabel}>{showAll ? t`Show fewer` : t`Show ${hiddenCount} more`}</span>
                    </button>
                </li>
            )}
        </ul>
    );
};

const Sidebar = () => {
    const { t } = useLingui();
    const { isCollapsed, setIsCollapsed, setNavBarWidth } = useNavBarContext();
    const { open: openPalette } = useCommandPalette();
    const items = useNavItems();
    const width = isCollapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH;

    useLayoutEffect(() => {
        setNavBarWidth(width);
    }, [width]);

    return (
        <>
            <div className={s.sidebarSpacer} />
            <nav className={cx(s.sidebar, isCollapsed && s.collapsed)} aria-label={t`Main`}>
                <div className={s.brandRow}>
                    <Link to={HOME_PATH} className={s.brand} aria-label={t`tsundoku home`}>
                        <AppLogo size={26} className={s.brandMark} />
                        <span className={s.brandName}>tsundoku</span>
                    </Link>
                    <IconButton
                        size="sm"
                        className={s.collapseButton}
                        label={isCollapsed ? t`Expand sidebar` : t`Collapse sidebar`}
                        onClick={() => setIsCollapsed(!isCollapsed)}
                    >
                        {isCollapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
                    </IconButton>
                </div>

                <button type="button" className={s.searchTrigger} onClick={openPalette} aria-label={t`Search`}>
                    <Search aria-hidden />
                    <span className={s.navLabel}>{t`Search`}</span>
                    <kbd className={s.shortcut}>{SEARCH_SHORTCUT}</kbd>
                </button>

                <div className={s.navScroll}>
                    <ul className={s.navList}>
                        {items.map((item) => (
                            <li key={item.id}>
                                <NavItemLink item={item} collapsed={isCollapsed} />
                                {item.id === 'library' && !isCollapsed && <CategoryLinks />}
                            </li>
                        ))}
                    </ul>
                </div>

                <div className={s.sidebarFooter}>
                    <VersionLink collapsed={isCollapsed} />
                    <NavItemLink item={{ id: 'settings', phone: false, ...SETTINGS_ITEM }} collapsed={isCollapsed} />
                    <AccountMenu compact={isCollapsed} />
                </div>
            </nav>
        </>
    );
};

/* ------------------------------------------------------------- bottom bar */

const BottomTab = ({ item }: { item: Pick<ShellNavItem, 'path' | 'title' | 'Icon' | 'useBadge'> }) => {
    const { t } = useLingui();
    const { pathname } = useLocation();
    const badge = item.useBadge?.() ?? 0;
    return (
        <Link to={item.path} className={s.tab} aria-current={isPathActive(pathname, item.path) ? 'page' : undefined}>
            <span className={s.tabIcon}>
                <item.Icon aria-hidden />
            </span>
            {t(item.title)}
            {!!badge && (
                <Pill tone="accent" className={cx(s.tabBadge, 'tsu-num')}>
                    {badge}
                </Pill>
            )}
        </Link>
    );
};

const BottomBar = () => {
    const { t } = useLingui();
    const { setBottomBarHeight } = useNavBarContext();
    const items = useNavItems().filter((item) => item.phone);
    const ref = useRef<HTMLElement>(null);

    const measure = useCallback(() => setBottomBarHeight(ref.current?.offsetHeight ?? 0), [setBottomBarHeight]);
    useResizeObserver(ref, measure);
    useLayoutEffect(() => () => setBottomBarHeight(0), []);

    return (
        <nav ref={ref} className={s.bottombar} aria-label={t`Main`}>
            {items.map((item) => (
                <BottomTab key={item.id} item={item} />
            ))}
            <BottomTab item={MORE_ITEM} />
        </nav>
    );
};

/* ---------------------------------------------------------------- top bar */

const TopBar = ({ isMainRoute, isPhone }: { isMainRoute: boolean; isPhone: boolean }) => {
    const { t } = useLingui();
    const { title, hideTitle, action, setAppBarHeight } = useNavBarContext();
    const { open: openPalette } = useCommandPalette();
    const { pathname } = useLocation();
    const handleBack = useBackButton();
    const ref = useRef<HTMLElement>(null);
    // the library has a search of its own in its actions: a second one beside it would only be confusing
    const hasOwnSearch = pathname === pathOf(AppRoutes.library.path());

    // the callback must be stable: useResizeObserver re-subscribes (and sets state) whenever it changes
    const measure = useCallback(() => {
        const height = ref.current ? Math.ceil(ref.current.getBoundingClientRect().bottom) : 0;
        setAppBarHeight(height);
        // sticky parts of the new screens use it from CSS
        document.documentElement.style.setProperty('--topbar-offset', `${height}px`);
    }, [setAppBarHeight]);
    useResizeObserver(ref, measure);

    return (
        <header ref={ref} className={s.topbar}>
            <div className={s.topbarInner}>
                {!isMainRoute && (
                    <IconButton label={t`Back`} onClick={handleBack} tooltip={false}>
                        <ArrowLeft />
                    </IconButton>
                )}
                <h1 className={s.title}>{!hideTitle && title}</h1>
                <div className={s.actions}>
                    {action}
                    {isPhone && !hasOwnSearch && (
                        <IconButton label={t`Search`} onClick={openPalette}>
                            <Search />
                        </IconButton>
                    )}
                    {/* on phones light / dark / auto is in the account menu, and the room is needed for the title */}
                    {!isPhone && <ThemeToggle />}
                    {isPhone && <AccountMenu compact />}
                </div>
            </div>
        </header>
    );
};

/* ------------------------------------------------------------------ shell */

/**
 * Keeps the legacy NavBarContext contract so screens that are not rebuilt yet still fit: titles and actions come from
 * the context, the measured sizes go back into it, and `override` lets the reader take over the whole chrome.
 */
export const AppShell = () => {
    const { override, isCollapsed, setAppBarHeight, setNavBarWidth } = useNavBarContext();
    const { pathname } = useLocation();
    const isPhone = MediaQuery.useIsMobileWidth();
    const items = useNavItems();

    const isMainRoute = isPhone
        ? [...items.filter((item) => item.phone).map((item) => item.path), MORE_ITEM.path].some(
              (path) => pathOf(path) === pathname,
          )
        : [...items.map((item) => item.path), SETTINGS_ITEM.path].some((path) => pathOf(path) === pathname);

    useLayoutEffect(() => {
        if (isPhone) {
            setNavBarWidth(0);
        }
    }, [isPhone]);

    useLayoutEffect(() => {
        if (override.status) {
            setAppBarHeight(0);
            setNavBarWidth(0);
        }
    }, [override.status]);

    if (override.status) {
        return override.value;
    }

    const desktopWidth = isCollapsed ? SIDEBAR_WIDTH_COLLAPSED : SIDEBAR_WIDTH;
    const sidebarWidth = isPhone ? 0 : desktopWidth;

    return (
        <div style={{ display: 'contents', '--shell-sidebar-w': `${sidebarWidth}px` } as CSSProperties}>
            {!isPhone && <Sidebar />}
            <TopBar isMainRoute={isMainRoute} isPhone={isPhone} />
            {isPhone && isMainRoute && <BottomBar />}
        </div>
    );
};
