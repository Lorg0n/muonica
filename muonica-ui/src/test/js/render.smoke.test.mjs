import assert from "node:assert/strict";
import test from "node:test";

import {
    authorizationForEndpoint,
    clearAuthorization,
    endpointParametersForRequest,
    loadAuthorization,
    normalizeBearerToken,
    saveAuthorization,
    sendEndpointRequest,
    securityGroupsFor,
} from "../../main/resources/META-INF/muonica/js/api.js";
import {
    curlFor,
    pathValuesFor,
    renderMarkdown,
    documentationBlocks,
    renderShell,
    requestExamples,
} from "../../main/resources/META-INF/muonica/js/render.js";
import {
    documentationStatusLabels,
    documentationStatuses,
} from "../../main/resources/META-INF/muonica/js/components/common.js";
import { validateParameters } from "../../main/resources/META-INF/muonica/js/features/request.js";

const withoutHighlighting = (example) => example.replace(/<\/?span[^>]*>/g, "");

test("endpoint groups reveal the current operation and search matches", () => {
    const group = project.groups[0];
    const selected = { group, endpoint: group.endpoints[0], key: "0:0" };
    const collapsed = { endpointGroupsOpen: new Map([["0", false]]) };
    assert.match(
        renderShell(project, undefined, ""),
        /data-endpoint-group="0">/,
    );
    assert.match(
        renderShell(project, selected, ""),
        /data-endpoint-group="0" open>/,
    );
    assert.match(
        renderShell(project, selected, "", false, collapsed),
        /data-endpoint-group="0">/,
    );
    assert.equal(
        [
            ...renderShell(
                project,
                selected,
                "/users",
                true,
                collapsed,
            ).matchAll(/data-endpoint-group="0" open>/g),
        ].length,
        2,
    );
});

test("navigation counts the operations and pages shown by search", () => {
    const fixture = {
        ...project,
        groups: [
            {
                name: "Reports",
                endpoints: [
                    { path: "/reports/daily" },
                    { path: "/reports/monthly" },
                ],
            },
        ],
        documentationPages: [
            ...project.documentationPages,
            { title: "Daily reports" },
        ],
    };
    const state = { documentationOpen: false };
    const initial = renderShell(fixture, undefined, "", false, state);
    assert.match(initial, /data-documentation-section>/);
    assert.match(initial, /Reports<\/span>\s*<span class="navigation-count">2/);
    assert.match(
        initial,
        /Documentation<\/span>\s*<span class="navigation-count">2/,
    );

    const filtered = renderShell(fixture, undefined, "daily", true, state);
    assert.equal(
        [...filtered.matchAll(/data-documentation-section open>/g)].length,
        2,
    );
    assert.match(
        filtered,
        /Reports<\/span>\s*<span class="navigation-count">1/,
    );
    assert.match(
        filtered,
        /Documentation<\/span>\s*<span class="navigation-count">1/,
    );
    assert.doesNotMatch(
        filtered,
        /data-documentation-page="0"|data-endpoint="0:1"/,
    );
});

const project = {
    name: "Muonica demo",
    version: "1.0",
    schemas: {
        UserResponse: {
            type: "object",
            description: "A user returned by the API.",
            requiredProperties: ["id", "role"],
            properties: {
                id: { type: "string", format: "uuid" },
                role: { type: "string", enumValues: ["ADMIN", "MEMBER"] },
                addresses: { type: "array", items: { ref: "Address" } },
            },
        },
        Address: {
            type: "object",
            properties: {
                city: {
                    type: "string",
                    minLength: 2,
                    maxLength: 100,
                    pattern: "[A-Za-z ]+",
                },
            },
        },
    },
    securitySchemes: [
        {
            name: "bearerAuth",
            type: "HTTP",
            scheme: "bearer",
            bearerFormat: "JWT",
            parameterName: "Authorization",
            parameterLocation: "HEADER",
        },
    ],
    documentationPages: [
        {
            title: "Getting started",
            blocks: [
                {
                    type: "markdown",
                    content: "# Start here",
                    attributes: {},
                    origin: "USER",
                },
                {
                    type: "endpoint",
                    content: "",
                    attributes: { method: "GET", path: "/users/{id}" },
                    origin: "USER",
                },
            ],
            warnings: [],
        },
    ],
    groups: [
        {
            name: "Users",
            endpoints: [
                {
                    method: "GET",
                    path: "/users/{id}",
                    summary: "Get user",
                    description: "Returns the full user record.",
                    badges: ["ADMIN", "beta", "custom <tag>", "admin"],
                    parameters: [
                        {
                            name: "id",
                            location: "PATH",
                            required: true,
                            description: "Numeric user identifier.",
                            schema: { type: "integer", format: "int64" },
                        },
                        {
                            name: "includeInactive",
                            location: "QUERY",
                            required: false,
                            description: "Include inactive users.",
                            schema: { type: "boolean" },
                        },
                        {
                            name: "X-Request-Id",
                            location: "HEADER",
                            required: false,
                            description: "Request correlation id.",
                            schema: { type: "string" },
                        },
                        {
                            name: "theme",
                            location: "COOKIE",
                            required: false,
                            description: "Preferred theme.",
                            schema: { type: "string" },
                        },
                    ],
                    request: {
                        description: "Send a JSON request to this endpoint.",
                        content: {
                            "application/json": {
                                type: "object",
                                properties: { include: { type: "boolean" } },
                            },
                        },
                    },
                    responses: [
                        {
                            statusCode: "200",
                            description: "User returned",
                            content: {
                                "application/json": {
                                    type: "object",
                                    properties: { id: { type: "integer" } },
                                },
                            },
                        },
                        {
                            statusCode: "404",
                            description: "User not found",
                            content: {},
                        },
                    ],
                    securityRequirements: ["bearerAuth"],
                    documentationBlocks: [
                        {
                            type: "markdown",
                            content: "Returns the full user record.",
                            attributes: {},
                            origin: "USER",
                        },
                        {
                            type: "notice",
                            content: "Deleted users are not returned.",
                            attributes: { level: "warning" },
                            origin: "USER",
                        },
                        {
                            type: "slot",
                            content: "",
                            attributes: { name: "responses" },
                            origin: "GENERATED",
                        },
                        {
                            type: "slot",
                            content: "",
                            attributes: { name: "request" },
                            origin: "GENERATED",
                        },
                        {
                            type: "slot",
                            content: "",
                            attributes: { name: "parameters" },
                            origin: "GENERATED",
                        },
                        {
                            type: "slot",
                            content: "",
                            attributes: { name: "security" },
                            origin: "GENERATED",
                        },
                        {
                            type: "diagram",
                            content: "A -> B: request",
                            attributes: { renderer: "sequence" },
                            origin: "USER",
                        },
                    ],
                },
            ],
        },
    ],
};

test("renders markdown as editorial content", () => {
    const html = renderMarkdown(
        '## Details\n\nUse **this** value.\n\n> Keep it stable.\n\n```json\n{"ok": true}\n```',
    );

    assert.match(html, /<h2/);
    assert.match(html, /<strong>this<\/strong>/);
    assert.match(html, /<blockquote>/);
    assert.match(html, /data-language="json"/);
});

test("renders statuses as styled, escaped text", () => {
    const labels = documentationStatusLabels([
        "ADMIN",
        "beta",
        "custom <tag>",
        "admin",
        "ADMIN!",
        "",
    ]);
    const full = documentationStatuses(labels);
    assert.match(
        full,
        /class="docs-statuses" role="list" aria-label="Endpoint statuses"/,
    );
    assert.match(
        full,
        /class="docs-status docs-status-admin" role="listitem">ADMIN<\/span>/,
    );
    assert.match(
        full,
        /class="docs-status docs-status-beta" role="listitem">beta<\/span>/,
    );
    assert.match(
        full,
        /class="docs-status docs-status-neutral" role="listitem">custom &lt;tag&gt;<\/span>/,
    );
    assert.match(
        full,
        /class="docs-status docs-status-neutral" role="listitem">ADMIN!<\/span>/,
    );
    assert.equal((full.match(/docs-status-admin/g) || []).length, 1);
    assert.equal(
        documentationStatuses(documentationStatusLabels([" ", null])),
        "",
    );
});

test("renders compact endpoint rows with full methods and escaped tooltips", () => {
    const endpoints = [
        {
            method: "patch",
            path: '/orders/<id>&"detail"',
            summary: 'Update "order"',
            badges: ["DEPRECATED", "BETA", "custom <tag>"],
        },
        { method: "DELETE", path: "/orders/{id}" },
        { method: "OPTIONS", path: "/orders" },
    ];
    const fixture = { groups: [{ name: "Orders", endpoints }] };
    const rows = (html) =>
        html.match(/<button class="endpoint-link[^>]*>[\s\S]*?<\/button>/g);
    const [patch, remove, options] = rows(renderShell(fixture, undefined, ""));

    assert.match(patch, /class="method-label text-method-patch">PATCH<\/span>/);
    assert.match(
        patch,
        /title="Update &quot;order&quot;\nPATCH \/orders\/&lt;id&gt;&amp;&quot;detail&quot;\nDEPRECATED\nBETA\ncustom &lt;tag&gt;"/,
    );
    assert.match(
        patch,
        /class="sidebar-endpoint-path">\/orders\/&lt;id&gt;&amp;&quot;detail&quot;<\/code>/,
    );
    assert.match(
        patch,
        /docs-statuses-compact.*docs-status-deprecated.*docs-status-beta.*docs-status-neutral/,
    );
    assert.doesNotMatch(patch, />Update /);
    assert.match(remove, /title="DELETE \/orders\/\{id\}"/);
    assert.match(
        remove,
        /class="method-label text-method-delete">DELETE<\/span>/,
    );
    assert.doesNotMatch(remove, /docs-statuses/);
    assert.match(
        options,
        /class="method-label text-method-api">OPTIONS<\/span>/,
    );
    assert.equal(
        rows(renderShell(fixture, undefined, 'update "order"', true)).length,
        2,
    );
});

test("renders an endpoint as an article flow", () => {
    const selected = {
        group: project.groups[0],
        endpoint: project.groups[0].endpoints[0],
        key: "0:0",
    };
    const html = renderShell(project, selected, "");

    assert.match(
        html,
        /class="endpoint-line"[^>]*>\s*<div class="endpoint-address">[^]*?aria-label="Copy endpoint path"[^]*?<\/button>\s*<\/div>\s*<button[^>]*data-try-request type="button" aria-describedby="try-request-auth">\s*Try request[^]*?<\/button>\s*<\/div>\s*<p id="try-request-auth"[^>]*>Requires bearerAuth \(not configured\)<\/p>/,
    );
    assert.match(html, /aria-controls="muonica:endpoint-contents"/);
    assert.match(
        html,
        /id="muonica:endpoint-contents"[^>]*data-table-of-contents/,
    );
    assert.doesNotMatch(html, /At a glance/);
    assert.match(html, /request-parameters-title">Parameters<\/h3>/);
    assert.match(html, /Live response/);
    assert.match(html, /data-response-headers hidden/);
    assert.match(
        html,
        /aria-label="Copy response body" type="button" disabled/,
    );
    assert.doesNotMatch(html, /class="brand-logo"/);
    assert.match(html, />muonica<\/span>/);
    assert.match(
        html,
        /class="endpoint-address">\s*<span class="method-label text-method-get">GET<\/span>/,
    );
    assert.match(html, /<h1 class="endpoint-title[^>]*>Get user<\/h1>/);
    assert.match(html, /class="docs-status docs-status-admin"/);
    assert.match(html, /class="docs-status docs-status-beta"/);
    assert.match(html, /custom &lt;tag&gt;/);
    assert.match(html, /class="docs-statuses docs-statuses-compact"/);
    assert.match(html, /class="notice-block notice-warning"/);
    assert.doesNotMatch(html, /class="parameter-row"/);
    assert.doesNotMatch(html, /<table/);
    assert.match(html, /data-parameter-key="PATH::id"/);
    assert.match(html, /class="request-parameter-row"/);
    assert.match(html, /\* required/);
    assert.match(html, /Additional parameters \(3\)/);
    assert.doesNotMatch(html, /data-parameter-key="QUERY::includeInactive"/);
    assert.doesNotMatch(html, /<h2 class="section-title">Parameters<\/h2>/);
    assert.match(html, /data-copy="\/users\/\{id\}"/);
    assert.match(
        html,
        /data-table-of-contents aria-label="On this page" hidden/,
    );
    assert.match(html, /data-preserve-scroll="sidebar-navigation"/);
    assert.match(
        html,
        /data-sidebar-shell[^>]*style="--muonica-sidebar-width: 320px"/,
    );
    assert.match(
        html,
        /data-sidebar-resizer[^>]*aria-valuemin="240"[^>]*aria-valuemax="480"/,
    );
    assert.match(html, /id="endpoint-url"[^>]*>\/users\/\{id\}</);
    assert.doesNotMatch(html, /Path parameters/);
    assert.match(html, /id="code-curl"/);
    assert.match(html, /data-tab="python"[^>]*>Python<\/button>/);
    assert.match(html, /data-tab="javascript"[^>]*>JavaScript<\/button>/);
    assert.match(html, /data-tab="java"[^>]*>Java<\/button>/);
    assert.match(html, /id="response-panel"[^>]* hidden>/);
    assert.match(
        html,
        /<details class="responses-section section-block" open>/,
    );
    assert.match(
        html,
        /<details class="response-disclosure content-surface overflow-hidden">/,
    );

    const securityIndex = html.indexOf("Authentication");
    const requestIndex = html.indexOf("Request body");
    const responsesIndex = html.indexOf("Responses");
    const diagramIndex = html.indexOf("Diagram");
    const requestPanelIndex = html.indexOf('<div class="request-panel');
    const parameterIndex = html.indexOf('data-parameter-key="PATH::id"');
    const codeHeaderIndex = html.indexOf(
        '<div class="panel-header">',
        requestPanelIndex,
    );
    assert.ok(securityIndex < requestIndex);
    assert.ok(requestIndex < responsesIndex);
    assert.ok(responsesIndex < diagramIndex);
    assert.ok(requestPanelIndex < parameterIndex);
    assert.ok(parameterIndex < codeHeaderIndex);

    const populatedPathHtml = renderShell(project, selected, "", false, {
        parameterValues: { "PATH::id": "42" },
    });
    assert.match(populatedPathHtml, /id="endpoint-url"[^>]*>\/users\/\{id\}</);
    assert.match(populatedPathHtml, /data-copy="\/users\/\{id\}"/);
    assert.match(
        populatedPathHtml,
        /data-parameter-key="PATH::id"[^>]*value="42"/,
    );

    const expandedHtml = renderShell(project, selected, "", false, {
        optionalParametersOpen: true,
    });
    assert.match(expandedHtml, /data-parameter-key="QUERY::includeInactive"/);
    assert.match(expandedHtml, /data-parameter-key="HEADER::X-Request-Id"/);
    assert.match(expandedHtml, /data-parameter-key="COOKIE::theme"/);

    const mobileHtml = renderShell(project, selected, "user", true);
    assert.match(mobileHtml, /id="mobile-search"/);
    assert.match(mobileHtml, /data-preserve-scroll="mobile-navigation"/);
    assert.match(mobileHtml, /aria-expanded="true"/);
});

test("the request shortcut reflects the selected security alternative", () => {
    const group = project.groups[0];
    const endpoint = {
        ...group.endpoints[0],
        securityRequirements: [["bearerAuth"], ["apiKey", "otherKey"]],
    };
    const entry = { group, endpoint, key: "0:0" };
    const html = renderShell(project, entry, "", false, {
        authorization: { apiKey: "secret" },
        securityGroupIndex: 1,
    });
    assert.match(html, /Requires apiKey \+ otherKey \(not configured\)/);
    assert.doesNotMatch(html, /Requires bearerAuth/);
    assert.doesNotMatch(
        renderShell(
            project,
            { ...entry, endpoint: { ...endpoint, documentationBlocks: [] } },
            "",
        ),
        /data-try-request/,
    );
});

test("renders authored pages and endpoint reference actions", () => {
    const html = renderShell(project, undefined, "", false, {
        selectedPageIndex: 0,
    });

    assert.match(html, /data-documentation-section open>/);
    assert.match(
        html,
        /class="documentation-page-link[^>]*data-documentation-page="0"[^>]*aria-current="page"/,
    );
    assert.match(html, /class="endpoint-link[^>]*data-endpoint="0:0"/);
    assert.match(html, /<h1 class="endpoint-title[^>]*>Getting started<\/h1>/);
    assert.match(
        html,
        /data-table-of-contents-aside="article" aria-label="Page contents">/,
    );
    assert.match(
        html,
        /data-table-of-contents aria-label="On this page" hidden/,
    );
    assert.match(html, /data-endpoint-reference="0:0"/);
    assert.match(html, /data-page-try="0:0"/);
    assert.match(html, />Try<\/button>/);
    assert.doesNotMatch(html, />Open endpoint<\/button>/);

    const withoutPages = renderShell(
        { ...project, documentationPages: [] },
        {
            group: project.groups[0],
            endpoint: project.groups[0].endpoints[0],
            key: "0:0",
        },
        "",
    );
    assert.doesNotMatch(withoutPages, /data-documentation-section/);
});

test("renders filterable schemas as navigation links and a dedicated schema reference", () => {
    const selected = {
        group: project.groups[0],
        endpoint: project.groups[0].endpoints[0],
        key: "0:0",
    };
    const initialHtml = renderShell(project, selected, "");

    assert.match(
        initialHtml,
        /<details class="schemas-section" data-schema-section>/,
    );
    assert.match(initialHtml, /class="schema-link" data-schema="UserResponse"/);
    assert.doesNotMatch(initialHtml, /schema-link-selected/);

    const schemaHtml = renderShell(project, undefined, "", false, {
        schemasOpen: true,
        selectedSchemaName: "UserResponse",
    });
    assert.match(schemaHtml, /data-schema-section open/);
    assert.match(
        schemaHtml,
        /schema-link schema-link-selected" data-schema="UserResponse"/,
    );
    assert.match(
        schemaHtml,
        /<h1 class="endpoint-title[^>]*>UserResponse<\/h1>/,
    );
    assert.match(schemaHtml, /array&lt;Address&gt;/);
    assert.match(schemaHtml, /required/);
    assert.match(schemaHtml, /enum: ADMIN, MEMBER/);
    assert.match(schemaHtml, /&quot;role&quot;.*&quot;ADMIN&quot;/);
    assert.match(
        schemaHtml,
        /class="copy-schema-example copy-code[^>]*data-copy="\{[^>]*aria-label="Copy schema example"/,
    );
    assert.doesNotMatch(schemaHtml, /id="endpoint-url"/);

    const resizedHtml = renderShell(project, selected, "", false, {
        sidebarWidth: 410,
    });
    assert.match(
        resizedHtml,
        /data-sidebar[^>]*style="--muonica-sidebar-width: 410px"/,
    );

    const filteredHtml = renderShell(project, selected, "city");
    assert.match(filteredHtml, /data-schema="Address"/);
    assert.doesNotMatch(filteredHtml, /data-schema="UserResponse"/);

    const mobileHtml = renderShell(project, selected, "", true);
    assert.match(
        mobileHtml,
        /data-preserve-scroll="mobile-navigation"[\s\S]*data-schema="UserResponse"/,
    );
});

test("renders scalar response fields when their schemas include empty properties", () => {
    const selected = {
        group: project.groups[0],
        endpoint: {
            ...project.groups[0].endpoints[0],
            responses: [
                {
                    statusCode: "200",
                    description: "Order returned",
                    content: {
                        "application/json": {
                            type: "object",
                            properties: {
                                id: {
                                    type: "string",
                                    format: "uuid",
                                    properties: {},
                                },
                                total: { type: "number", properties: {} },
                                paid: { type: "boolean", properties: {} },
                            },
                        },
                    },
                },
            ],
        },
        key: "0:0",
    };

    const html = renderShell(project, selected, "");

    assert.match(
        html,
        /<span class="syntax-type">&quot;id&quot;<\/span>: <span class="syntax-string">&quot;00000000-0000-0000-0000-000000000000&quot;<\/span>/,
    );
    assert.match(
        html,
        /<span class="syntax-type">&quot;total&quot;<\/span>: <span class="syntax-keyword">0<\/span>/,
    );
    assert.match(
        html,
        /<span class="syntax-type">&quot;paid&quot;<\/span>: <span class="syntax-keyword">true<\/span>/,
    );
    assert.doesNotMatch(
        html,
        /<span class="syntax-type">&quot;total&quot;<\/span>: \{\}/,
    );
});

test("renders global authorization controls without exposing credentials in curl", () => {
    const selected = {
        group: project.groups[0],
        endpoint: project.groups[0].endpoints[0],
        key: "0:0",
    };
    const html = renderShell(project, selected, "", false, {
        authorization: { bearerAuth: "secret-token" },
        authorizationModalOpen: true,
    });

    assert.match(html, /id="authorize-btn"/);
    assert.match(html, /Authorized · 1\/1/);
    assert.match(html, /id="authorization-form"/);
    assert.match(html, /value="secret-token"/);
    assert.doesNotMatch(html, /aria-label="Account"/);
    const curl = curlFor(
        project.groups[0].endpoints[0],
        "application/json",
        "",
        { "PATH::id": "1" },
        project,
    );
    assert.match(curl, /\{\{baseUrl\}\}\/users\/1/);
    assert.doesNotMatch(curl, /api\.muonica\.dev/);
    assert.match(curl, /MUONICA_BEARERAUTH/);
    assert.doesNotMatch(curl, /secret-token/);
});

test("renders configured servers and uses the selected server for curl", () => {
    const serverProject = {
        ...project,
        servers: [
            { url: "https://api.example.com/v1", description: "Production" },
            { url: "https://staging.example.com", description: "Staging" },
        ],
    };
    const selected = {
        group: serverProject.groups[0],
        endpoint: serverProject.groups[0].endpoints[0],
        key: "0:0",
    };
    const html = renderShell(serverProject, selected, "", false, {
        serverUrl: "https://staging.example.com",
        serverMenuOpen: true,
    });

    assert.match(html, /id="server-menu-toggle"/);
    assert.match(html, /Request server/);
    assert.match(html, /data-server-url="https:\/\/staging\.example\.com"/);
    assert.match(
        curlFor(
            selected.endpoint,
            "",
            "",
            {},
            serverProject,
            0,
            "https://staging.example.com",
        ),
        /https:\/\/staging\.example\.com\/users/,
    );
});

test("shares the server, parameters, authorization placeholders and body across request examples", () => {
    const endpoint = project.groups[0].endpoints[0];
    const examples = requestExamples(
        { ...endpoint, method: "POST" },
        "application/json",
        '{"message":"<hello>"}',
        {
            "PATH::id": "one/two",
            "QUERY::includeInactive": "with spaces",
            "HEADER::X-Request-Id": "req-7",
            "COOKIE::theme": "red;blue",
        },
        project,
        0,
        "https://staging.example.com/v1/",
    );
    for (const markup of Object.values(examples)) {
        const example = withoutHighlighting(markup);
        assert.match(
            example,
            /https:\/\/staging\.example\.com\/v1\/users\/one%2Ftwo\?includeInactive=with%20spaces/,
        );
        assert.match(example, /Bearer \$MUONICA_BEARERAUTH/);
        assert.match(example, /X-Request-Id.*req-7/);
        assert.match(example, /theme.*red%3Bblue/);
        assert.match(example, /&lt;hello&gt;/);
    }
    assert.match(withoutHighlighting(examples.python), /requests\.request\(/);
    assert.match(examples.javascript, /^\/\/ Run with Node\.js/);
    assert.match(withoutHighlighting(examples.javascript), /await fetch\(/);
    assert.match(
        withoutHighlighting(examples.java),
        /HttpClient\.newHttpClient\(\)\.send\(/,
    );
    for (const [language, keyword] of [
        ["python", "import"],
        ["javascript", "await"],
        ["java", "import"],
    ]) {
        assert.ok(
            examples[language].includes(
                `<span class="syntax-keyword">${keyword}</span>`,
            ),
        );
        assert.match(
            examples[language],
            /<span class="syntax-string">[^\n]*&lt;hello&gt;/,
        );
    }
});

test("resolves server URLs against the documentation base for standalone examples", (testContext) => {
    const originalDocument = Object.getOwnPropertyDescriptor(
        globalThis,
        "document",
    );
    globalThis.document = {
        baseURI: "https://example.com/docs/",
    };
    testContext.after(() => {
        if (originalDocument)
            Object.defineProperty(globalThis, "document", originalDocument);
        else delete globalThis.document;
    });
    const endpoint = { method: "GET", path: "/status" };
    for (const [serverUrl, expected] of [
        ["/api/", "https://example.com/api/status"],
        ["../api", "https://example.com/api/status"],
        ["api", "https://example.com/docs/api/status"],
        ["//api.example.com/v1", "https://api.example.com/v1/status"],
    ]) {
        const examples = requestExamples(
            endpoint,
            "",
            "",
            {},
            {},
            0,
            serverUrl,
        );
        for (const example of Object.values(examples)) {
            assert.ok(withoutHighlighting(example).includes(expected));
        }
    }
});

test("generates suitable Java options for restricted HTTP headers", () => {
    const endpoint = {
        method: "POST",
        path: "/status",
        parameters: [
            "HOST",
            "Content-Length",
            "Expect",
            "Connection",
            "X-Custom",
        ].map((name) => ({ name, location: "HEADER" })),
    };
    const { java } = requestExamples(endpoint, "text/plain", "hello", {
        "HEADER::HOST": "api.example.com",
        "HEADER::Content-Length": "999",
        "HEADER::Expect": "100-continue",
        "HEADER::Connection": "close",
        "HEADER::X-Custom": "value",
    });
    const example = withoutHighlighting(java);
    assert.match(
        example,
        /-Djdk\.httpclient\.allowRestrictedHeaders=host,connection/,
    );
    assert.match(
        example,
        /\.header\(&quot;HOST&quot;, &quot;api\.example\.com&quot;\)/,
    );
    assert.match(
        example,
        /\.header\(&quot;X-Custom&quot;, &quot;value&quot;\)/,
    );
    assert.match(example, /\.expectContinue\(true\)/);
    assert.doesNotMatch(
        example,
        /\.header\(&quot;(?:Content-Length|Expect)&quot;/i,
    );
});

test("identifies JavaScript snippets with cookie authentication as Node.js examples", () => {
    const endpoint = {
        method: "GET",
        path: "/status",
        securityRequirements: ["session"],
    };
    const { javascript } = requestExamples(
        endpoint,
        "",
        "",
        {},
        {
            securitySchemes: [
                {
                    name: "session",
                    type: "API_KEY",
                    parameterLocation: "COOKIE",
                    parameterName: "session",
                },
            ],
        },
    );
    assert.match(javascript, /^\/\/ Run with Node\.js/);
    assert.match(javascript, /session=\$MUONICA_SESSION/);
    assert.doesNotMatch(
        requestExamples({ ...endpoint, securityRequirements: [] }).javascript,
        /Run with Node\.js/,
    );
});

test("uses a valid UUID placeholder for UUID path parameters", () => {
    const endpoint = {
        path: "/orders/{id}",
        parameters: [
            {
                name: "id",
                location: "PATH",
                required: true,
                schema: { type: "string", format: "uuid" },
            },
        ],
    };

    assert.deepEqual(pathValuesFor(endpoint), {
        id: "00000000-0000-0000-0000-000000000000",
    });
    assert.match(
        curlFor(endpoint, "", ""),
        /\/orders\/00000000-0000-0000-0000-000000000000/,
    );
});

test("builds matching authorization headers and query parameters", () => {
    const securedEndpoint = {
        path: "/users",
        securityRequirements: ["bearerAuth", "apiKey"],
    };
    const securedProject = {
        securitySchemes: [
            {
                name: "bearerAuth",
                type: "HTTP",
                scheme: "bearer",
                parameterName: "Authorization",
                parameterLocation: "HEADER",
            },
            {
                name: "apiKey",
                type: "API_KEY",
                parameterName: "key",
                parameterLocation: "QUERY",
            },
        ],
    };

    assert.equal(normalizeBearerToken(" Bearer abc123 "), "abc123");
    assert.deepEqual(
        authorizationForEndpoint(
            securedEndpoint,
            securedProject,
            {
                bearerAuth: "Bearer abc123",
                apiKey: "key-value",
            },
            "/users/1",
        ),
        {
            path: "/users/1?key=key-value",
            headers: { Authorization: "Bearer abc123" },
            cookies: [],
        },
    );
});

test("applies one AND security group while preserving alternatives", () => {
    const endpoint = {
        path: "/admin",
        securityRequirements: [["bearerAuth", "apiKey"], ["apiKey"]],
    };
    const project = {
        securitySchemes: [
            {
                name: "bearerAuth",
                type: "HTTP",
                scheme: "bearer",
                parameterName: "Authorization",
                parameterLocation: "HEADER",
            },
            {
                name: "apiKey",
                type: "API_KEY",
                parameterName: "key",
                parameterLocation: "QUERY",
            },
        ],
    };
    assert.deepEqual(securityGroupsFor(endpoint), [
        ["bearerAuth", "apiKey"],
        ["apiKey"],
    ]);
    assert.deepEqual(
        authorizationForEndpoint(
            endpoint,
            project,
            { bearerAuth: "token", apiKey: "key" },
            "/admin",
            0,
        ),
        {
            path: "/admin?key=key",
            headers: { Authorization: "Bearer token" },
            cookies: [],
        },
    );
    assert.match(curlFor(endpoint, "", "", {}, project, 1), /key/);
    assert.doesNotMatch(
        curlFor(endpoint, "", "", {}, project, 1),
        /Authorization/,
    );
});

test("renders multipart curl and lets fetch receive FormData without a content type", async () => {
    const endpoint = {
        method: "POST",
        path: "/upload",
        parameters: [],
        securityRequirements: [],
        request: {
            content: {
                "multipart/form-data": {
                    type: "object",
                    properties: { file: { type: "string", format: "binary" } },
                },
            },
        },
    };
    assert.match(
        curlFor(endpoint, "multipart/form-data", ""),
        /-F 'file=@<selected-file>'/,
    );
    assert.doesNotMatch(
        curlFor(endpoint, "multipart/form-data", '{"file":"wrong"}'),
        /-d/,
    );
    const examples = requestExamples(
        endpoint,
        "multipart/form-data",
        '{"file":"wrong"}',
    );
    const python = withoutHighlighting(examples.python);
    const javascript = withoutHighlighting(examples.javascript);
    const java = withoutHighlighting(examples.java);
    assert.match(python, /files=\[/);
    assert.match(python, /\.read_bytes\(\)/);
    assert.match(
        python,
        /mimetypes\.guess_type\(path\.name\)\[0\] or &quot;application\/octet-stream&quot;/,
    );
    assert.match(python, /return path\.name, path\.read_bytes\(\), media_type/);
    assert.match(javascript, /new FormData\(\)/);
    assert.match(javascript, /new Blob\(\[await readFile\(/);
    assert.match(java, /BodyPublishers\.ofFile\(Path\.of\(/);
    assert.match(java, /multipart\/form-data; boundary=/);
    assert.doesNotMatch(java, /wrong/);
    assert.doesNotMatch(python + javascript, /Content-Type|wrong/);
    const originalFetch = globalThis.fetch;
    let options;
    try {
        globalThis.fetch = async (_path, request) => {
            options = request;
            return {
                text: async () => "",
                ok: true,
                status: 200,
                statusText: "OK",
            };
        };
        await sendEndpointRequest(
            "POST",
            "/upload",
            new FormData(),
            "multipart/form-data",
            endpoint,
            { securitySchemes: [] },
        );
        assert.equal(options.headers["Content-Type"], undefined);
        assert.ok(options.body instanceof FormData);
    } finally {
        globalThis.fetch = originalFetch;
    }
});

test("builds endpoint query, header, and cookie parameters from interactive values", () => {
    const endpoint = project.groups[0].endpoints[0];
    const values = {
        "PATH::id": "42",
        "QUERY::includeInactive": "true",
        "HEADER::X-Request-Id": "req-7",
        "COOKIE::theme": "dark",
    };
    assert.deepEqual(
        endpointParametersForRequest(endpoint, values, "/users/42"),
        {
            path: "/users/42?includeInactive=true",
            headers: { "X-Request-Id": "req-7" },
            cookies: [{ name: "theme", value: "dark" }],
        },
    );
    const curl = curlFor(endpoint, "", "", values, project);
    assert.match(curl, /\/users\/42\?includeInactive=true/);
    assert.match(curl, /-H \"X-Request-Id: req-7\"/);
    assert.match(curl, /-b \"theme=dark\"/);
});

test("blocks an empty required interactive parameter", () => {
    const input = {
        dataset: { parameterKey: "PATH::id", parameterRequired: "true" },
        value: "",
        classList: {
            toggle: (name, enabled) => {
                input.invalid = enabled;
            },
        },
    };
    const error = { dataset: { parameterError: "PATH::id" }, hidden: true };
    const root = {
        querySelectorAll: (selector) =>
            selector === "[data-parameter-key]" ? [input] : [error],
    };

    assert.equal(validateParameters(root), false);
    assert.equal(input.invalid, true);
    assert.equal(error.hidden, false);

    input.value = "42";
    assert.equal(validateParameters(root), true);
    assert.equal(input.invalid, false);
    assert.equal(error.hidden, true);
});

test("clears interactive request cookies after the request completes", async () => {
    const hadDocument = Object.hasOwn(globalThis, "document");
    const previousDocument = globalThis.document;
    const hadFetch = Object.hasOwn(globalThis, "fetch");
    const previousFetch = globalThis.fetch;
    const cookies = [];
    try {
        globalThis.document = {
            set cookie(value) {
                cookies.push(value);
            },
        };
        globalThis.fetch = async () => ({
            text: async () => "",
            ok: true,
            status: 200,
            statusText: "OK",
        });
        await sendEndpointRequest(
            "GET",
            "/users/42",
            "",
            null,
            project.groups[0].endpoints[0],
            project,
            {},
            {
                "COOKIE::theme": "dark",
            },
        );
        assert.deepEqual(cookies, [
            "theme=dark; path=/",
            "theme=; Max-Age=0; path=/",
        ]);
    } finally {
        if (hadDocument) globalThis.document = previousDocument;
        else delete globalThis.document;
        if (hadFetch) globalThis.fetch = previousFetch;
        else delete globalThis.fetch;
    }
});

test("does not include cookies for requests to a configured remote server", async () => {
    const hadFetch = Object.hasOwn(globalThis, "fetch");
    const previousFetch = globalThis.fetch;
    let request;
    try {
        globalThis.fetch = async (url, options) => {
            request = { url, options };
            return {
                text: async () => "",
                ok: true,
                status: 200,
                statusText: "OK",
            };
        };
        await sendEndpointRequest(
            "GET",
            "/users/42",
            "",
            null,
            project.groups[0].endpoints[0],
            project,
            {},
            {},
            0,
            "https://api.example.com",
        );
        assert.equal(request.url, "https://api.example.com/users/42");
        assert.equal(request.options.credentials, "same-origin");
    } finally {
        if (hadFetch) globalThis.fetch = previousFetch;
        else delete globalThis.fetch;
    }
});

test("persists only non-empty authorization values", () => {
    const values = new Map();
    const storage = {
        getItem: (key) => values.get(key) || null,
        setItem: (key, value) => values.set(key, value),
        removeItem: (key) => values.delete(key),
    };

    assert.deepEqual(
        saveAuthorization({ bearerAuth: " token ", empty: "" }, storage),
        { bearerAuth: "token" },
    );
    assert.deepEqual(loadAuthorization(storage), { bearerAuth: "token" });
    assert.deepEqual(clearAuthorization(storage), {});
    assert.deepEqual(loadAuthorization(storage), {});
});

test("keeps sparse endpoints calm", () => {
    const sparseProject = {
        ...project,
        groups: [
            {
                name: "Health",
                endpoints: [
                    {
                        method: "GET",
                        path: "/health",
                        summary: "Health check",
                        description: "Returns service health.",
                        parameters: [],
                        request: null,
                        responses: [],
                        securityRequirements: [],
                        documentationBlocks: [
                            {
                                type: "slot",
                                content: "",
                                attributes: { name: "request" },
                                origin: "GENERATED",
                            },
                        ],
                    },
                ],
            },
        ],
    };
    const html = renderShell(
        sparseProject,
        {
            group: sparseProject.groups[0],
            endpoint: sparseProject.groups[0].endpoints[0],
            key: "0:0",
        },
        "",
    );

    assert.match(html, /Try this endpoint/);
    assert.doesNotMatch(html, /Authentication/);
    assert.doesNotMatch(html, /Parameters/);
    assert.doesNotMatch(html, /<table/);
});

test("hides Mermaid source until its header button is used", () => {
    const html = documentationBlocks(
        [
            {
                type: "diagram",
                content: "flowchart LR\n A --> B",
                attributes: { renderer: "mermaid" },
            },
        ],
        {},
        {},
    );
    assert.match(html, /<pre class="diagram-source[^"]*" hidden>/);
    assert.match(
        html,
        /data-diagram-source-toggle[^>]*aria-pressed="false"[^>]*aria-label="Show source"[^>]*><svg[^]*?class="diagram-source-slash"/,
    );
});
