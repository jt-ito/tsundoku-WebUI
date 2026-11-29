/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import { useEffect, useState } from 'react';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';
import Stack from '@mui/material/Stack';
import { useLingui } from '@lingui/react/macro';
import { ListSubheader } from '@/base/components/lists/ListSubheader.tsx';
import { VersionInfo } from '@/features/app-updates/components/VersionInfo.tsx';
import { CHALLENGE_SOLVER_NAMES } from '@/features/challenge-solver/ChallengeSolver.constants.ts';
import { ChallengeSolver, ChallengeSolverPhase, UpdateState } from '@/lib/graphql/generated/graphql-base.types.ts';
import { defaultPromiseErrorHandler } from '@/lib/DefaultPromiseErrorHandler.ts';
import { requestManager } from '@/lib/requests/RequestManager.ts';

const POLL_MS = 1000;
// after "check for update" the server looks it up in the background: ask again a moment later
const CHECK_REFETCH_MS = 2000;

/**
 * The version of the challenge solver that the server downloaded, with a dot when a newer one is out; clicking the
 * update button installs it. Only there while a solver is chosen, was downloaded by the server and is run by it.
 */
export const ChallengeSolverAboutSection = () => {
    const { t } = useLingui();
    const [isChecking, setIsChecking] = useState(false);

    const { data, refetch, startPolling, stopPolling } = requestManager.useGetChallengeSolverStatus();
    const status = data?.challengeSolverStatus;
    const isWorking = !!status?.isWorking || status?.phase === ChallengeSolverPhase.Starting;

    useEffect(() => {
        if (isWorking) {
            startPolling(POLL_MS);
        } else {
            stopPolling();
        }
        return () => stopPolling();
    }, [isWorking]);

    if (!status || status.solver === ChallengeSolver.Off || !status.isManaged || !status.installedVersion) {
        return null;
    }

    const name = CHALLENGE_SOLVER_NAMES[status.solver];

    let updateState = UpdateState.Idle;
    if (isWorking) {
        updateState = UpdateState.Downloading;
    } else if (status.phase === ChallengeSolverPhase.Error) {
        updateState = UpdateState.Error;
    }

    return (
        <>
            <Divider />
            <List
                sx={{ padding: 0 }}
                subheader={
                    <ListSubheader component="div" id="about-challenge-solver">
                        {t`Cloudflare solver`}
                    </ListSubheader>
                }
            >
                <ListItem>
                    <ListItemText
                        primary={
                            <Stack direction="row" sx={{ alignItems: 'center', gap: 1 }}>
                                {t`${name} version`}
                                {status.isUpdateAvailable && (
                                    <Chip size="small" color="success" label={t`Update`} sx={{ height: 20 }} />
                                )}
                            </Stack>
                        }
                        // VersionInfo renders block elements, which are invalid inside the default <p>
                        slotProps={{ secondary: { component: 'div' } }}
                        secondary={
                            <VersionInfo
                                version={status.installedVersion}
                                isCheckingForUpdate={isChecking}
                                isUpdateAvailable={status.isUpdateAvailable}
                                updateCheckError={status.updateCheckFailed}
                                checkForUpdate={() => {
                                    setIsChecking(true);
                                    requestManager
                                        .checkChallengeSolverUpdate()
                                        .response.then(
                                            () =>
                                                new Promise((resolve) => {
                                                    setTimeout(resolve, CHECK_REFETCH_MS);
                                                }),
                                        )
                                        .then(() => refetch())
                                        .catch(defaultPromiseErrorHandler('ChallengeSolverAboutSection::check'))
                                        .finally(() => setIsChecking(false));
                                }}
                                triggerUpdate={() => {
                                    requestManager
                                        .updateChallengeSolver()
                                        .response.then(() => refetch())
                                        .catch(defaultPromiseErrorHandler('ChallengeSolverAboutSection::update'));
                                }}
                                progress={Math.round((status.progress ?? 0) * 100)}
                                updateState={updateState}
                            />
                        }
                    />
                </ListItem>
            </List>
        </>
    );
};
