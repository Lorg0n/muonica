import {allEndpoints, clearAuthorization, loadAuthorization, loadProject, saveAuthorization} from "./api.js";
import {escapeHtml, highlightedJson, renderShell} from "./render.js";
import {copyText, showCopyResult} from "./lib/clipboard.js";
import {renderDiagram} from "./features/diagrams.js";
import {editorText, sendRequest, updateCurlPreview, validateEditor} from "./features/request.js";
import {clampSidebarWidth, loadSidebarWidth, saveSidebarWidth} from "./state/sidebar.js";
import {createStore} from "./state/store.js";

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
    selectedSchemaName: undefined,
    sidebarWidth: loadSidebarWidth(),
    selectedEntry() { return allEndpoints(this.project).find(item => item.key === this.selectedKey); },
    selectedState() {
        return {
            requestBody: this.requestBodies.get(this.selectedKey),
            parameterValues: this.parameterValues.get(this.selectedKey),
            optionalParametersOpen: this.optionalParametersOpen.get(this.selectedKey) || false,
            activeTab: this.activeTabs.get(this.selectedKey) || "json",
            securityGroupIndex: this.securityGroupIndexes.get(this.selectedKey) || 0,
            schemasOpen: this.schemasOpen,
            selectedSchemaName: this.selectedSchemaName,
            selectedPageIndex: this.selectedPageIndex,
            sidebarWidth: this.sidebarWidth,
            authorization: this.authorization,
            authorizationModalOpen: this.authorizationModalOpen,
            serverUrl: this.serverUrl,
            serverMenuOpen: this.serverMenuOpen
        };
    }
};

const store = createStore(state, render);
let sidebarResize;
let tableOfContentsScrollListener;

function headingSlug(value) {
    const slug = value.toLowerCase()
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
        .replace(/^-+|-+$/g, "");
    return slug || "section";
}

function setupTableOfContents() {
    if (tableOfContentsScrollListener) window.removeEventListener("scroll", tableOfContentsScrollListener);
    tableOfContentsScrollListener = undefined;

    const tableOfContents = root.querySelector("[data-table-of-contents]");
    if (!tableOfContents) return;

    const headings = [...root.querySelectorAll(".docs-article h2, .docs-article h3")];
    const aside = tableOfContents.closest("[data-table-of-contents-aside]");
    if (!headings.length) {
        tableOfContents.hidden = true;
        aside?.classList.add("docs-aside-empty");
        return;
    }

    aside?.classList.remove("docs-aside-empty");
    tableOfContents.hidden = false;
    tableOfContents.replaceChildren();

    const headingIds = new Set();
    const links = new Map();
    const label = document.createElement("p");
    label.className = "eyebrow table-of-contents-label";
    label.textContent = "On this page";
    tableOfContents.append(label);

    const list = document.createElement("ol");
    list.className = "table-of-contents-list";
    headings.forEach(heading => {
        const baseId = headingSlug(heading.textContent || "");
        let id = baseId;
        let suffix = 2;
        while (headingIds.has(id) || (document.getElementById(id) && document.getElementById(id) !== heading)) {
            id = `${baseId}-${suffix++}`;
        }
        headingIds.add(id);
        heading.id = id;
        heading.classList.add("table-of-contents-target");

        const item = document.createElement("li");
        const link = document.createElement("a");
        link.className = `table-of-contents-link${heading.tagName === "H3" ? " table-of-contents-link-nested" : ""}`;
        link.href = `#${id}`;
        link.textContent = heading.textContent || "Section";
        item.append(link);
        list.append(item);
        links.set(heading, link);
    });
    tableOfContents.append(list);

    const setActiveHeading = heading => {
        links.forEach((link, candidate) => {
            const active = candidate === heading;
            link.classList.toggle("table-of-contents-link-active", active);
            if (active) link.setAttribute("aria-current", "location");
            else link.removeAttribute("aria-current");
        });
    };

    const updateActiveHeading = () => {
        const activationLine = 112;
        const reachedHeadings = headings.filter(heading => heading.getBoundingClientRect().top <= activationLine);
        const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1;
        const lastHeading = headings[headings.length - 1];
        const lastReachedHeading = reachedHeadings[reachedHeadings.length - 1];
        setActiveHeading(atBottom ? lastHeading : lastReachedHeading || headings[0]);
    };

    let animationFrame;
    tableOfContentsScrollListener = () => {
        if (animationFrame !== undefined) return;
        animationFrame = window.requestAnimationFrame(() => {
            animationFrame = undefined;
            updateActiveHeading();
        });
    };
    window.addEventListener("scroll", tableOfContentsScrollListener, {passive: true});
    updateActiveHeading();
}

function setOverlayOpen(name, open) {
    state[name] = open;
    const isServerMenu = name === "serverMenuOpen";
    const overlay = root.querySelector(isServerMenu ? ".server-menu" : "#auth-modal");
    const control = root.querySelector(isServerMenu ? "#server-menu-toggle" : "#authorize-btn");
    if (overlay) overlay.hidden = !open;
    control?.setAttribute("aria-expanded", String(open));
}

function selectServer(url) {
    state.serverUrl = url;
    root.querySelectorAll("[data-server-url]").forEach(option => {
        const selected = option.dataset.serverUrl === url;
        option.classList.toggle("server-menu-option-active", selected);
        option.setAttribute("aria-checked", String(selected));
    });
    const server = state.project.servers?.find(candidate => candidate.url === url);
    const label = root.querySelector("#server-menu-toggle .sr-only");
    if (label) label.textContent = server?.description || url || "Request server";
    setOverlayOpen("serverMenuOpen", false);
    updateCurlPreview(root, state);
}

function updateSidebarWidth(width) {
    const sidebarWidth = clampSidebarWidth(width);
    state.sidebarWidth = sidebarWidth;
    const sidebarShell = root.querySelector("[data-sidebar-shell]");
    sidebarShell?.style.setProperty("--muonica-sidebar-width", `${sidebarWidth}px`);
    root.querySelector("[data-sidebar-resizer]")?.setAttribute("aria-valuenow", String(sidebarWidth));
}

function startSidebarResize(event) {
    const resizer = event.target.closest("[data-sidebar-resizer]");
    if (!resizer || (event.pointerType === "mouse" && event.button !== 0)) return;

    const sidebarShell = resizer.closest("[data-sidebar-shell]");
    if (!sidebarShell) return;
    event.preventDefault();
    sidebarResize = {
        pointerId: event.pointerId,
        resizer,
        startX: event.clientX,
        startWidth: state.sidebarWidth
    };
    resizer.setPointerCapture?.(event.pointerId);
    document.body.classList.add("sidebar-resizing");
}

function moveSidebarResize(event) {
    if (!sidebarResize || event.pointerId !== sidebarResize.pointerId) return;
    updateSidebarWidth(sidebarResize.startWidth + event.clientX - sidebarResize.startX);
}

function finishSidebarResize(event) {
    if (!sidebarResize || (event && event.pointerId !== sidebarResize.pointerId)) return;
    const {resizer, pointerId} = sidebarResize;
    try { resizer.releasePointerCapture?.(pointerId); } catch { /* Pointer capture may already be released. */ }
    saveSidebarWidth(state.sidebarWidth);
    sidebarResize = undefined;
    document.body.classList.remove("sidebar-resizing");
}

function handleSidebarResizeKeydown(event) {
    const resizer = event.target.closest("[data-sidebar-resizer]");
    if (!resizer) return;
    const step = event.shiftKey ? 40 : 16;
    if (event.key === "ArrowRight") updateSidebarWidth(state.sidebarWidth + step);
    else if (event.key === "ArrowLeft") updateSidebarWidth(state.sidebarWidth - step);
    else if (event.key === "Home") updateSidebarWidth(Number(resizer.getAttribute("aria-valuemin")));
    else if (event.key === "End") updateSidebarWidth(Number(resizer.getAttribute("aria-valuemax")));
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
    const scrollPositions = new Map([...root.querySelectorAll("[data-preserve-scroll]")]
        .map(element => [element.dataset.preserveScroll, element.scrollTop]));
    root.innerHTML = renderShell(state.project, state.selectedEntry(), state.query, state.menuOpen, state.selectedState());
    root.querySelectorAll("[data-preserve-scroll]").forEach(element => {
        element.scrollTop = scrollPositions.get(element.dataset.preserveScroll) || 0;
    });
    setupTableOfContents();
}

function selectEndpoint(key, focusRequest = false) {
    store.update({selectedKey: key, selectedPageIndex: undefined, selectedSchemaName: undefined, menuOpen: false});
    if (!focusRequest) return;
    const panel = root.querySelector("[data-code-panel]");
    panel?.scrollIntoView({behavior: "smooth", block: "start"});
    root.querySelector("#send-btn")?.focus({preventScroll: true});
}

function updateSearch(input) {
    const selectionStart = input.selectionStart;
    const selectionEnd = input.selectionEnd;
    store.update({query: input.value});
    const replacement = root.querySelector(state.menuOpen ? "#mobile-search" : "#search");
    replacement?.focus();
    if (replacement && selectionStart !== null && selectionEnd !== null) replacement.setSelectionRange(selectionStart, selectionEnd);
}

function setActiveTab(button) {
    const tab = button.dataset.tab;
    state.activeTabs.set(state.selectedKey, tab);
    root.querySelector("#code-json")?.classList.toggle("hidden", tab !== "json");
    root.querySelector("#code-curl")?.classList.toggle("hidden", tab !== "curl");
    root.querySelectorAll(".code-tab").forEach(tabButton => {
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
    const activeTab = state.activeTabs.get(state.selectedKey) || (panel?.querySelector("#code-json") ? "json" : "curl");
    const text = panel
        ? (activeTab === "curl" ? panel.querySelector("#code-curl")?.innerText : panel.querySelector("#code-json")?.innerText) || ""
        : button.dataset.copy || "";
    try { await copyText(text); showCopyResult(button, true); }
    catch { showCopyResult(button, false); }
}

root.addEventListener("input", event => {
    const target = event.target;
    if (target.matches("#search, #mobile-search")) return updateSearch(target);
    if (target.matches("#code-json")) {
        state.requestBodies.set(state.selectedKey, editorText(target));
        validateEditor(root);
        updateCurlPreview(root, state);
    }
    if (target.matches("[data-parameter-key]")) updateCurlPreview(root, state);
});

root.addEventListener("change", event => {
    if (event.target.matches("[data-multipart-part]")) updateCurlPreview(root, state);
    if (event.target.matches("[data-security-group]")) {
        state.securityGroupIndexes.set(state.selectedKey, Number(event.target.value));
        render();
    }
});

root.addEventListener("blur", event => {
    const editor = event.target;
    if (!editor.matches("#code-json")) return;
    try {
        const formatted = JSON.stringify(JSON.parse(editorText(editor)), null, 2);
        state.requestBodies.set(state.selectedKey, formatted);
        editor.innerHTML = highlightedJson(formatted);
        root.querySelector("#json-error")?.classList.add("hidden");
        updateCurlPreview(root, state);
    } catch {
        // Preserve invalid in-progress JSON.
    }
}, true);

root.addEventListener("toggle", event => {
    const disclosure = event.target;
    if (disclosure.matches("[data-schema-section]")) state.schemasOpen = disclosure.open;
}, true);

root.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (!button) return;
    if (button.matches("#menu-toggle")) return store.update({menuOpen: !state.menuOpen});
    if (button.matches("#server-menu-toggle")) return setOverlayOpen("serverMenuOpen", !state.serverMenuOpen);
    if (button.matches("[data-server-url]")) return selectServer(button.dataset.serverUrl);
    if (button.matches(".endpoint-link")) return selectEndpoint(button.dataset.endpoint);
    if (button.matches(".documentation-page-link")) return store.update({selectedKey: undefined, selectedPageIndex: Number(button.dataset.documentationPage), selectedSchemaName: undefined, menuOpen: false});
    if (button.matches("[data-page-endpoint]")) return selectEndpoint(button.dataset.pageEndpoint);
    if (button.matches("[data-page-try]")) return selectEndpoint(button.dataset.pageTry, true);
    if (button.matches(".schema-link")) return store.update({selectedKey: undefined, selectedPageIndex: undefined, selectedSchemaName: button.dataset.schema, menuOpen: false});
    if (button.matches("[data-optional-parameters-toggle]")) {
        state.optionalParametersOpen.set(state.selectedKey, !state.optionalParametersOpen.get(state.selectedKey));
        return render();
    }
    if (button.matches(".code-tab")) return setActiveTab(button);
    if (button.matches("#send-btn")) return sendRequest(root, state);
    if (button.matches("[data-diagram-render]")) return renderDiagram(button);
    if (button.matches(".copy-code")) return copyFrom(button);
    if (button.matches(".copy-response")) {
        try { await copyText(root.querySelector("#response-body")?.innerText || ""); showCopyResult(button, true); }
        catch { showCopyResult(button, false); }
        return;
    }
    if (button.matches("#authorize-btn")) {
        setOverlayOpen("authorizationModalOpen", true);
        root.querySelector("[data-auth-scheme]")?.focus();
        return;
    }
    if (button.matches("#auth-close, #auth-cancel")) return setOverlayOpen("authorizationModalOpen", false);
    if (button.matches("#clear-authorization")) {
        state.authorization = clearAuthorization();
        render();
        root.querySelector("[data-auth-scheme]")?.focus();
        return;
    }
    if (button.matches("[data-auth-toggle]")) {
        const input = root.querySelector(`#${button.dataset.authToggle}`);
        if (input) { const visible = input.type === "text"; input.type = visible ? "password" : "text"; button.textContent = visible ? "Show" : "Hide"; }
    }
});

root.addEventListener("click", event => {
    if (event.target.matches("[data-auth-backdrop]")) setOverlayOpen("authorizationModalOpen", false);
    if (!event.target.closest(".server-menu-wrap") && state.serverMenuOpen) setOverlayOpen("serverMenuOpen", false);
});

root.addEventListener("submit", event => {
    if (!event.target.matches("#authorization-form")) return;
    event.preventDefault();
    const values = {};
    root.querySelectorAll("[data-auth-scheme]").forEach(input => { values[input.dataset.authScheme] = input.value; });
    state.authorization = saveAuthorization(values);
    state.authorizationModalOpen = false;
    render();
});

window.addEventListener("keydown", event => {
    if (event.key === "Escape" && (state.authorizationModalOpen || state.menuOpen || state.serverMenuOpen)) {
        if (state.authorizationModalOpen) return setOverlayOpen("authorizationModalOpen", false);
        if (state.menuOpen) return store.update({menuOpen: false});
        return setOverlayOpen("serverMenuOpen", false);
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        root.querySelector("#search")?.focus();
    }
});

async function start() {
    root.innerHTML = '<div class="grid min-h-screen place-items-center text-ink-400">Loading documentation…</div>';
    try {
        state.project = await loadProject();
        state.serverUrl = state.project.servers?.[0]?.url;
        if (state.project.documentationPages?.length) state.selectedPageIndex = 0;
        else state.selectedKey = allEndpoints(state.project)[0]?.key;
        render();
    } catch (error) {
        root.innerHTML = `<main class="grid min-h-screen place-items-center p-6"><section class="max-w-md rounded-xl border border-ink-800 bg-ink-900 p-6"><h1 class="text-xl font-bold text-white">Documentation unavailable</h1><p class="mt-2 text-ink-400">${escapeHtml(error.message)}</p><button class="mt-5 rounded-lg bg-brand px-4 py-2 text-sm font-bold text-white hover:bg-brand/90 transition-colors" onclick="location.reload()" type="button">Try again</button></section></main>`;
    }
}

start();
