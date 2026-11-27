import { escapeHtml } from "../lib/html.js";

const methodStyles = {
    GET: "method-get",
    POST: "method-post",
    PUT: "method-put",
    PATCH: "method-patch",
    DELETE: "method-delete",
};

const badgeStyles = {
    ADMIN: "docs-status-admin",
    BETA: "docs-status-beta",
    DEPRECATED: "docs-status-deprecated",
    INTERNAL: "docs-status-internal",
};

export const copyIcon =
    '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';

export function methodBadge(method, compact = false) {
    const value = (method || "API").toUpperCase();
    const style = methodStyles[value] || "method-api";
    return `<span class="method-badge ${compact ? "method-badge-compact" : ""} ${style}">${escapeHtml(value)}</span>`;
}

function badgeKey(value) {
    return value.toUpperCase();
}

export function methodLabel(method) {
    const value = (method || "API").toUpperCase();
    const style = methodStyles[value] || "method-api";
    return `<span class="method-label text-${style}">${escapeHtml(value)}</span>`;
}

export function documentationStatusLabels(badges) {
    const values = [];
    for (const badge of Array.isArray(badges) ? badges : []) {
        const value = String(badge ?? "").trim();
        if (
            value &&
            !values.some(
                (existing) => existing.toLowerCase() === value.toLowerCase(),
            )
        )
            values.push(value);
    }
    return values;
}

export function documentationStatuses(labels, compact = false) {
    if (!labels.length) return "";
    return `<span class="docs-statuses${compact ? " docs-statuses-compact" : ""}" role="list" aria-label="Endpoint statuses">${labels
        .map((value) => {
            const style = badgeStyles[badgeKey(value)] || "docs-status-neutral";
            return `<span class="docs-status ${style}" role="listitem">${escapeHtml(value)}</span>`;
        })
        .join(" ")}</span>`;
}
