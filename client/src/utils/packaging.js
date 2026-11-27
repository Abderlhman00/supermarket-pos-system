/**
 * Client-side packaging utilities for supermarket box/carton + pieces calculations
 */

export function toBoxesAndPieces(totalUnits, unitsPerBox = 1) {
    const total = Number(totalUnits) || 0;
    const upb = Math.max(1, Number(unitsPerBox) || 1);

    if (upb <= 1) {
        return { boxes: 0, pieces: total, totalUnits: total };
    }

    const isNegative = total < 0;
    const absTotal = Math.abs(total);
    const boxes = Math.floor(absTotal / upb);
    const pieces = Math.round((absTotal % upb) * 100) / 100;

    return {
        boxes: isNegative ? -boxes : boxes,
        pieces: isNegative ? -pieces : pieces,
        totalUnits: total
    };
}

export function toTotalUnits(boxes = 0, pieces = 0, unitsPerBox = 1) {
    const b = Number(boxes) || 0;
    const p = Number(pieces) || 0;
    const upb = Math.max(1, Number(unitsPerBox) || 1);
    return Math.round(((b * upb) + p) * 100) / 100;
}

export function formatStockDisplay(totalUnits, unitsPerBox = 1, packagingType = 'كرتونة', unitName = 'قطعة') {
    const total = Number(totalUnits) || 0;
    const upb = Math.max(1, Number(unitsPerBox) || 1);

    if (upb <= 1) {
        return `${total} ${unitName || 'قطعة'}`;
    }

    const { boxes, pieces } = toBoxesAndPieces(total, upb);
    const parts = [];

    if (boxes !== 0) {
        parts.push(`${boxes} ${packagingType || 'كرتونة'}`);
    }
    if (pieces !== 0 || boxes === 0) {
        parts.push(`${pieces} ${unitName || 'قطعة'}`);
    }

    const breakdown = parts.join(' + ');
    return `${breakdown} (${total} ${unitName || 'قطعة'})`;
}

export function formatStockShort(totalUnits, unitsPerBox = 1, packagingType = 'كرتونة', unitName = 'قطعة') {
    const total = Number(totalUnits) || 0;
    const upb = Math.max(1, Number(unitsPerBox) || 1);

    if (upb <= 1) {
        return `${total} ${unitName || 'قطعة'}`;
    }

    const { boxes, pieces } = toBoxesAndPieces(total, upb);
    const parts = [];

    if (boxes !== 0) parts.push(`${boxes} ${packagingType || 'كرتونة'}`);
    if (pieces !== 0 || boxes === 0) parts.push(`${pieces} ${unitName || 'قطعة'}`);

    return parts.join(' + ');
}
