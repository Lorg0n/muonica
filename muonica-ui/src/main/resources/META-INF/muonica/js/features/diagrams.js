let mermaidRuntime;
let nextDiagramId = 0;

function loadMermaid() {
    if (!mermaidRuntime) {
        mermaidRuntime = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = new URL(
                "../../vendor/mermaid.min.js",
                import.meta.url,
            ).href;
            script.onload = () => {
                const mermaid = globalThis.mermaid;
                if (!mermaid)
                    return reject(new Error("Mermaid is unavailable"));
                mermaid.initialize({
                    startOnLoad: false,
                    securityLevel: "strict",
                    theme: "dark",
                });
                resolve(mermaid);
            };
            script.onerror = () =>
                reject(new Error("Mermaid could not be loaded"));
            document.head.append(script);
        }).catch((error) => {
            mermaidRuntime = undefined;
            throw error;
        });
    }
    return mermaidRuntime;
}

async function renderMermaid(source, output) {
    const mermaid = await loadMermaid();
    const id = `muonica-mermaid-${++nextDiagramId}`;
    try {
        const { svg } = await mermaid.render(id, source);
        if (output.isConnected) output.innerHTML = svg;
    } finally {
        // Mermaid can leave a temporary error element in the document on failure.
        document.getElementById(`d${id}`)?.remove();
    }
}

export async function renderDiagram(button) {
    const container = button.closest("[data-diagram]");
    const renderer = button.dataset.diagramRender;
    const sourceElement = container?.querySelector(".diagram-source");
    const source = sourceElement?.textContent || "";
    const output = container?.querySelector(".diagram-output");
    const custom = globalThis.muonicaDiagramRenderers?.[renderer];
    const render =
        typeof custom === "function"
            ? custom
            : renderer === "mermaid"
              ? renderMermaid
              : null;
    if (!render || !output) {
        button.textContent = "Source shown below";
        return;
    }
    const status = container.querySelector(".diagram-status");
    if (renderer !== "mermaid" || !sourceElement || sourceElement.hidden)
        output.classList.remove("hidden");
    output.innerHTML = "";
    if (status) status.textContent = "Rendering diagram…";
    try {
        await render(source, output);
        if (!container.isConnected) return;
        if (status) status.textContent = "";
        button.textContent = "Rendered";
    } catch {
        if (!container.isConnected) return;
        output.innerHTML = "";
        output.classList.add("hidden");
        if (sourceElement) sourceElement.hidden = false;
        const sourceToggle = container.querySelector(
            "[data-diagram-source-toggle]",
        );
        if (sourceToggle) {
            updateSourceToggle(sourceToggle, true);
            sourceToggle.disabled = true;
        }
        if (status)
            status.textContent =
                "Unable to render diagram. Check the source below.";
        button.textContent = "Source shown below";
    }
}

export function renderMermaidDiagrams(root) {
    root.querySelectorAll(
        '[data-diagram="mermaid"] [data-diagram-render]',
    ).forEach(renderDiagram);
}

function updateSourceToggle(button, expanded) {
    button.setAttribute("aria-pressed", String(expanded));
    const label = expanded ? "Show diagram" : "Show source";
    button.setAttribute("aria-label", label);
    button.setAttribute("title", label);
}

export function toggleDiagramSource(button) {
    const container = button.closest("[data-diagram]");
    const source = container?.querySelector(".diagram-source");
    const output = container?.querySelector(".diagram-output");
    if (!source || !output) return;
    source.hidden = !source.hidden;
    output.classList.toggle("hidden", !source.hidden);
    updateSourceToggle(button, !source.hidden);
}
