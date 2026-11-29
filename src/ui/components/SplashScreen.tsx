/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useEffect, useState } from 'react';
import { useLingui } from '@lingui/react/macro';
import { ServerAddressSetting } from '@/features/settings/components/ServerAddressSetting.tsx';
import { AppLogo } from '@/ui/components/AppLogo.tsx';
import { cx } from '@/ui/components/primitives.tsx';
import s from '@/ui/components/splash.module.css';

/** how long the app may take before the splash says it is still connecting and offers the server address */
const SLOW_AFTER_MS = 5000;

/**
 * Shown while the app connects and signs in. The logo and a thin progress line, nothing else; only when it takes
 * long does it say so and show the server address, which can be changed there (e.g. when the server moved).
 */
export const SplashScreen = () => {
    const { t } = useLingui();
    const [isSlow, setIsSlow] = useState(false);

    useEffect(() => {
        const timeout = setTimeout(() => setIsSlow(true), SLOW_AFTER_MS);
        return () => clearTimeout(timeout);
    }, []);

    return (
        <div className={s.splash} role="status" aria-live="polite" aria-busy>
            <div className={s.center}>
                <AppLogo size={88} className={s.logo} />
                <div className={s.track} aria-hidden>
                    <div className={s.bar} />
                </div>
                <p className={cx(s.message, isSlow && s.messageShown)}>
                    {isSlow ? t`Still connecting to your server…` : t`Loading tsundoku`}
                </p>
            </div>
            {isSlow && (
                <div className={s.server}>
                    <ServerAddressSetting />
                </div>
            )}
        </div>
    );
};
