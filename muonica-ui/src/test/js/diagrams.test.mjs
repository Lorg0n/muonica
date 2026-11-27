import assert from "node:assert/strict";
import test from "node:test";
import {
    renderDiagram,
    renderMermaidDiagrams,
    toggleDiagramSource,
} from "../../main/resources/META-INF/muonica/js/features/diagrams.js";

function fixture(renderer = "mermaid") {
    const output = {
        innerHTML: "",
        classList: {
            hidden: true,
            add() {
                this.hidden = true;
            },
            remove() {
                this.hidden = false;
            },
        },
    };
    const source = { textContent: "flowchart LR\n A --> B", hidden: true };
    const status = { textContent: "" };
    const container = {
        isConnected: true,
        querySelector: (selector) =>
            ({
                ".diagram-source": source,
                ".diagram-output": output,
                ".diagram-status": status,
            })[selector],
    };
    const button = {
        dataset: { diagramRender: renderer },
        textContent: "Render",
        closest: () => container,
    };
    return { button, output, source, status };
}

test("custom Mermaid renderers take precedence and receive the source", async () => {
    const f = fixture();
    globalThis.muonicaDiagramRenderers = {
        mermaid: (source, output) => {
            assert.equal(source, f.source.textContent);
            output.innerHTML = "rendered";
        },
    };
    try {
        await renderDiagram(f.button);
        assert.equal(f.output.innerHTML, "rendered");
        assert.equal(f.output.classList.hidden, false);
        assert.equal(f.source.hidden, true);
        assert.equal(f.status.textContent, "");
    } finally {
        delete globalThis.muonicaDiagramRenderers;
    }
});

test("custom non-Mermaid renderers reveal their output alongside the source", async () => {
    const f = fixture("custom");
    f.source.hidden = false;
    globalThis.muonicaDiagramRenderers = {
        custom: (source, output) => {
            output.innerHTML = "custom diagram";
        },
    };
    try {
        await renderDiagram(f.button);
        assert.equal(f.source.hidden, false);
        assert.equal(f.output.innerHTML, "custom diagram");
        assert.equal(f.output.classList.hidden, false);
        assert.equal(f.button.textContent, "Rendered");
    } finally {
        delete globalThis.muonicaDiagramRenderers;
    }
});

test("a renderer failure exposes source and an accessible status", async () => {
    const f = fixture();
    globalThis.muonicaDiagramRenderers = {
        mermaid: () => {
            throw new Error("invalid");
        },
    };
    try {
        await renderDiagram(f.button);
        assert.equal(f.source.hidden, false);
        assert.equal(f.output.classList.hidden, true);
        assert.match(f.status.textContent, /Unable to render/);
    } finally {
        delete globalThis.muonicaDiagramRenderers;
    }
});

test("automatic rendering selects only Mermaid blocks", () => {
    let selector;
    renderMermaidDiagrams({
        querySelectorAll(value) {
            selector = value;
            return [];
        },
    });
    assert.equal(selector, '[data-diagram="mermaid"] [data-diagram-render]');
});

test("source button switches between the diagram and source", () => {
    const source = { hidden: true };
    const output = {
        classList: {
            hidden: false,
            toggle(name, value) {
                this.hidden = value;
            },
        },
    };
    const button = {
        closest: () => ({
            querySelector: (selector) =>
                selector === ".diagram-source" ? source : output,
        }),
        setAttribute(name, value) {
            this[name] = value;
        },
    };
    toggleDiagramSource(button);
    assert.equal(source.hidden, false);
    assert.equal(output.classList.hidden, true);
    assert.equal(button["aria-pressed"], "true");
    assert.equal(button["aria-label"], "Show diagram");
    toggleDiagramSource(button);
    assert.equal(source.hidden, true);
    assert.equal(output.classList.hidden, false);
    assert.equal(button["aria-pressed"], "false");
    assert.equal(button["aria-label"], "Show source");
});
