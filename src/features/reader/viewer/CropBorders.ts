/*
 * Copyright (C) Contributors to the Suwayomi project
 *
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at https://mozilla.org/MPL/2.0/.
 */

/** luminance from which a pixel counts as white margin / up to which as black margin */
const WHITE_FROM = 235;
const BLACK_UP_TO = 20;
/** share of a line that may differ and the line still be margin (dust, compression noise) */
const NOISE = 0.005;
/** a page that would keep less than this of its width or height is left alone (a nearly blank page) */
const MIN_KEPT = 0.2;
/** the margins are searched in a copy of at most this width */
const ANALYSIS_WIDTH = 800;

export type Box = { x: number; y: number; width: number; height: number };

/**
 * The part of an image (RGBA pixels) inside its plain white or black margins, or null when there is nothing to cut.
 * Each side is looked at on its own: its outermost line decides whether its margin is white, black or none.
 */
export const findContentBox = (data: Uint8ClampedArray, width: number, height: number): Box | null => {
    const luminance = (x: number, y: number) => {
        const i = (y * width + x) * 4;
        return data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
    };
    const isWhite = (value: number) => value >= WHITE_FROM;
    const isBlack = (value: number) => value <= BLACK_UP_TO;

    /** how many lines from one side are margin */
    const measure = (lines: number, length: number, at: (line: number, i: number) => number): number => {
        const isLineOf = (line: number, isColor: (value: number) => boolean) => {
            let others = 0;
            for (let i = 0; i < length; i += 1) {
                if (!isColor(at(line, i))) {
                    others += 1;
                    if (others > length * NOISE) {
                        return false;
                    }
                }
            }
            return true;
        };
        const color = [isWhite, isBlack].find((isColor) => isLineOf(0, isColor));
        if (!color) {
            return 0;
        }
        let count = 1;
        while (count < lines && isLineOf(count, color)) {
            count += 1;
        }
        return count;
    };

    const top = measure(height, width, (line, i) => luminance(i, line));
    const bottom = measure(height, width, (line, i) => luminance(i, height - 1 - line));
    // the sides are judged without the top and bottom margins, which may have the other color
    const rows = height - top - bottom;
    if (rows < height * MIN_KEPT) {
        return null;
    }
    const left = measure(width, rows, (line, i) => luminance(line, top + i));
    const right = measure(width, rows, (line, i) => luminance(width - 1 - line, top + i));
    const columns = width - left - right;
    if (columns < width * MIN_KEPT || (rows === height && columns === width)) {
        return null;
    }
    return { x: left, y: top, width: columns, height: rows };
};

const loadImage = (url: string) =>
    new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.crossOrigin = 'anonymous';
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Could not load the image to crop'));
        image.src = url;
    });

const draw = (image: HTMLImageElement, source: Box, width: number, height: number) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    // transparent parts would turn black in a jpeg
    context.fillStyle = '#fff';
    context.fillRect(0, 0, width, height);
    context.drawImage(image, source.x, source.y, source.width, source.height, 0, 0, width, height);
    return { canvas, context };
};

/**
 * An object URL of the page without its margins (to be revoked by the caller), or null to show the page as it is: it
 * has no margins, or it could not be read.
 */
export const cropImageBorders = async (url: string): Promise<string | null> => {
    try {
        const image = await loadImage(url);
        const full = { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight };
        const scale = Math.min(1, ANALYSIS_WIDTH / full.width);
        const width = Math.max(1, Math.round(full.width * scale));
        const height = Math.max(1, Math.round(full.height * scale));
        const { context } = draw(image, full, width, height);
        const box = findContentBox(context.getImageData(0, 0, width, height).data, width, height);
        if (!box) {
            return null;
        }
        // back to the pixels of the page, rounded outwards so no content is cut
        const x = Math.floor(box.x / scale);
        const y = Math.floor(box.y / scale);
        const source = {
            x,
            y,
            width: Math.min(full.width, Math.ceil((box.x + box.width) / scale)) - x,
            height: Math.min(full.height, Math.ceil((box.y + box.height) / scale)) - y,
        };
        const { canvas } = draw(image, source, source.width, source.height);
        const blob = await new Promise<Blob | null>((resolve) => {
            canvas.toBlob(resolve, 'image/jpeg', 0.95);
        });
        return blob && URL.createObjectURL(blob);
    } catch {
        return null;
    }
};
