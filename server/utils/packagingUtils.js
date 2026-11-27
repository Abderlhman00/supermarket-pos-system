/**
 * Packaging calculation and stock formatting utilities
 * Ensures canonical storage in Base Unit (pieces) while providing
 * natural carton/box + piece breakdown across all ERP modules.
 */

/**
 * Break down total base units into full boxes and remaining pieces
 * @param {number} totalUnits - total canonical units in stock (e.g. 66)
 * @param {number} unitsPerBox - pieces per box/carton (e.g. 12)
 * @returns {{ boxes: number, pieces: number, totalUnits: number }}
 */
function toBoxesAndPieces(totalUnits, unitsPerBox = 1) {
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

/**
 * Calculate total canonical base units from boxes and pieces
 * @param {number} boxes - full boxes/cartons (e.g. 5)
 * @param {number} pieces - remaining individual pieces (e.g. 6)
 * @param {number} unitsPerBox - pieces per box/carton (e.g. 12)
 * @returns {number} total canonical base units (e.g. 66)
 */
function toTotalUnits(boxes = 0, pieces = 0, unitsPerBox = 1) {
    const b = Number(boxes) || 0;
    const p = Number(pieces) || 0;
    const upb = Math.max(1, Number(unitsPerBox) || 1);
    return Math.round(((b * upb) + p) * 100) / 100;
}

/**
 * Format human-readable packaging text (e.g., "5 كرتونة + 6 قطع (إجمالي: 66 قطعة)")
 * @param {number} totalUnits
 * @param {number} unitsPerBox
 * @param {string} packagingType
 * @param {string} unitName
 * @returns {string}
 */
function formatStockDisplay(totalUnits, unitsPerBox = 1, packagingType = 'كرتونة', unitName = 'قطعة') {
    const { boxes, pieces, totalUnits: total } = toBoxesAndPieces(totalUnits, unitsPerBox);
    const upb = Math.max(1, Number(unitsPerBox) || 1);

    if (upb <= 1) {
        return `${total} ${unitName || 'قطعة'}`;
    }

    const parts = [];
    if (boxes !== 0) {
        parts.push(`${boxes} ${packagingType || 'كرتونة'}`);
    }
    if (pieces !== 0 || boxes === 0) {
        parts.push(`${pieces} ${unitName || 'قطعة'}`);
    }

    const breakdown = parts.join(' + ');
    return `${breakdown} (إجمالي: ${total} ${unitName || 'قطعة'})`;
}

/**
 * Format compact stock display (e.g., "5 كرتونة + 6 قطع")
 * @param {number} totalUnits
 * @param {number} unitsPerBox
 * @param {string} packagingType
 * @param {string} unitName
 * @returns {string}
 */
function formatStockShort(totalUnits, unitsPerBox = 1, packagingType = 'كرتونة', unitName = 'قطعة') {
    const { boxes, pieces, totalUnits: total } = toBoxesAndPieces(totalUnits, unitsPerBox);
    const upb = Math.max(1, Number(unitsPerBox) || 1);

    if (upb <= 1) {
        return `${total} ${unitName || 'قطعة'}`;
    }

    const parts = [];
    if (boxes !== 0) {
        parts.push(`${boxes} ${packagingType || 'كرتونة'}`);
    }
    if (pieces !== 0 || boxes === 0) {
        parts.push(`${pieces} ${unitName || 'قطعة'}`);
    }

    return parts.join(' + ');
}

module.exports = {
    toBoxesAndPieces,
    toTotalUnits,
    formatStockDisplay,
    formatStockShort
};
