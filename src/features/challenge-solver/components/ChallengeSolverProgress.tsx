/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

import LinearProgress from '@mui/material/LinearProgress';
import ListItem from '@mui/material/ListItem';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useLingui } from '@lingui/react/macro';
import { requestManager } from '@/lib/requests/RequestManager.ts';
import { ChallengeSolver, ChallengeSolverPhase } from '@/lib/graphql/generated/graphql-base.types.ts';
import { CHALLENGE_SOLVER_NAMES } from '@/features/challenge-solver/ChallengeSolver.constants.ts';

/**
 * Shown right under the choice of the challenge solver while the server downloads, sets up or starts it (and when that
 * went wrong). The bar follows the theme; where the length is not known (setting up) it runs without a value.
 */
export const ChallengeSolverProgress = ({ solver }: { solver: ChallengeSolver }) => {
    const { t } = useLingui();

    const { data } = requestManager.useGetChallengeSolverStatus({
        skip: solver === ChallengeSolver.Off,
        // the status changes every moment while it works, and right after another solver was chosen
        pollInterval: 1000,
        fetchPolicy: 'network-only',
    });

    const status = data?.challengeSolverStatus;
    if (!status || status.solver !== solver || solver === ChallengeSolver.Off) {
        return null;
    }

    const isError = status.phase === ChallengeSolverPhase.Error;
    const isBusy = status.isWorking || status.phase === ChallengeSolverPhase.Starting;
    if (!isBusy && !isError) {
        return null;
    }

    const name = CHALLENGE_SOLVER_NAMES[solver];
    const version = status.latestVersion ? ` ${status.latestVersion}` : '';
    const labels: Partial<Record<ChallengeSolverPhase, string>> = {
        [ChallengeSolverPhase.Checking]: t`Checking ${name}…`,
        [ChallengeSolverPhase.Downloading]: t`Downloading ${name}${version}`,
        [ChallengeSolverPhase.Extracting]: t`Unpacking ${name}${version}`,
        [ChallengeSolverPhase.Installing]: t`Setting up ${name}${version}`,
        [ChallengeSolverPhase.Starting]: t`Starting ${name}…`,
    };
    const percent = status.progress == null ? null : Math.round(status.progress * 100);

    return (
        <ListItem sx={{ display: 'block', pt: 0 }}>
            <Stack sx={{ gap: 0.75 }} role="status" aria-live="polite">
                {!isError && (
                    <LinearProgress
                        variant={percent == null ? 'indeterminate' : 'determinate'}
                        value={percent ?? undefined}
                    />
                )}
                <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 2 }}>
                    <Typography variant="body2" sx={{ color: isError ? 'error.main' : 'text.secondary' }}>
                        {isError ? t`${name} could not be set up` : labels[status.phase]}
                    </Typography>
                    {percent != null && !isError && (
                        <Typography
                            variant="body2"
                            sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}
                        >
                            {percent}%
                        </Typography>
                    )}
                </Stack>
                {status.message && (
                    <Typography variant="caption" sx={{ color: isError ? 'error.main' : 'text.disabled' }}>
                        {status.message}
                    </Typography>
                )}
            </Stack>
        </ListItem>
    );
};
