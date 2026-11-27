import {
    allEndpoints,
    clearAuthorization,
    loadAuthorization,
    loadProject,
    saveAuthorization,
} from "./api.js";
import { escapeHtml, highlightedJson, renderShell } from "./render.js";
import { copyIcon } from "./components/common.js";
import { copyText, showCopyResult } from "./lib/clipboard.js";
import { renderDiagram } from "./features/diagrams.js";
import {
    editorText,
    sendRequest,
    updateCurlPreview,
    validateEditor,
} from "./features/request.js";
import {
    clampSidebarWidth,
    loadSidebarWidth,
    saveSidebarWidth,
} from "./state/sidebar.js";
import { createStore } from "./state/store.js";

const root = document.querySelector("#app");
const state = {
    project: null,
    selectedKey: undefined,
    selectedPageIndex: undefined,
    query: "",
    menuOpen: false,
    authorizationModalOpen: false,
    serverUrl: undefined,
    serverMenuOpen: false,
    authorization: loadAuthorization(),
    requestBodies: new Map(),
    parameterValues: new Map(),
    optionalParametersOpen: new Map(),
    activeTabs: new Map(),
    securityGroupIndexes: new Map(),
    schemasOpen: false,
    documentationOpen: true,
    endpointGroupsOpen: new Map(),
    selectedSchemaName: undefined,
    sidebarWidth: loadSidebarWidth(),
    selectedEntry() {
        return allEndpoints(this.project).find(
            (item) => item.key === this.selectedKey,
        );
    },
    selectedState() {
        return {
            requestBody: this.requestBodies.get(this.selectedKey),
            parameterValues: this.parameterValues.get(this.selectedKey),
            optionalParametersOpen:
                this.optionalParametersOpen.get(this.selectedKey) || false,
            activeTab: this.activeTabs.get(this.selectedKey) || "json",
            securityGroupIndex:
                this.securityGroupIndexes.get(this.selectedKey) || 0,
            schemasOpen: this.schemasOpen,
            documentationOpen: this.documentationOpen,
            endpointGroupsOpen: this.endpointGroupsOpen,
            selectedSchemaName: this.selectedSchemaName,
            selectedPageIndex: this.selectedPageIndex,
            sidebarWidth: this.sidebarWidth,
            authorization: this.authorization,
            authorizationModalOpen: this.authorizationModalOpen,
            serverUrl: this.serverUrl,
            serverMenuOpen: this.serverMenuOpen,
        };
    },
};

const store = createStore(state, render);
let sidebarResize;

function headingSlug(value) {
    const slug = value
        .toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
        .replace(/^-+|-+$/g, "");
    return slug || "section";
}

function slugFor(item, items, label) {
    const value = label(item);
    const slug = headingSlug(value);
    const collisions = items.filter(
        (candidate) => headingSlug(label(candidate)) === slug,
    );
    if (collisions.length === 1) return slug;

    const ranked = collisions
        .map((candidate, index) => ({
            candidate,
            index,
            value: label(candidate),
        }))
        .sort((left, right) =>
            left.value < right.value
                ? -1
                : left.value > right.value
                  ? 1
                  : left.index - right.index,
        );
    return `${slug}-${ranked.findIndex((candidate) => candidate.candidate === item) + 1}`;
}

function documentationPageSlug(
    page,
    pages = state.project?.documentationPages || [],
) {
    return slugFor(
        page,
        pages,
        (candidate) => candidate?.title || "documentation",
    );
}

function documentationBasePath() {
    return new URL(".", document.baseURI).pathname;
}

function documentationPathSegments() {
    const basePath = documentationBasePath();
    if (!window.location.pathname.startsWith(basePath)) return [];
    return window.location.pathname
        .slice(basePath.length)
        .split("/")
        .filter(Boolean)
        .map(decodeURIComponent);
}

function documentationPageIndexFromLocation(pages) {
    const segments = documentationPathSegments();
    if (segments.length !== 1) return -1;
    return pages.findIndex(
        (page) => documentationPageSlug(page) === segments[0],
    );
}

function documentationPagePath(page) {
    return new URL(
        encodeURIComponent(documentationPageSlug(page)),
        document.baseURI,
    ).pathname;
}

function endpointSlug(entry, entries = allEndpoints(state.project)) {
    return slugFor(
        entry,
        entries,
        (candidate) =>
            `${candidate?.endpoint?.method || "api"}-${candidate?.endpoint?.path || "endpoint"}`,
    );
}

function endpointPath(entry) {
    return new URL(
        `operations/${encodeURIComponent(endpointSlug(entry))}`,
        document.baseURI,
    ).pathname;
}

function schemaSlug(name, names = Object.keys(state.project?.schemas || {})) {
    return slugFor(name, names, (candidate) => candidate);
}

function schemaPath(name) {
    return new URL(
        `schemas/${encodeURIComponent(schemaSlug(name))}`,
        document.baseURI,
    ).pathname;
}

function endpointFromLocation() {
    const segments = documentationPathSegments();
    if (segments.length !== 2 || segments[0] !== "operations") return undefined;
    const entries = allEndpoints(state.project);
    return entries.find(
        (entry) => endpointSlug(entry, entries) === segments[1],
    );
}

function schemaNameFromLocation() {
    const segments = documentationPathSegments();
    if (segments.length !== 2 || segments[0] !== "schemas") return undefined;
    const names = Object.keys(state.project.schemas || {});
    return names.find((name) => schemaSlug(name, names) === segments[1]);
}

function updateDocumentationHistory(path, history) {
    if (history === "push") window.history.pushState({}, "", path);
    else if (history === "replace") window.history.replaceState({}, "", path);
}

function scrollToLocationHash() {
    if (!window.location.hash) return;
    requestAnimationFrame(() => {
        const id = decodeURIComponent(window.location.hash.slice(1));
        document.getElementById(id)?.scrollIntoView({ block: "start" });
    });
}

function selectDocumentationPage(
    index,
    { history = "push", scroll = true } = {},
) {
    const page = state.project.documentationPages?.[index];
    if (!page) return;
    updateDocumentationHistory(documentationPagePath(page), history);
    store.update({
        documentationOpen: true,
        selectedKey: undefined,
        selectedPageIndex: index,
        selectedSchemaName: undefined,
        menuOpen: false,
    });
    if (scroll) window.scrollTo({ top: 0, behavior: "auto" });
}

function selectSchema(name, { history = "push", scroll = true } = {}) {
    if (!state.project.schemas?.[name]) return;
    updateDocumentationHistory(schemaPath(name), history);
    store.update({
        selectedKey: undefined,
        selectedPageIndex: undefined,
        selectedSchemaName: name,
        menuOpen: false,
    });
    if (scroll) window.scrollTo({ top: 0, behavior: "auto" });
}

function setupTableOfContents() {
    const tableOfContents = root.querySelector("[data-table-of-contents]");
    if (!tableOfContents) return;

    const headings = [
        ...root.querySelectorAll(
            ".docs-article h1, .docs-article h2, .docs-article h3",
        ),
    ];
    const aside = tableOfContents.closest("[data-table-of-contents-aside]");
    const toggle = aside?.querySelector("[data-toggle-contents]");
    if (toggle) toggle.hidden = !headings.length;
    if (!headings.length) {
        tableOfContents.hidden = true;
        if (!toggle) aside?.classList.add("docs-aside-empty");
        return;
    }

    aside?.classList.remove("docs-aside-empty");
    tableOfContents.hidden = false;
    tableOfContents.replaceChildren();

    const headingIds = new Set();
    let selectedHeading;
    let clearSelectedHeading;
    const label = document.createElement("p");
    label.className = "eyebrow table-of-contents-label";
    label.textContent = "On this page";
    tableOfContents.append(label);

    const list = document.createElement("ol");
    list.className = "table-of-contents-list";
    headings.forEach((heading) => {
        const baseId = headingSlug(heading.textContent || "");
        let id = baseId;
        let suffix = 2;
        while (
            headingIds.has(id) ||
            (document.getElementById(id) &&
                document.getElementById(id) !== heading)
        ) {
            id = `${baseId}-${suffix++}`;
        }
        headingIds.add(id);
        heading.id = id;
        heading.classList.add("table-of-contents-target");

        const item = document.createElement("li");
        const level = Number(heading.tagName.slice(1));
        item.className = `table-of-contents-item table-of-contents-item-level-${level}`;
        const link = document.createElement("a");
        link.className = `table-of-contents-link table-of-contents-link-level-${level}`;
        link.href = `${window.location.pathname}${window.location.search}#${encodeURIComponent(id)}`;
        link.textContent = heading.textContent || "Section";
        const copy = document.createElement("button");
        copy.type = "button";
        copy.className = "section-link-copy";
        copy.dataset.copySection = link.href;
        copy.setAttribute("aria-label", `Copy link to ${link.textContent}`);
        copy.title = "Copy section link";
        copy.innerHTML = copyIcon;
        heading.append(copy);
        link.addEventListener("click", (event) => {
            if (
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
            )
                return;
            event.preventDefault();
            window.history.pushState({}, "", link.href);
            heading.scrollIntoView({ block: "start" });
            clearTimeout(clearSelectedHeading);
            selectedHeading?.classList.remove(
                "table-of-contents-target-selected",
            );
            selectedHeading = heading;
            requestAnimationFrame(() => {
                heading.classList.add("table-of-contents-target-selected");
                clearSelectedHeading = setTimeout(
                    () =>
                        heading.classList.remove(
                            "table-of-contents-target-selected",
                        ),
                    1500,
                );
            });
        });
        if (level === 3) {
            const icon = document.createElement("span");
            icon.className = "table-of-contents-subsection-icon";
            icon.setAttribute("aria-hidden", "true");
            icon.innerHTML =
                '<svg viewBox="0 0 24 24" focusable="false"><path d="M0 0h24v24H0z" fill="none"/><path fill="currentColor" d="m19.78 12.38l-4-5a1 1 0 0 0-1.56 1.24l2.7 3.38H8a1 1 0 0 1-1-1V6a1 1 0 0 0-2 0v5a3 3 0 0 0 3 3h8.92l-2.7 3.38a1 1 0 0 0 .16 1.4A1 1 0 0 0 15 19a1 1 0 0 0 .78-.38l4-5a1 1 0 0 0 0-1.24"/></svg>';
            item.append(icon);
        }
        item.append(link);
        list.append(item);
    });
    tableOfContents.append(list);
}

function setOverlayOpen(name, open) {
    state[name] = open;
    const isServerMenu = name === "serverMenuOpen";
    const overlay = root.querySelector(
        isServerMenu ? ".server-menu" : "#auth-modal",
    );
    const control = root.querySelector(
        isServerMenu ? "#server-menu-toggle" : "#authorize-btn",
    );
    if (overlay) overlay.hidden = !open;
    control?.setAttribute("aria-expanded", String(open));
}

function selectServer(url) {
    state.serverUrl = url;
    root.querySelectorAll("[data-server-url]").forEach((option) => {
        const selected = option.dataset.serverUrl === url;
        option.classList.toggle("server-menu-option-active", selected);
        option.setAttribute("aria-checked", String(selected));
    });
    const server = state.project.servers?.find(
        (candidate) => candidate.url === url,
    );
    const label = root.querySelector("#server-menu-toggle .sr-only");
    if (label)
        label.textContent = server?.description || url || "Request server";
    setOverlayOpen("serverMenuOpen", false);
    updateCurlPreview(root, state);
}

function updateSidebarWidth(width) {
    const sidebarWidth = clampSidebarWidth(width);
    state.sidebarWidth = sidebarWidth;
    const sidebarShell = root.querySelector("[data-sidebar-shell]");
    sidebarShell?.style.setProperty(
        "--muonica-sidebar-width",
        `${sidebarWidth}px`,
    );
    root.querySelector("[data-sidebar-resizer]")?.setAttribute(
        "aria-valuenow",
        String(sidebarWidth),
    );
}

function startSidebarResize(event) {
    const resizer = event.target.closest("[data-sidebar-resizer]");
    if (!resizer || (event.pointerType === "mouse" && event.button !== 0))
        return;

    const sidebarShell = resizer.closest("[data-sidebar-shell]");
    if (!sidebarShell) return;
    event.preventDefault();
    sidebarResize = {
        pointerId: event.pointerId,
        resizer,
        startX: event.clientX,
        startWidth: state.sidebarWidth,
    };
    resizer.setPointerCapture?.(event.pointerId);
    document.body.classList.add("sidebar-resizing");
}

function moveSidebarResize(event) {
    if (!sidebarResize || event.pointerId !== sidebarResize.pointerId) return;
    updateSidebarWidth(
        sidebarResize.startWidth + event.clientX - sidebarResize.startX,
    );
}

function finishSidebarResize(event) {
    if (
        !sidebarResize ||
        (event && event.pointerId !== sidebarResize.pointerId)
    )
        return;
    const { resizer, pointerId } = sidebarResize;
    try {
        resizer.releasePointerCapture?.(pointerId);
    } catch {
        /* Pointer capture may already be released. */
    }
    saveSidebarWidth(state.sidebarWidth);
    sidebarResize = undefined;
    document.body.classList.remove("sidebar-resizing");
}

function handleSidebarResizeKeydown(event) {
    const resizer = event.target.closest("[data-sidebar-resizer]");
    if (!resizer) return;
    const step = event.shiftKey ? 40 : 16;
    if (event.key === "ArrowRight")
        updateSidebarWidth(state.sidebarWidth + step);
    else if (event.key === "ArrowLeft")
        updateSidebarWidth(state.sidebarWidth - step);
    else if (event.key === "Home")
        updateSidebarWidth(Number(resizer.getAttribute("aria-valuemin")));
    else if (event.key === "End")
        updateSidebarWidth(Number(resizer.getAttribute("aria-valuemax")));
    else return;
    event.preventDefault();
    saveSidebarWidth(state.sidebarWidth);
}

root.addEventListener("pointerdown", startSidebarResize);
root.addEventListener("keydown", handleSidebarResizeKeydown);
window.addEventListener("pointermove", moveSidebarResize);
window.addEventListener("pointerup", finishSidebarResize);
window.addEventListener("pointercancel", finishSidebarResize);

function render() {
    const scrollPositions = new Map(
        [...root.querySelectorAll("[data-preserve-scroll]")].map((element) => [
            element.dataset.preserveScroll,
            element.scrollTop,
        ]),
    );
    root.innerHTML = renderShell(
        state.project,
        state.selectedEntry(),
        state.query,
        state.menuOpen,
        state.selectedState(),
    );
    root.querySelectorAll("[data-preserve-scroll]").forEach((element) => {
        element.scrollTop =
            scrollPositions.get(element.dataset.preserveScroll) || 0;
    });
    setupTableOfContents();
}

function selectEndpoint(
    key,
    focusRequest = false,
    { history = "push", scroll = true } = {},
) {
    const entry = allEndpoints(state.project).find(
        (candidate) => candidate.key === key,
    );
    if (!entry) return;
    state.endpointGroupsOpen.set(key.split(":")[0], true);
    updateDocumentationHistory(endpointPath(entry), history);
    store.update({
        selectedKey: key,
        selectedPageIndex: undefined,
        selectedSchemaName: undefined,
        menuOpen: false,
    });
    if (scroll) window.scrollTo({ top: 0, behavior: "auto" });
    if (focusRequest) focusRequestForm();
}

function focusRequestForm() {
    const panel = root.querySelector("[data-code-panel]");
    if (!panel) return;
    const firstField = [
        ...panel.querySelectorAll("input, select, textarea"),
    ].find((field) => !field.disabled && field.getClientRects().length);
    const editor = panel.querySelector("#code-json");
    if (!firstField && editor?.classList.contains("hidden")) {
        setActiveTab(panel.querySelector('[data-tab="json"]'));
    }
    const target = firstField || editor || panel.querySelector("#send-btn");
    target?.focus({ preventScroll: true });
    (target || panel).scrollIntoView({ block: "nearest" });
}

function updateSearch(input) {
    const selectionStart = input.selectionStart;
    const selectionEnd = input.selectionEnd;
    store.update({ query: input.value });
    const replacement = root.querySelector(
        state.menuOpen ? "#mobile-search" : "#search",
    );
    replacement?.focus();
    if (replacement && selectionStart !== null && selectionEnd !== null)
        replacement.setSelectionRange(selectionStart, selectionEnd);
}

function setActiveTab(button) {
    const tab = button.dataset.tab;
    state.activeTabs.set(state.selectedKey, tab);
    root.querySelector("#code-json")?.classList.toggle(
        "hidden",
        tab !== "json",
    );
    root.querySelector("#code-curl")?.classList.toggle(
        "hidden",
        tab !== "curl",
    );
    root.querySelectorAll(".code-tab").forEach((tabButton) => {
        const active = tabButton === button;
        tabButton.classList.toggle("code-tab-active", active);
        tabButton.classList.toggle("bg-ink-800", active);
        tabButton.classList.toggle("text-white", active);
        tabButton.classList.toggle("text-ink-400", !active);
    });
    if (tab === "curl") updateCurlPreview(root, state);
}

async function copyFrom(button) {
    const panel = button.closest("[data-code-panel]");
    const activeTab =
        state.activeTabs.get(state.selectedKey) ||
        (panel?.querySelector("#code-json") ? "json" : "curl");
    const text = panel
        ? (activeTab === "curl"
              ? panel.querySelector("#code-curl")?.innerText
              : panel.querySelector("#code-json")?.innerText) || ""
        : button.dataset.copy || "";
    try {
        await copyText(text);
        showCopyResult(button, true);
    } catch {
        showCopyResult(button, false);
    }
}

root.addEventListener("input", (event) => {
    const target = event.target;
    if (target.matches("#search, #mobile-search")) return updateSearch(target);
    if (target.matches("#code-json")) {
        state.requestBodies.set(state.selectedKey, editorText(target));
        validateEditor(root);
        updateCurlPreview(root, state);
    }
    if (target.matches("[data-parameter-key]")) updateCurlPreview(root, state);
});

root.addEventListener("change", (event) => {
    if (event.target.matches("[data-multipart-part]"))
        updateCurlPreview(root, state);
    if (event.target.matches("[data-security-group]")) {
        state.securityGroupIndexes.set(
            state.selectedKey,
            Number(event.target.value),
        );
        render();
    }
});

root.addEventListener(
    "blur",
    (event) => {
        const editor = event.target;
        if (!editor.matches("#code-json")) return;
        try {
            const formatted = JSON.stringify(
                JSON.parse(editorText(editor)),
                null,
                2,
            );
            state.requestBodies.set(state.selectedKey, formatted);
            editor.innerHTML = highlightedJson(formatted);
            root.querySelector("#json-error")?.classList.add("hidden");
            updateCurlPreview(root, state);
        } catch {
            // Preserve invalid in-progress JSON.
        }
    },
    true,
);

root.addEventListener(
    "toggle",
    (event) => {
        const disclosure = event.target;
        if (disclosure.matches("[data-schema-section]"))
            state.schemasOpen = disclosure.open;
    },
    true,
);

const navigationSummarySelector =
    "[data-documentation-section] > summary, [data-endpoint-group] > summary";

root.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    if (!event.target.matches(navigationSummarySelector)) return;
    event.preventDefault();
    if (!event.repeat) event.target.click();
});

root.addEventListener("click", async (event) => {
    const navigationSummary = event.target.closest(navigationSummarySelector);
    if (navigationSummary) {
        event.preventDefault();
        const group = navigationSummary.parentElement;
        const groupKey = group.dataset.endpointGroup;
        const open = !group.open;
        if (!state.query.trim()) {
            if (groupKey === undefined) state.documentationOpen = open;
            else state.endpointGroupsOpen.set(groupKey, open);
        }
        const selector =
            groupKey === undefined
                ? "[data-documentation-section]"
                : `[data-endpoint-group="${groupKey}"]`;
        root.querySelectorAll(selector).forEach((disclosure) => {
            disclosure.open = open;
        });
        return;
    }
    const button = event.target.closest("button");
    if (!button) return;
    if (button.matches("#menu-toggle"))
        return store.update({ menuOpen: !state.menuOpen });
    if (button.matches("#server-menu-toggle"))
        return setOverlayOpen("serverMenuOpen", !state.serverMenuOpen);
    if (button.matches("[data-server-url]"))
        return selectServer(button.dataset.serverUrl);
    if (button.matches(".endpoint-link"))
        return selectEndpoint(button.dataset.endpoint);
    if (button.matches(".documentation-page-link"))
        return selectDocumentationPage(
            Number(button.dataset.documentationPage),
        );
    if (button.matches("[data-page-endpoint]"))
        return selectEndpoint(button.dataset.pageEndpoint);
    if (button.matches("[data-page-try]"))
        return selectEndpoint(button.dataset.pageTry, true);
    if (button.matches("[data-try-request]")) return focusRequestForm();
    if (button.matches("[data-toggle-contents]")) {
        button.setAttribute(
            "aria-expanded",
            String(button.getAttribute("aria-expanded") !== "true"),
        );
        return;
    }
    if (button.matches(".schema-link"))
        return selectSchema(button.dataset.schema);
    if (button.matches("[data-optional-parameters-toggle]")) {
        state.optionalParametersOpen.set(
            state.selectedKey,
            !state.optionalParametersOpen.get(state.selectedKey),
        );
        return render();
    }
    if (button.matches(".code-tab")) return setActiveTab(button);
    if (button.matches("#send-btn")) return sendRequest(root, state);
    if (button.matches("[data-diagram-render]")) return renderDiagram(button);
    if (button.matches(".copy-code")) return copyFrom(button);
    if (button.matches(".copy-response, [data-copy-section]")) {
        try {
            await copyText(
                button.dataset.copySection ?? button.dataset.responseBody ?? "",
            );
            showCopyResult(button, true);
        } catch {
            showCopyResult(button, false);
        }
        return;
    }
    if (button.matches("#authorize-btn")) {
        setOverlayOpen("authorizationModalOpen", true);
        root.querySelector("[data-auth-scheme]")?.focus();
        return;
    }
    if (button.matches("#auth-close, #auth-cancel"))
        return setOverlayOpen("authorizationModalOpen", false);
    if (button.matches("#clear-authorization")) {
        state.authorization = clearAuthorization();
        render();
        root.querySelector("[data-auth-scheme]")?.focus();
        return;
    }
    if (button.matches("[data-auth-toggle]")) {
        const input = root.querySelector(`#${button.dataset.authToggle}`);
        if (input) {
            const visible = input.type === "text";
            input.type = visible ? "password" : "text";
            button.textContent = visible ? "Show" : "Hide";
        }
    }
});

root.addEventListener("click", (event) => {
    if (event.target.matches("[data-auth-backdrop]"))
        setOverlayOpen("authorizationModalOpen", false);
    if (!event.target.closest(".server-menu-wrap") && state.serverMenuOpen)
        setOverlayOpen("serverMenuOpen", false);
});

root.addEventListener("submit", (event) => {
    if (!event.target.matches("#authorization-form")) return;
    event.preventDefault();
    const values = {};
    root.querySelectorAll("[data-auth-scheme]").forEach((input) => {
        values[input.dataset.authScheme] = input.value;
    });
    state.authorization = saveAuthorization(values);
    state.authorizationModalOpen = false;
    render();
});

window.addEventListener("keydown", (event) => {
    if (
        event.key === "Escape" &&
        (state.authorizationModalOpen || state.menuOpen || state.serverMenuOpen)
    ) {
        if (state.authorizationModalOpen)
            return setOverlayOpen("authorizationModalOpen", false);
        if (state.menuOpen) return store.update({ menuOpen: false });
        return setOverlayOpen("serverMenuOpen", false);
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        root.querySelector("#search")?.focus();
    }
});

window.addEventListener("popstate", () => {
    const pages = state.project?.documentationPages || [];
    const pageIndex = documentationPageIndexFromLocation(pages);
    if (pageIndex >= 0)
        selectDocumentationPage(pageIndex, { history: "none", scroll: false });
    else {
        const endpoint = endpointFromLocation();
        const schemaName = schemaNameFromLocation();
        if (endpoint)
            selectEndpoint(endpoint.key, false, {
                history: "none",
                scroll: false,
            });
        else if (schemaName)
            selectSchema(schemaName, { history: "none", scroll: false });
        else if (pages.length)
            selectDocumentationPage(0, { history: "replace", scroll: false });
        else
            selectEndpoint(allEndpoints(state.project)[0]?.key, false, {
                history: "replace",
                scroll: false,
            });
    }
    scrollToLocationHash();
});

async function start() {
    root.innerHTML =
        '<div class="grid min-h-screen place-items-center text-ink-400">Loading documentation…</div>';
    try {
        state.project = await loadProject();
        state.serverUrl = state.project.servers?.[0]?.url;
        const pageIndex = documentationPageIndexFromLocation(
            state.project.documentationPages || [],
        );
        if (pageIndex >= 0) state.selectedPageIndex = pageIndex;
        else {
            const endpoint = endpointFromLocation();
            const schemaName = schemaNameFromLocation();
            if (endpoint) state.selectedKey = endpoint.key;
            else if (schemaName) state.selectedSchemaName = schemaName;
            else if (state.project.documentationPages?.length) {
                state.selectedPageIndex = 0;
                updateDocumentationHistory(
                    documentationPagePath(state.project.documentationPages[0]),
                    "replace",
                );
            } else {
                const firstEndpoint = allEndpoints(state.project)[0];
                state.selectedKey = firstEndpoint?.key;
                if (firstEndpoint)
                    updateDocumentationHistory(
                        endpointPath(firstEndpoint),
                        "replace",
                    );
            }
        }
        render();
        scrollToLocationHash();
    } catch (error) {
        root.innerHTML = `<main class="grid min-h-screen place-items-center p-6"><section class="max-w-md rounded-xl border border-ink-800 bg-ink-900 p-6"><h1 class="text-xl font-bold text-white">Documentation unavailable</h1><p class="mt-2 text-ink-400">${escapeHtml(error.message)}</p><button class="mt-5 rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand/90 transition-colors" onclick="location.reload()" type="button">Try again</button></section></main>`;
    }
}

start();
