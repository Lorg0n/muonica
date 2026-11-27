import {
    copyIcon,
    documentationStatusLabels,
    documentationStatuses,
    methodBadge,
    methodLabel,
} from "./components/common.js";
import { endpointRequestUrl, parameterKey, securityGroupsFor } from "./api.js";
import { escapeHtml } from "./lib/html.js";
import {
    SIDEBAR_WIDTH_MAX,
    SIDEBAR_WIDTH_MIN,
    clampSidebarWidth,
} from "./state/sidebar.js";

export { escapeHtml };

function tableOfContents(id = "") {
    return `<nav ${id ? `id="${id}"` : ""} class="table-of-contents aside-card" data-table-of-contents aria-label="On this page" hidden></nav>`;
}

function requestAuthorizationRequirements(endpoint, state) {
    if (
        !endpoint?.documentationBlocks?.some(
            (block) =>
                block.type === "slot" && block.attributes?.name === "request",
        )
    )
        return null;

    const schemes =
        securityGroupsFor(endpoint)[state.securityGroupIndex || 0] || [];
    return schemes
        .map(
            (name) =>
                `${escapeHtml(name)}${state.authorization?.[name] ? "" : " (not configured)"}`,
        )
        .join(" + ");
}

function metadataValue(schema, value) {
    if (
        typeof value === "string" &&
        (schema.type === "array" || schema.type === "object")
    ) {
        try {
            return JSON.parse(value);
        } catch (_) {
            /* Preserve invalid examples as text. */
        }
    }
    return value;
}

function schemaType(schema) {
    if (!schema) return "unknown";
    if (schema.ref) return schema.ref.replace(/^.*\//, "");
    return [schema.type, schema.format].filter(Boolean).join(" · ") || "object";
}

function schemaDisplayType(schema) {
    if (!schema) return "unknown";
    if (schema.type === "array")
        return `array<${schemaDisplayType(schema.items)}>`;
    return schemaType(schema);
}

function schemaConstraints(schema) {
    if (!schema) return [];
    const constraints = [];
    if (schema.enumValues?.length)
        constraints.push(`enum: ${schema.enumValues.join(", ")}`);
    if (schema.minLength !== null && schema.minLength !== undefined)
        constraints.push(`min length: ${schema.minLength}`);
    if (schema.maxLength !== null && schema.maxLength !== undefined)
        constraints.push(`max length: ${schema.maxLength}`);
    if (schema.pattern) constraints.push(`pattern: ${schema.pattern}`);
    if (schema.minimum !== null && schema.minimum !== undefined)
        constraints.push(`min: ${schema.minimum}`);
    if (schema.maximum !== null && schema.maximum !== undefined)
        constraints.push(`max: ${schema.maximum}`);
    return constraints;
}

function schemaPropertyList(schema, depth = 0) {
    const properties = Object.entries(schema?.properties || {});
    if (!properties.length || depth > 7) return "";
    const required = new Set(schema.requiredProperties || []);
    return `<ul class="schema-property-list">${properties
        .map(([name, property]) => {
            const constraints = schemaConstraints(property);
            return `<li class="schema-property">
            <div class="schema-property-row">
                <code class="schema-property-name">${escapeHtml(name)}</code>
                <span class="schema-property-type">${escapeHtml(schemaDisplayType(property))}</span>
                ${required.has(name) ? '<span class="schema-required">required</span>' : ""}
            </div>
            ${property.description ? `<p class="schema-property-description">${escapeHtml(property.description)}</p>` : ""}
            ${constraints.length ? `<p class="schema-constraints">${escapeHtml(constraints.join(" · "))}</p>` : ""}
            ${schemaPropertyList(property, depth + 1)}
        </li>`;
        })
        .join("")}</ul>`;
}

function schemaMatches(name, schema, term, depth = 0) {
    if (!term) return true;
    if (!schema) return false;
    if (name.toLowerCase().includes(term)) return true;
    if (depth > 7) return false;
    return (
        Object.entries(schema?.properties || {}).some(
            ([propertyName, property]) =>
                propertyName.toLowerCase().includes(term) ||
                schemaMatches("", property, term, depth + 1),
        ) || schemaMatches("", schema?.items, term, depth + 1)
    );
}

function navigationSummary(label, count, active = false) {
    return `<summary class="eyebrow navigation-summary${active ? " navigation-summary-active" : ""}">
        <span class="navigation-label">${escapeHtml(label)}</span>
        <span class="navigation-count">${count}</span>
        <svg class="navigation-chevron" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6" stroke-linecap="round" stroke-linejoin="round"/></svg>
    </summary>`;
}

function schemaNavigation(schemas = {}, query = "", state = {}) {
    const term = query.trim().toLowerCase();
    const entries = Object.entries(schemas).filter(([name, schema]) =>
        schemaMatches(name, schema, term),
    );
    if (!entries.length) return "";
    return `<details class="schemas-section" data-schema-section${state.schemasOpen ? " open" : ""}>
        ${navigationSummary("Schemas", entries.length)}
        <div class="schemas-list">${entries.map(([name, schema]) => `<button class="schema-link${state.selectedSchemaName === name ? " schema-link-selected" : ""}" data-schema="${escapeHtml(name)}" type="button"><code>${escapeHtml(name)}</code><span>${escapeHtml(schemaDisplayType(schema))}</span></button>`).join("")}</div>
    </details>`;
}

function schemaPage(name, schema, schemas) {
    const constraints = schemaConstraints(schema);
    const propertyCount = Object.keys(schema.properties || {}).length;
    const example = JSON.stringify(exampleForSchema(schema, schemas), null, 2);
    return `<div class="mx-auto max-w-[1180px]">
        <div class="endpoint-hero">
            <p class="eyebrow mb-3">Schema</p>
            <h1 class="endpoint-title text-4xl lg:text-5xl font-extrabold text-white tracking-tight mb-4">${escapeHtml(name)}</h1>
            ${schema.description ? `<p class="endpoint-description text-[15px] text-ink-300 leading-7 mb-7">${escapeHtml(schema.description)}</p>` : ""}
            <div class="schema-page-type" aria-label="Schema type">${escapeHtml(schemaDisplayType(schema))}</div>
        </div>
        <div class="docs-layout grid grid-cols-1 xl:grid-cols-[minmax(0,850px)_240px] gap-10 lg:gap-14">
            <article class="docs-article">
                <section class="section-block">
                    <div class="section-heading"><h2 class="section-title">Properties</h2><span class="section-meta">${propertyCount} ${propertyCount === 1 ? "field" : "fields"}</span></div>
                    <div class="schema-reference content-surface">
                        ${constraints.length ? `<p class="schema-constraints">${escapeHtml(constraints.join(" · "))}</p>` : ""}
                        ${schemaPropertyList(schema) || '<p class="text-sm text-ink-400">This schema has no fields.</p>'}
                    </div>
                </section>
                <section class="section-block">
                    <div class="section-heading"><div><h2 class="section-title">Example</h2><span class="section-meta">JSON</span></div><button class="copy-schema-example copy-code w-7 h-7 flex items-center justify-center rounded-md text-ink-400 hover:text-white hover:bg-ink-800 transition-colors" data-copy="${escapeHtml(example)}" aria-label="Copy schema example" type="button">${copyIcon}</button></div>
                    <pre class="schema-page-example content-surface" aria-label="Example JSON for ${escapeHtml(name)}">${highlightedJson(example)}</pre>
                </section>
            </article>
            <aside class="docs-aside hidden xl:block" aria-label="Schema details">
                <div class="aside-card"><p class="eyebrow mb-4">At a glance</p><dl class="space-y-4">
                    <div><dt class="section-meta">Type</dt><dd class="mono mt-1 text-sm text-white">${escapeHtml(schemaDisplayType(schema))}</dd></div>
                    <div><dt class="section-meta">Properties</dt><dd class="mt-1 text-sm text-white">${propertyCount}</dd></div>
                    <div><dt class="section-meta">Reference</dt><dd class="mt-1 text-xs leading-5"><a class="text-primary hover:text-white hover:underline" href="./openapi.json">OpenAPI schema →</a></dd></div>
                </dl></div>
            </aside>
        </div>
    </div>`;
}

function defaultPathValue(parameter) {
    if (parameter.schema?.format === "uuid")
        return "00000000-0000-0000-0000-000000000000";
    const name = (parameter.name || "value").toLowerCase();
    if (name === "batchid") return "batch_8f2ac1";
    if (name === "id" || name.endsWith("id")) return "1";
    return `${parameter.name || "value"}_value`;
}

function parameterValue(parameterValues, parameter) {
    const key = parameterKey(parameter);
    if (Object.prototype.hasOwnProperty.call(parameterValues || {}, key))
        return parameterValues[key];
    return String(parameter.location || "").toUpperCase() === "PATH"
        ? defaultPathValue(parameter)
        : "";
}

export function pathValuesFor(endpoint, parameterValues = {}) {
    return Object.fromEntries(
        (endpoint?.parameters || [])
            .filter(
                (parameter) =>
                    String(parameter.location || "").toUpperCase() === "PATH",
            )
            .map((parameter) => [
                parameter.name,
                parameterValue(parameterValues, parameter),
            ]),
    );
}

export function resolvePath(path, pathValues = {}) {
    return (path || "").replaceAll(/\{([^}]+)\}/g, (_, name) => {
        const value = pathValues[name];
        return value === undefined || value === ""
            ? `{${name}}`
            : encodeURIComponent(value);
    });
}

function authPlaceholder(scheme) {
    const value = `${scheme?.name || "AUTH"}`
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_|_$/g, "");
    return `$MUONICA_${value || "AUTH_VALUE"}`;
}

function exampleAuthValue(scheme) {
    const placeholder = authPlaceholder(scheme);
    return String(scheme?.type || "").toUpperCase() === "HTTP" &&
        String(scheme?.scheme || "").toLowerCase() === "bearer"
        ? `Bearer ${placeholder}`
        : String(scheme?.type || "").toUpperCase() === "HTTP" && scheme?.scheme
          ? `${scheme.scheme} ${placeholder}`
          : placeholder;
}

function exampleUrl(path, serverUrl) {
    const url = endpointRequestUrl(path, serverUrl);
    const base = globalThis.document?.baseURI || globalThis.location?.href;
    try {
        return new URL(url, base).href;
    } catch {
        return url.startsWith("//")
            ? url
            : endpointRequestUrl(url, "{{baseUrl}}");
    }
}

function exampleRequest(
    endpoint,
    contentType,
    body,
    parameterValues = {},
    project = {},
    securityGroupIndex = 0,
    serverUrl,
) {
    let path = resolvePath(
        endpoint.path,
        pathValuesFor(endpoint, parameterValues),
    );
    const schemes = Object.fromEntries(
        (project.securitySchemes || []).map((scheme) => [scheme.name, scheme]),
    );
    const fields = [];
    const addQuery = (name, value) => {
        path += `${path.includes("?") ? "&" : "?"}${encodeURIComponent(name)}=${value}`;
    };
    (endpoint.parameters || []).forEach((parameter) => {
        const value = String(
            parameterValue(parameterValues, parameter) || "",
        ).trim();
        if (!value) return;
        const location = String(parameter.location || "").toUpperCase();
        if (location === "QUERY") {
            addQuery(parameter.name, encodeURIComponent(value));
        } else if (location === "HEADER") {
            fields.push({ location, name: parameter.name, value });
        } else if (location === "COOKIE") {
            fields.push({
                location,
                name: encodeURIComponent(parameter.name),
                value: encodeURIComponent(value),
            });
        }
    });
    (securityGroupsFor(endpoint)[securityGroupIndex] || []).forEach((name) => {
        const scheme = schemes[name];
        if (!scheme) return;
        const parameterName = scheme.parameterName || "Authorization";
        const location = String(
            scheme.parameterLocation || "HEADER",
        ).toUpperCase();
        const value = exampleAuthValue(scheme);
        if (location === "QUERY") {
            addQuery(parameterName, value);
        } else {
            fields.push({
                location: location === "COOKIE" ? "COOKIE" : "HEADER",
                name:
                    location === "COOKIE"
                        ? encodeURIComponent(parameterName)
                        : parameterName,
                value,
            });
        }
    });
    const multipart = contentType === "multipart/form-data";
    if (contentType && !multipart)
        fields.push({
            location: "HEADER",
            name: "Content-Type",
            value: contentType,
        });
    const parts = Object.entries(
        multipart
            ? endpoint.request?.content?.[contentType]?.properties || {}
            : {},
    ).map(([name, property]) => ({
        name,
        binary:
            property?.format === "binary" ||
            property?.items?.format === "binary",
    }));
    return {
        url: exampleUrl(path, serverUrl),
        method: endpoint.method,
        fields,
        parts,
        multipart,
        body: multipart ? "" : body,
    };
}

export function curlFor(...args) {
    return curlExample(exampleRequest(...args));
}

function curlExample({ method, url, fields, parts, body }) {
    const lines = [`curl -X ${method} ${url}`];
    for (const { location, name, value } of fields) {
        lines.push(
            location === "COOKIE"
                ? `  -b "${name}=${value}"`
                : `  -H "${name}: ${value}"`,
        );
    }
    for (const { name, binary } of parts) {
        lines.push(`  -F '${name}=${binary ? "@<selected-file>" : "<value>"}'`);
    }
    if (body) {
        const indented = body
            .split("\n")
            .map((line) => `  ${line}`)
            .join("\n");
        lines.push(`  -d '${indented}'`);
    }
    return lines
        .map((line, index) =>
            index === lines.length - 1 ? line : `${line} \\`,
        )
        .join("\n");
}

function pythonExample({ method, url, parts, body }, headers, cookies) {
    const files = parts.map(
        ({ name, binary }) =>
            `        (${JSON.stringify(name)}, ${binary ? 'file_part("selected-file")' : '(None, "<value>")'}),`,
    );
    const hasFiles = parts.some(({ binary }) => binary);
    return [
        ...(hasFiles
            ? ["import mimetypes", "from pathlib import Path", ""]
            : []),
        "import requests",
        "",
        ...(hasFiles
            ? [
                  "def file_part(filename):",
                  "    path = Path(filename)",
                  '    media_type = mimetypes.guess_type(path.name)[0] or "application/octet-stream"',
                  "    return path.name, path.read_bytes(), media_type",
                  "",
              ]
            : []),
        "response = requests.request(",
        `    ${JSON.stringify(method)},`,
        `    ${JSON.stringify(url)},`,
        ...(Object.keys(headers).length
            ? [`    headers=${JSON.stringify(headers)},`]
            : []),
        ...(Object.keys(cookies).length
            ? [`    cookies=${JSON.stringify(cookies)},`]
            : []),
        ...(files.length ? ["    files=[", ...files, "    ],"] : []),
        ...(body ? [`    data=${JSON.stringify(body)}.encode("utf-8"),`] : []),
        ")",
        "print(response.text)",
    ].join("\n");
}

function headersWithCookies(headers, cookies) {
    const cookieHeader = Object.entries(cookies)
        .map(([name, value]) => `${name}=${value}`)
        .join("; ");
    return cookieHeader ? { ...headers, Cookie: cookieHeader } : headers;
}

function javascriptExample({ method, url, parts, multipart, body }, headers) {
    const hasFiles = parts.some(({ binary }) => binary);
    const needsNode =
        hasFiles ||
        Object.keys(headers).some((name) => name.toLowerCase() === "cookie");
    return [
        ...(needsNode
            ? ["// Run with Node.js 18+ as an ES module (.mjs).", ""]
            : []),
        ...(hasFiles
            ? ['import { readFile } from "node:fs/promises";', ""]
            : []),
        ...(multipart
            ? [
                  "const form = new FormData();",
                  ...parts.map(
                      ({ name, binary }) =>
                          `form.append(${JSON.stringify(name)}, ${binary ? 'new Blob([await readFile("selected-file")]), "selected-file"' : '"<value>"'});`,
                  ),
                  "",
              ]
            : []),
        `const response = await fetch(${JSON.stringify(url)}, {`,
        `    method: ${JSON.stringify(method)},`,
        ...(Object.keys(headers).length
            ? [`    headers: ${JSON.stringify(headers)},`]
            : []),
        ...(multipart
            ? ["    body: form,"]
            : body
              ? [`    body: ${JSON.stringify(body)},`]
              : []),
        "});",
        "console.log(await response.text());",
    ].join("\n");
}

function javaMultipartBody(parts) {
    const publishers = parts.flatMap(({ name, binary }) => {
        const escapedName = name
            .replaceAll("\r", "%0D")
            .replaceAll("\n", "%0A")
            .replaceAll('"', "%22");
        const disposition = `\r\nContent-Disposition: form-data; name="${escapedName}"`;
        if (!binary) {
            return [
                `            BodyPublishers.ofString("--" + boundary + ${JSON.stringify(`${disposition}\r\n\r\n<value>\r\n`)}),`,
            ];
        }
        const fileHeaders = `${disposition}; filename="selected-file"\r\nContent-Type: application/octet-stream\r\n\r\n`;
        return [
            `            BodyPublishers.ofString("--" + boundary + ${JSON.stringify(fileHeaders)}),`,
            '            BodyPublishers.ofFile(Path.of("selected-file")),',
            '            BodyPublishers.ofString("\\r\\n"),',
        ];
    });
    return [
        "        var boundary = UUID.randomUUID().toString();",
        "        var body = BodyPublishers.concat(",
        ...publishers,
        '            BodyPublishers.ofString("--" + boundary + "--\\r\\n")',
        "        );",
        "",
    ];
}

const javaRestrictedHeaders = new Set([
    "connection",
    "expect",
    "host",
    "upgrade",
]);

function javaExample({ method, url, parts, multipart, body }, headers) {
    const bodyPublisher = multipart
        ? "body"
        : body
          ? `BodyPublishers.ofString(${JSON.stringify(body)})`
          : "BodyPublishers.noBody()";
    const headerEntries = Object.entries(headers);
    const headerName = ([name]) => name.toLowerCase();
    const automaticLength = headerEntries.some(
        (header) => headerName(header) === "content-length",
    );
    const expectContinue = headerEntries.some(
        (header) =>
            headerName(header) === "expect" &&
            header[1].toLowerCase() === "100-continue",
    );
    const explicitHeaders = headerEntries.filter((header) => {
        const name = headerName(header);
        return (
            name !== "content-length" && !(name === "expect" && expectContinue)
        );
    });
    const restricted = [
        ...new Set(
            explicitHeaders
                .map(headerName)
                .filter((name) => javaRestrictedHeaders.has(name)),
        ),
    ];
    return [
        ...(restricted.length
            ? [
                  `// Run with: java -Djdk.httpclient.allowRestrictedHeaders=${restricted.join(",")} RequestExample.java`,
                  "",
              ]
            : []),
        "import java.net.URI;",
        "import java.net.http.HttpClient;",
        "import java.net.http.HttpRequest;",
        "import java.net.http.HttpRequest.BodyPublishers;",
        "import java.net.http.HttpResponse.BodyHandlers;",
        ...(parts.some(({ binary }) => binary)
            ? ["import java.nio.file.Path;"]
            : []),
        ...(multipart ? ["import java.util.UUID;"] : []),
        "",
        "public class RequestExample {",
        "    public static void main(String[] args) throws Exception {",
        ...(multipart ? javaMultipartBody(parts) : []),
        ...(automaticLength
            ? ["        // HttpClient calculates Content-Length from the body."]
            : []),
        `        var request = HttpRequest.newBuilder(URI.create(${JSON.stringify(url)}))`,
        ...(expectContinue ? ["            .expectContinue(true)"] : []),
        ...explicitHeaders.map(
            ([name, value]) =>
                `            .header(${JSON.stringify(name)}, ${JSON.stringify(value)})`,
        ),
        ...(multipart
            ? [
                  '            .header("Content-Type", "multipart/form-data; boundary=" + boundary)',
              ]
            : []),
        `            .method(${JSON.stringify(method)}, ${bodyPublisher})`,
        "            .build();",
        "",
        "        var response = HttpClient.newHttpClient().send(request, BodyHandlers.ofString());",
        "        System.out.println(response.body());",
        "    }",
        "}",
    ].join("\n");
}

const exampleKeywords = {
    python: new Set(["def", "from", "import", "None", "or", "return"]),
    javascript: new Set(["import", "from", "const", "new", "await"]),
    java: new Set([
        "import",
        "public",
        "class",
        "static",
        "void",
        "throws",
        "var",
    ]),
};

function highlightedExample(code, language) {
    // Generated examples use double-quoted strings. Match those before identifiers.
    return code
        .split(/("(?:\\[\s\S]|[^"\\])*"|\/\/[^\n]*|[A-Za-z_$][\w$]*)/g)
        .map((part, index, parts) => {
            const escaped = escapeHtml(part);
            if (index % 2 === 0 || part.startsWith("//")) return escaped;
            let kind;
            if (part.startsWith('"')) kind = "string";
            else if (exampleKeywords[language].has(part)) kind = "keyword";
            else if (/^[A-Z]/.test(part)) kind = "type";
            else if (parts[index + 1]?.startsWith("(")) kind = "call";
            return kind
                ? `<span class="syntax-${kind}">${escaped}</span>`
                : escaped;
        })
        .join("");
}

export function requestExamples(...args) {
    const request = exampleRequest(...args);
    const valuesAt = (type) =>
        Object.fromEntries(
            request.fields
                .filter(({ location }) => location === type)
                .map(({ name, value }) => [name, value]),
        );
    const headers = valuesAt("HEADER");
    const cookies = valuesAt("COOKIE");
    const requestHeaders = headersWithCookies(headers, cookies);
    return {
        curl: highlightedCurl(curlExample(request)),
        python: highlightedExample(
            pythonExample(request, headers, cookies),
            "python",
        ),
        javascript: highlightedExample(
            javascriptExample(request, requestHeaders),
            "javascript",
        ),
        java: highlightedExample(javaExample(request, requestHeaders), "java"),
    };
}

export function highlightedJson(code) {
    return escapeHtml(code)
        .replace(
            /(&quot;[^&]+&quot;)(?=:)/g,
            '<span class="syntax-type">$1</span>',
        )
        .replace(
            /: (&quot;.*?&quot;)/g,
            ': <span class="syntax-string">$1</span>',
        )
        .replace(
            /: (-?\d+(?:\.\d+)?|true|false|null)([,}]?)/g,
            ': <span class="syntax-keyword">$1</span>$2',
        );
}

export function highlightedCurl(code) {
    return escapeHtml(code)
        .replace(/^(curl)/, '<span class="syntax-type">$1</span>')
        .replace(/(-X|-H|-d)(?=\s)/g, '<span class="syntax-keyword">$1</span>')
        .replace(
            /(https?:\/\/[^\s\\]+)/g,
            '<span class="syntax-string">$1</span>',
        );
}

export function exampleForSchema(schema, schemas = {}, depth = 0) {
    if (!schema || depth > 7) return null;
    if (schema.example !== null && schema.example !== undefined)
        return metadataValue(schema, schema.example);
    if (schema.defaultValue !== null && schema.defaultValue !== undefined)
        return metadataValue(schema, schema.defaultValue);
    if (schema.enumValues?.length) return schema.enumValues[0];
    if (schema.ref) {
        const name = schema.ref.replace(/^.*\//, "");
        return schemas[name]
            ? exampleForSchema(schemas[name], schemas, depth + 1)
            : name;
    }
    if (schema.type === "array")
        return [exampleForSchema(schema.items, schemas, depth + 1)];
    if (
        schema.type === "object" ||
        Object.keys(schema.properties || {}).length > 0
    ) {
        return Object.fromEntries(
            Object.entries(schema.properties || {}).map(([name, child]) => [
                name,
                exampleForSchema(child, schemas, depth + 1),
            ]),
        );
    }
    if (["integer", "number"].includes(schema.type)) return 0;
    if (schema.type === "boolean") return true;
    if (schema.format === "uuid") return "00000000-0000-0000-0000-000000000000";
    if (schema.format === "date") return "2026-01-01";
    if (schema.format === "date-time") return "2026-01-01T00:00:00Z";
    return schema.format === "binary" ? "file.bin" : "string";
}

function responseExampleForSchema(schema, schemas = {}, depth = 0) {
    if (!schema || depth > 7) return null;
    if (schema.example !== null && schema.example !== undefined)
        return metadataValue(schema, schema.example);
    if (schema.defaultValue !== null && schema.defaultValue !== undefined)
        return metadataValue(schema, schema.defaultValue);
    if (schema.enumValues?.length) return schema.enumValues[0];
    if (schema.type === "array")
        return [responseExampleForSchema(schema.items, schemas, depth + 1)];
    if (schema.ref) {
        const name = schema.ref.replace(/^.*\//, "");
        return schemas[name]
            ? responseExampleForSchema(schemas[name], schemas, depth + 1)
            : null;
    }
    if (
        schema.type === "object" ||
        Object.keys(schema.properties || {}).length > 0
    ) {
        return Object.fromEntries(
            Object.entries(schema.properties || {}).map(([name, child]) => [
                name,
                responseExampleForSchema(child, schemas, depth + 1),
            ]),
        );
    }
    if (["integer", "number"].includes(schema.type)) return 0;
    if (schema.type === "boolean") return true;
    if (schema.format === "uuid") return "00000000-0000-0000-0000-000000000000";
    if (schema.format === "date") return "2026-01-01";
    if (schema.format === "date-time") return "2026-01-01T00:00:00Z";
    return "hello";
}

function parameterInput(parameter, parameterValues = {}) {
    const location = String(parameter.location || "parameter").toLowerCase();
    const key = parameterKey(parameter);
    return `<div class="request-parameter-row">
        <div class="request-parameter-details">
            <p class="request-parameter-name">${escapeHtml(parameter.name)}${parameter.required ? ' <span class="request-parameter-required">* required</span>' : ""}</p>
            <p class="request-parameter-type">${escapeHtml(schemaType(parameter.schema))}</p>
            <p class="request-parameter-location">(${escapeHtml(location)})</p>
        </div>
        <div class="request-parameter-value">
            ${parameter.description ? `<p class="request-parameter-description">${escapeHtml(parameter.description)}</p>` : ""}
            <label>
                <span class="sr-only">Value for ${escapeHtml(parameter.name)}</span>
                <input data-parameter-key="${escapeHtml(key)}" data-parameter-required="${parameter.required}" value="${escapeHtml(parameterValue(parameterValues, parameter) || parameter.schema?.defaultValue || "")}" placeholder="${escapeHtml(parameter.name)}" class="request-parameter-input" autocomplete="off" aria-label="Value for ${escapeHtml(parameter.name)}">
            </label>
            <p class="request-parameter-error" data-parameter-error="${escapeHtml(key)}" hidden>Required parameter.</p>
        </div>
    </div>`;
}

function parameterInputs(
    endpoint,
    parameterValues = {},
    optionalParametersOpen = false,
) {
    const parameters = endpoint.parameters || [];
    if (!parameters.length) return "";
    const required = parameters.filter((parameter) => parameter.required);
    const optional = parameters.filter((parameter) => !parameter.required);
    return `<div class="request-parameters">
        <h3 class="section-title request-parameters-title">Parameters</h3>
        <div class="request-parameter-heading" aria-hidden="true"><span>Name</span><span>Description and value</span></div>
        <div class="request-parameter-list">${required.map((parameter) => parameterInput(parameter, parameterValues)).join("")}</div>
        ${
            optional.length
                ? `<div class="request-optional-parameters">
            <button class="request-optional-toggle" data-optional-parameters-toggle type="button" aria-expanded="${optionalParametersOpen}">Additional parameters (${optional.length})<span aria-hidden="true">${optionalParametersOpen ? "−" : "+"}</span></button>
            ${optionalParametersOpen ? `<div class="request-parameter-list">${optional.map((parameter) => parameterInput(parameter, parameterValues)).join("")}</div>` : ""}
        </div>`
                : ""
        }
    </div>`;
}

function codePanel(endpoint, project, state = {}) {
    const content = Object.entries(endpoint.request?.content || {});
    const [contentType, schema] = content[0] || [null, null];
    const multipart = contentType === "multipart/form-data";
    const defaultCode = schema
        ? JSON.stringify(exampleForSchema(schema, project.schemas), null, 2)
        : "";
    const code = state.requestBody ?? defaultCode;
    const examples = requestExamples(
        endpoint,
        contentType,
        multipart ? "" : code,
        state.parameterValues || {},
        project,
        state.securityGroupIndex || 0,
        state.serverUrl,
    );
    const hasBody = content.length > 0;
    const securityGroups = securityGroupsFor(endpoint);
    const protectedEndpoint = securityGroups.length > 0;
    const tabs = {
        ...(hasBody && !multipart ? { json: "JSON" } : {}),
        curl: "cURL",
        python: "Python",
        javascript: "JavaScript",
        java: "Java",
    };
    const activeTab = Object.hasOwn(tabs, state.activeTab)
        ? state.activeTab
        : Object.keys(tabs)[0];
    const description =
        endpoint.request?.description ||
        (hasBody
            ? `Send ${contentType} data to this endpoint.`
            : "This endpoint does not define a request body.");

    return `<div data-code-panel="true">
        <div class="section-heading">
            <div><h2 class="section-title">${hasBody ? "Request body" : "Try this endpoint"}</h2><p class="mt-1.5 text-sm text-ink-400">${escapeHtml(description)}${hasBody ? " Click into the code below to edit it." : " The request is sent without a body."}</p></div>
            <span class="section-meta">interactive</span>
        </div>

        <div class="request-panel content-surface">
            ${parameterInputs(endpoint, state.parameterValues || {}, state.optionalParametersOpen)}
            <div class="panel-header">
                <div class="flex flex-wrap items-center gap-1">
                    ${Object.entries(tabs)
                        .map(
                            ([tab, label]) =>
                                `<button class="code-tab text-xs font-semibold px-3 py-1.5 rounded-md text-ink-400 hover:text-white hover:bg-ink-800${activeTab === tab ? " code-tab-active" : ""}" data-tab="${tab}" aria-pressed="${activeTab === tab}" aria-controls="code-${tab}" type="button">${label}</button>`,
                        )
                        .join("")}
                </div>
                <div class="flex items-center gap-2">
                    <span id="json-error" class="hidden text-[11px] font-medium text-danger" role="alert"></span>
                    <button class="copy-code w-7 h-7 flex items-center justify-center rounded-md text-ink-400 hover:text-white hover:bg-ink-800 transition-colors" data-copy-kind="code" aria-label="Copy code" type="button">${copyIcon}</button>
                </div>
            </div>
            <div class="overflow-x-auto code-scrollbar">
                ${
                    multipart
                        ? `<div class="multipart-fields px-4 py-4">${Object.entries(
                              schema?.properties || {},
                          )
                              .map(([name, property]) => {
                                  const binary =
                                      property?.format === "binary" ||
                                      property?.items?.format === "binary";
                                  const required = (
                                      schema.requiredProperties || []
                                  ).includes(name);
                                  return `<label class="block mb-3 text-sm text-ink-300"><span class="block mb-1">${escapeHtml(name)}</span>${binary ? `<input data-multipart-part="${escapeHtml(name)}" data-multipart-required="${required}" type="file" ${property?.type === "array" ? "multiple" : ""} class="request-parameter-input" aria-label="File for ${escapeHtml(name)}">` : `<input data-multipart-part="${escapeHtml(name)}" data-multipart-required="${required}" type="text" class="request-parameter-input" placeholder="${escapeHtml(name)}">`}</label>`;
                              })
                              .join("")}</div>`
                        : ""
                }
                ${hasBody && !multipart ? `<pre id="code-json" data-code-language="json" role="textbox" aria-label="Request JSON" aria-multiline="true" contenteditable="true" spellcheck="false" data-content-type="${escapeHtml(contentType)}" class="code-editor mono text-[13px] leading-6 text-ink-200 px-4 py-4 outline-none whitespace-pre"${activeTab === "json" ? "" : " hidden"}>${highlightedJson(code)}</pre>` : ""}
                ${Object.entries(examples)
                    .map(
                        ([language, markup]) =>
                            `<pre id="code-${language}" data-code-language="${language}" class="mono text-[13px] leading-6 text-ink-200 px-4 py-4 whitespace-pre-wrap"${activeTab === language ? "" : " hidden"}>${markup}</pre>`,
                    )
                    .join("")}
            </div>
            <div class="panel-footer">
                <span class="text-[11px] text-ink-500">${protectedEndpoint ? "Saved authorization is applied automatically." : "Requests are sent to this API."}</span>
                <button id="send-btn" class="primary-button flex items-center gap-2 disabled:opacity-60 disabled:cursor-wait justify-center text-xs font-semibold px-4 py-2 rounded-lg transition-colors shrink-0" type="button">
                    <svg class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="m5 12 14 0M13 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>
                    Send request
                </button>
            </div>
        </div>

        <div id="response-panel" class="response-panel content-surface mt-5" hidden>
            <div class="panel-header">
                <div class="flex items-center gap-3" role="status">
                    <span class="text-xs font-semibold text-ink-400">Live response</span>
                    <span id="response-status" class="mono text-xs font-bold px-2 py-0.5 rounded border" hidden></span>
                    <span id="response-time" class="text-[11px] text-ink-500"></span>
                </div>
                <button class="copy-response w-7 h-7 flex items-center justify-center rounded-md text-ink-400 hover:text-white hover:bg-ink-800 transition-colors" aria-label="Copy response body" type="button" disabled>${copyIcon}</button>
            </div>
            <details class="response-headers" data-response-headers hidden>
                <summary></summary>
                <p class="response-headers-empty" hidden>No response headers available.</p>
                <dl></dl>
            </details>
            <div class="overflow-x-auto code-scrollbar">
                <pre id="response-body" class="mono text-[13px] leading-6 text-ink-200 px-4 py-4 whitespace-pre"></pre>
            </div>
        </div>
    </div>`;
}

const responseChevron = `<svg class="response-chevron w-4 h-4 shrink-0 text-ink-500" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 9 6 6 6-6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function responseList(responses, schemas = {}) {
    if (!responses?.length) return "";
    return `<details class="responses-section section-block" open>
        <summary class="section-heading">
            <h2 class="section-title">Responses</h2>
            <span class="flex items-center gap-3"><span class="section-meta">${responses.length} ${responses.length === 1 ? "outcome" : "outcomes"}</span>${responseChevron}</span>
        </summary>
        <div class="space-y-3">${responses
            .map((response) => {
                const success = /^2/.test(response.statusCode || "");
                const schema = Object.values(response.content || {})[0];
                const example = schema
                    ? JSON.stringify(
                          responseExampleForSchema(schema, schemas),
                          null,
                          2,
                      )
                    : null;
                const responseHeader = `<div class="flex flex-1 min-w-0 gap-4 items-center p-4">
                <span class="mono font-bold ${success ? "response-status-success" : "response-status-error"} px-2 py-1 rounded text-sm shrink-0">${escapeHtml(response.statusCode || "—")}</span>
                <span class="text-sm text-ink-300">${escapeHtml(response.description || "Response")}</span>
            </div>`;
                return example
                    ? `<details class="response-disclosure content-surface overflow-hidden">
            <summary class="flex items-center cursor-pointer transition-colors">
                ${responseHeader}
                <span class="ml-auto mr-4">${responseChevron}</span>
            </summary>
            <pre class="response-example mono text-[13px] leading-6 text-ink-200 px-4 py-4 whitespace-pre overflow-x-auto">${highlightedJson(example)}</pre>
        </details>`
                    : `<div class="content-surface overflow-hidden">${responseHeader}</div>`;
            })
            .join("")}</div></details>`;
}

function markdownInline(value) {
    let result = escapeHtml(value);
    result = result.replace(
        /`([^`]+)`/g,
        '<code class="mono syntax-type bg-ink-850 rounded px-1.5 py-0.5 text-[.9em]">$1</code>',
    );
    result = result.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    result = result.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    result = result.replace(
        /\[([^\]]+)\]\(((?:https?:\/\/|\/|\.|#)[^\s)]+)\)/g,
        '<a class="text-primary hover:underline" href="$2" target="_blank" rel="noreferrer">$1</a>',
    );
    return result;
}

export function renderMarkdown(markdown = "") {
    const lines = String(markdown).replaceAll("\r\n", "\n").split("\n");
    const output = [];
    let listType = null;
    let inCode = false;
    let codeLanguage = "";
    let codeLines = [];
    let codeFence = null;

    const closeList = () => {
        if (listType) {
            output.push(`</${listType}>`);
            listType = null;
        }
    };
    const closeCode = () => {
        if (inCode) {
            output.push(
                `<pre class="mt-3 overflow-x-auto rounded-lg bg-ink-950 border border-ink-800 p-4 mono text-[13px] leading-6 text-ink-200"><code data-language="${escapeHtml(codeLanguage)}">${escapeHtml(codeLines.join("\n"))}</code></pre>`,
            );
            inCode = false;
            codeLanguage = "";
            codeLines = [];
            codeFence = null;
        }
    };

    for (const line of lines) {
        const fence = line.match(/^\s*(`{3,}|~{3,})\s*([\w-]*)\s*$/);
        if (fence) {
            closeList();
            if (
                inCode &&
                fence[1][0] === codeFence[0] &&
                fence[1].length >= codeFence.length
            )
                closeCode();
            else if (inCode) codeLines.push(line);
            else {
                inCode = true;
                codeFence = fence[1];
                codeLanguage = fence[2] || "";
            }
            continue;
        }
        if (inCode) {
            codeLines.push(line);
            continue;
        }
        const heading = line.match(/^\s*(#{1,6})\s+(.+?)\s*#*\s*$/);
        if (heading) {
            closeList();
            const level = heading[1].length;
            const styles = {
                1: "text-3xl",
                2: "text-2xl",
                3: "text-xl",
                4: "text-lg",
                5: "text-base",
                6: "text-sm",
            };
            output.push(
                `<h${level} class="${styles[level]} font-bold text-white ${level === 1 ? "mb-4" : "mt-6 mb-3"}">${markdownInline(heading[2])}</h${level}>`,
            );
            continue;
        }
        const unordered = line.match(/^\s*[-*]\s+(.+)$/);
        const ordered = line.match(/^\s*\d+\.\s+(.+)$/);
        if (unordered || ordered) {
            const nextList = ordered ? "ol" : "ul";
            if (listType !== nextList) {
                closeList();
                listType = nextList;
                output.push(
                    `<${listType} class="${listType === "ol" ? "list-decimal" : "list-disc"} pl-6 space-y-1 text-ink-300">`,
                );
            }
            output.push(
                `<li>${markdownInline((unordered || ordered)[1])}</li>`,
            );
            continue;
        }
        const quote = line.match(/^\s*>\s?(.*)$/);
        if (quote) {
            closeList();
            output.push(`<blockquote>${markdownInline(quote[1])}</blockquote>`);
            continue;
        }
        if (/^\s*([-*_])(?:\s*\1){2,}\s*$/.test(line)) {
            closeList();
            output.push("<hr>");
            continue;
        }
        if (!line.trim()) {
            closeList();
            continue;
        }
        closeList();
        output.push(`<p>${markdownInline(line)}</p>`);
    }
    closeList();
    closeCode();
    return output.join("");
}

function originLabel(block) {
    if (block.origin === "GENERATED") return "auto-generated";
    if (block.origin === "INHERITED") return "inherited";
    return "documented";
}

function blockSource(block) {
    const source = block.attributes?.source;
    const line = block.attributes?.line;
    return source
        ? `<span class="text-[10px] text-ink-500">${escapeHtml(source.split("/").pop())}${line ? `:${escapeHtml(line)}` : ""}</span>`
        : "";
}

function noticeBlock(block) {
    const level = block.attributes?.level || "info";
    const normalizedLevel = ["info", "warning", "danger"].includes(level)
        ? level
        : "info";
    const icons = { info: "i", warning: "!", danger: "!" };
    return `<aside class="notice-block notice-${normalizedLevel}" role="note">
        <div class="notice-heading"><span class="notice-icon" aria-hidden="true">${icons[normalizedLevel]}</span>${escapeHtml(normalizedLevel)}</div>
        <div class="markdown">${renderMarkdown(block.content)}</div>
    </aside>`;
}

function diagramBlock(block) {
    const renderer = block.attributes?.renderer || "unknown";
    const isMermaid = renderer === "mermaid";
    return `<section class="section-block diagram-panel" data-diagram="${escapeHtml(renderer)}">
        <div class="panel-header"><div><h2 class="section-title">Diagram</h2><p class="section-meta mt-1">${escapeHtml(renderer)}</p></div>${isMermaid ? '<button data-diagram-source-toggle class="diagram-action diagram-source-toggle text-xs font-semibold rounded-md px-3 py-1.5" type="button" aria-pressed="false" aria-label="Show source" title="Show source"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m8 8-4 4 4 4m8-8 4 4-4 4" stroke-linecap="round" stroke-linejoin="round"/><path class="diagram-source-slash" d="M4 4l16 16" stroke-linecap="round"/></svg></button>' : ""}<button data-diagram-render="${escapeHtml(renderer)}" class="diagram-action text-xs font-semibold rounded-md px-3 py-1.5${isMermaid ? " hidden" : ""}" type="button">Render</button></div>
        <div class="diagram-output hidden border-t border-ink-800 p-5"></div>
        <p class="diagram-status" role="status"></p>
        <pre class="diagram-source mono text-[13px] leading-6 px-5 py-4 overflow-x-auto whitespace-pre-wrap"${isMermaid ? " hidden" : ""}>${escapeHtml(block.content)}</pre>
    </section>`;
}

function securitySection(
    endpoint,
    project,
    block,
    authorization = {},
    selectedSecurityGroup = 0,
) {
    const requirements = securityGroupsFor(endpoint);
    if (!requirements.length && block.origin === "GENERATED") return "";
    const schemes = Object.fromEntries(
        (project.securitySchemes || []).map((scheme) => [scheme.name, scheme]),
    );
    const selected = requirements[selectedSecurityGroup] || [];
    const configured = selected.filter((name) => authorization[name]).length;
    return `<section class="section-block"><div class="section-heading"><h2 class="section-title">Authentication</h2><span class="section-meta">${requirements.length ? `${configured}/${selected.length} configured` : escapeHtml(originLabel(block))}</span></div>
        <div class="auth-surface content-surface">${
            requirements.length
                ? `${requirements.length > 1 ? `<label class="auth-field"><span class="auth-field-heading">Security alternative</span><select data-security-group class="request-parameter-input">${requirements.map((requirement, index) => `<option value="${index}" ${index === selectedSecurityGroup ? "selected" : ""}>${escapeHtml(requirement.join(" + "))}</option>`).join("")}</select></label>` : ""}<div>${selected
                      .map((name) => {
                          const scheme = schemes[name];
                          const details = scheme
                              ? [
                                    scheme.type,
                                    scheme.scheme,
                                    scheme.bearerFormat,
                                ]
                                    .filter(Boolean)
                                    .join(" · ")
                              : "Security requirement";
                          const placement = scheme?.parameterName
                              ? `${scheme.parameterName}${scheme.parameterLocation ? ` · ${String(scheme.parameterLocation).toLowerCase()}` : ""}`
                              : "Operation security requirement";
                          const status = authorization[name]
                              ? "configured"
                              : "not configured";
                          return `<div class="auth-row"><div><p class="auth-name">${escapeHtml(name)}</p><p class="auth-details">${escapeHtml(details)}</p></div><div class="text-right"><p class="auth-label">${escapeHtml(placement)}</p><p class="auth-status ${authorization[name] ? "auth-status-ready" : "auth-status-missing"}">${status}</p></div></div>`;
                      })
                      .join("")}</div>`
                : `<p class="text-sm text-ink-400">No authentication is required for this operation.</p>`
        }</div>
    </section>`;
}

function parametersSection() {
    return "";
}

function genericDocumentationBlock(block) {
    return `<section class="section-block content-surface p-5"><div class="flex items-center justify-between gap-3 mb-3"><p class="section-meta">${escapeHtml(block.type)}</p>${blockSource(block)}</div><pre class="whitespace-pre-wrap text-sm text-ink-300 font-sans leading-relaxed">${escapeHtml(block.content)}</pre></section>`;
}

function endpointReferenceBlock(block, project) {
    const method = String(block.attributes?.method || "").toUpperCase();
    const path = String(block.attributes?.path || "");
    const group = (project.groups || []).find((group) =>
        (group.endpoints || []).some(
            (endpoint) =>
                String(endpoint.method || "").toUpperCase() === method &&
                endpoint.path === path,
        ),
    );
    const endpoint = group?.endpoints?.find(
        (candidate) =>
            String(candidate.method || "").toUpperCase() === method &&
            candidate.path === path,
    );
    if (!endpoint || !group) return "";
    const resolvedGroupIndex = (project.groups || []).indexOf(group);
    const endpointIndex = group.endpoints.indexOf(endpoint);
    const key = `${resolvedGroupIndex}:${endpointIndex}`;
    const title = endpoint.summary || `${method} ${path}`;
    return `<section class="section-block endpoint-reference content-surface" data-endpoint-reference="${escapeHtml(key)}">
        <div class="endpoint-reference-details">
            ${methodBadge(method)}
            <div class="min-w-0"><p class="endpoint-reference-title">${escapeHtml(title)}</p><code class="endpoint-reference-path">${escapeHtml(path)}</code></div>
        </div>
        <button class="endpoint-reference-try secondary-button transition-colors motion-reduce:transition-none" data-page-try="${escapeHtml(key)}" type="button">Try</button>
    </section>`;
}

function documentationPageBlocks(blocks, project) {
    return (blocks || [])
        .map((block) => {
            if (block.type === "markdown")
                return `<section class="section-block prose-documentation markdown">${renderMarkdown(block.content)}${blockSource(block)}</section>`;
            if (block.type === "notice") return noticeBlock(block);
            if (block.type === "diagram") return diagramBlock(block);
            if (block.type === "endpoint")
                return endpointReferenceBlock(block, project);
            return genericDocumentationBlock(block);
        })
        .join("");
}

export function documentationBlocks(blocks, endpoint, project, state = {}) {
    const rendered = (block) => {
        if (block.type === "markdown")
            return `<section class="section-block prose-documentation markdown">${renderMarkdown(block.content)}${blockSource(block)}</section>`;
        if (block.type === "notice") return noticeBlock(block);
        if (block.type === "diagram") return diagramBlock(block);
        if (block.type === "slot") {
            const name = block.attributes?.name;
            if (name === "request")
                return `<section class="section-block">${codePanel(endpoint, project, { ...state, pathValues: state.pathValues })}</section>`;
            if (name === "responses")
                return responseList(endpoint.responses, project.schemas);
            if (name === "parameters") return parametersSection();
            if (name === "security")
                return securitySection(
                    endpoint,
                    project,
                    block,
                    state.authorization,
                    state.securityGroupIndex,
                );
        }
        return genericDocumentationBlock(block);
    };
    const authored = (blocks || []).filter(
        (block) => block.type === "markdown" || block.type === "notice",
    );
    const knownSlots = new Set([
        "security",
        "parameters",
        "request",
        "responses",
    ]);
    const diagrams = (blocks || []).filter(
        (block) =>
            block.type === "diagram" ||
            (block.type !== "markdown" &&
                block.type !== "notice" &&
                (block.type !== "slot" ||
                    !knownSlots.has(block.attributes?.name))),
    );
    const slotBlocks = (blocks || []).filter(
        (block) => block.type === "slot" && block.attributes?.name,
    );
    const orderedSlots = [
        "security",
        "parameters",
        "request",
        "responses",
    ].flatMap((name) =>
        slotBlocks.filter((block) => block.attributes.name === name),
    );
    return [...authored, ...orderedSlots, ...diagrams].map(rendered).join("");
}

function authorizationFieldLabel(scheme) {
    if (
        String(scheme.type || "").toUpperCase() === "HTTP" &&
        String(scheme.scheme || "").toLowerCase() === "bearer"
    ) {
        return "Bearer token";
    }
    if (String(scheme.type || "").toUpperCase() === "API_KEY") return "API key";
    return `${scheme.name} value`;
}

function authorizationSchemeDetails(scheme) {
    const type =
        String(scheme.type || "").toUpperCase() === "API_KEY"
            ? "API key"
            : String(scheme.scheme || scheme.type || "HTTP");
    const location = String(scheme.parameterLocation || "HEADER").toLowerCase();
    return `${type} · ${scheme.parameterName || "Authorization"} in ${location}`;
}

function authorizationModal(project, state = {}) {
    const schemes = project.securitySchemes || [];
    if (!schemes.length) return "";
    const values = state.authorization || {};
    const configured = schemes.filter((scheme) => values[scheme.name]).length;
    return `<div id="auth-modal" class="auth-modal-backdrop" role="presentation" data-auth-backdrop ${state.authorizationModalOpen ? "" : "hidden"}>
        <section class="auth-modal" role="dialog" aria-modal="true" aria-labelledby="auth-modal-title">
            <div class="auth-modal-header">
                <div><p class="eyebrow mb-2">Request authorization</p><h2 id="auth-modal-title" class="text-xl font-bold text-white">Authorize API requests</h2></div>
                <button id="auth-close" class="auth-close" type="button" aria-label="Close authorization dialog">×</button>
            </div>
            <p class="auth-modal-intro">Credentials stay in this browser and are added only to requests for the matching protected schemes.</p>
            <form id="authorization-form" class="auth-form">
                ${schemes
                    .map(
                        (scheme, index) => `<div class="auth-field">
                    <div class="auth-field-heading"><label for="auth-value-${index}">${escapeHtml(authorizationFieldLabel(scheme))}</label><span class="section-meta">${escapeHtml(scheme.name)}</span></div>
                    <div class="auth-input-wrap"><input id="auth-value-${index}" data-auth-scheme="${escapeHtml(scheme.name)}" class="auth-input" type="password" value="${escapeHtml(values[scheme.name] || "")}" placeholder="Enter ${escapeHtml(authorizationFieldLabel(scheme).toLowerCase())}" autocomplete="off" spellcheck="false"><button class="auth-toggle" data-auth-toggle="auth-value-${index}" type="button">Show</button></div>
                    <p class="auth-field-help">${escapeHtml(authorizationSchemeDetails(scheme))}</p>
                </div>`,
                    )
                    .join("")}
                <p class="auth-security-note">${configured ? `${configured} of ${schemes.length} scheme${schemes.length === 1 ? "" : "s"} configured.` : "No credentials configured yet."} Values are stored with browser local storage.</p>
                <div class="auth-modal-actions"><button id="clear-authorization" class="auth-clear" type="button" ${configured ? "" : "disabled"}>Clear all</button><div class="flex items-center gap-2"><button id="auth-cancel" class="auth-cancel" type="button">Cancel</button><button class="primary-button auth-save" type="submit">Save authorization</button></div></div>
            </form>
        </section>
    </div>`;
}

export function renderShell(
    project,
    selected,
    query,
    menuOpen = false,
    state = {},
) {
    const groups = project.groups || [];
    const documentationPages = project.documentationPages || [];
    const endpoint = selected?.endpoint;
    const selectedPage = Number.isInteger(state.selectedPageIndex)
        ? documentationPages[state.selectedPageIndex]
        : undefined;
    const selectedSchemaName = state.selectedSchemaName;
    const selectedSchema = selectedSchemaName
        ? project.schemas?.[selectedSchemaName]
        : null;
    const title = endpoint
        ? endpoint.summary || `${endpoint.method} ${endpoint.path}`
        : project.name || "Muonica";
    const description =
        endpoint?.description ||
        selected?.group.description ||
        project.description;
    const requestRequirements = requestAuthorizationRequirements(
        endpoint,
        state,
    );
    const endpointPath = endpoint?.path || "";

    const schemes = project.securitySchemes || [];
    const servers = project.servers || [];
    const configuredSchemes = schemes.filter(
        (scheme) => state.authorization?.[scheme.name],
    ).length;
    const authorizationLabel = configuredSchemes
        ? `Authorized · ${configuredSchemes}/${schemes.length}`
        : "Authorize";
    const sidebarWidth = clampSidebarWidth(state.sidebarWidth);

    return `<header class="doc-header sticky top-0 z-30 flex items-center justify-between h-16 px-4 lg:px-6 border-b backdrop-blur">
        <div class="flex items-center gap-3">
            <button id="menu-toggle" class="lg:hidden text-ink-400 hover:text-white" aria-label="Toggle navigation" aria-expanded="${menuOpen}"><svg class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 6h16M4 12h16M4 18h16" stroke-linecap="round"/></svg></button>
            <span class="text-white font-semibold tracking-tight text-[15px]">muonica</span>
            <span class="hidden sm:inline-block ml-1 text-[11px] font-medium text-ink-400 border border-ink-700 rounded px-1.5 py-0.5">API</span>
        </div>

        <div class="hidden md:flex items-center flex-1 max-w-md mx-8">
            <label class="flex items-center gap-2 w-full bg-ink-900 border border-ink-800 rounded-lg px-3 py-2 text-ink-400 hover:border-ink-600 transition-colors cursor-text">
                <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3" stroke-linecap="round"/></svg>
                <input id="search" class="docs-search-input w-full bg-transparent text-sm outline-none placeholder:text-ink-500 text-white" dir="ltr" placeholder="Search documentation" value="${escapeHtml(query)}" autocomplete="off">
                <kbd class="ml-auto text-[10px] text-ink-500 border border-ink-700 rounded px-1.5 py-0.5">⌘K</kbd>
            </label>
        </div>

        <div class="flex items-center gap-3 lg:gap-5 text-sm text-ink-300">
            <span class="hidden sm:inline text-ink-400">v${escapeHtml(project.version || "1.0")}</span>
            <span class="hidden sm:inline w-1.5 h-1.5 rounded-full bg-ink-600"></span>
            <div class="header-request-actions">
            ${
                servers.length
                    ? `<div class="server-menu-wrap">
                <button id="server-menu-toggle" class="server-button" type="button" aria-label="Choose request server" aria-haspopup="menu" aria-expanded="${Boolean(state.serverMenuOpen)}" title="Choose request server">
                    <svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="5" rx="1.5"/><rect x="3" y="15" width="18" height="5" rx="1.5"/><path d="M7 6.5h.01M7 17.5h.01" stroke-linecap="round" stroke-width="2.5"/></svg>
                    <span class="sr-only">${escapeHtml(servers.find((server) => server.url === state.serverUrl)?.description || state.serverUrl || "Request server")}</span>
                </button>
                <div class="server-menu" role="menu" aria-label="Request server" ${state.serverMenuOpen ? "" : "hidden"}>
                    <p class="server-menu-label">Request server</p>
                    ${servers.map((server) => `<button class="server-menu-option ${server.url === state.serverUrl ? "server-menu-option-active" : ""}" type="button" role="menuitemradio" aria-checked="${server.url === state.serverUrl}" data-server-url="${escapeHtml(server.url)}"><span>${escapeHtml(server.description || server.url)}</span><small>${escapeHtml(server.url)}</small></button>`).join("")}
                </div>
            </div>`
                    : ""
            }
            ${schemes.length ? `<button id="authorize-btn" class="authorize-button ${configuredSchemes ? "authorize-button-ready" : ""}" type="button" aria-haspopup="dialog" aria-expanded="${Boolean(state.authorizationModalOpen)}">${escapeHtml(authorizationLabel)}</button>` : ""}
            </div>
        </div>
    </header>
    ${
        menuOpen
            ? `<div data-preserve-scroll="mobile-navigation" class="fixed inset-x-0 top-16 z-30 max-h-[calc(100vh-64px)] overflow-y-auto border-b border-ink-800 bg-ink-950 p-6 lg:hidden">
        <label class="flex items-center gap-2 w-full bg-ink-900 border border-ink-800 rounded-lg px-3 py-2 text-ink-400 mb-6">
            <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3" stroke-linecap="round"/></svg>
            <input id="mobile-search" class="docs-search-input w-full bg-transparent text-sm outline-none placeholder:text-ink-500 text-white" dir="ltr" placeholder="Search documentation" value="${escapeHtml(query)}" autocomplete="off">
        </label>
        <nav aria-label="API navigation">${renderNavigation(documentationPages, groups, project.schemas, selected?.key, state.selectedPageIndex, query, state)}</nav>
    </div>`
            : ""
    }

    ${authorizationModal(project, state)}

    <div class="flex">
        <div data-sidebar-shell class="hidden lg:block sidebar-shell" style="--muonica-sidebar-width: ${sidebarWidth}px">
            <aside data-sidebar data-preserve-scroll="sidebar-navigation" class="doc-nav border-r border-ink-800 overflow-y-auto px-5 py-8">
            <nav id="sidebar" aria-label="API navigation">${renderNavigation(documentationPages, groups, project.schemas, selected?.key, state.selectedPageIndex, query, state)}</nav>
            </aside>
            <div class="sidebar-resizer" data-sidebar-resizer role="separator" aria-label="Resize navigation panel" aria-orientation="vertical" aria-valuemin="${SIDEBAR_WIDTH_MIN}" aria-valuemax="${SIDEBAR_WIDTH_MAX}" aria-valuenow="${sidebarWidth}" tabindex="0"></div>
        </div>

        <main class="docs-main flex-1 min-w-0 px-6 lg:px-12 py-10 lg:py-14">
            ${
                selectedPage
                    ? `<div class="mx-auto max-w-[1180px]"><div class="endpoint-hero"><p class="eyebrow mb-3">Documentation</p><h1 class="endpoint-title text-4xl lg:text-5xl font-extrabold text-white tracking-tight mb-4">${escapeHtml(selectedPage.title)}</h1></div><div class="docs-layout grid grid-cols-1 xl:grid-cols-[minmax(0,850px)_240px] gap-10 lg:gap-14"><article class="docs-article">${documentationPageBlocks(selectedPage.blocks, project)}</article><aside class="docs-aside hidden xl:block" data-table-of-contents-aside="article" aria-label="Page contents">${tableOfContents()}</aside></div></div>`
                    : endpoint
                      ? `<div class="mx-auto max-w-[1180px]">
                <div class="endpoint-hero">
                    <p class="eyebrow mb-3">${escapeHtml(selected.group.name || "API documentation")}</p>
                    <h1 class="endpoint-title text-4xl lg:text-5xl font-extrabold text-white tracking-tight mb-4">${escapeHtml(title)}</h1>
                    ${documentationStatuses(documentationStatusLabels(endpoint.badges))}
                    ${description ? `<p class="endpoint-description text-[15px] text-ink-300 leading-7 mb-7">${escapeHtml(description)}</p>` : ""}
                    <div class="endpoint-line" aria-label="API endpoint">
                        <div class="endpoint-address">
                            ${methodLabel(endpoint.method)}
                            <code id="endpoint-url" class="endpoint-path mono text-[13px] text-ink-200 px-2 py-1.5 flex-1">${escapeHtml(endpointPath)}</code>
                            <button class="copy-code shrink-0 w-8 h-8 flex items-center justify-center rounded-md text-ink-400 hover:text-white hover:bg-ink-800 transition-colors" data-copy="${escapeHtml(endpointPath)}" aria-label="Copy endpoint path" type="button">${copyIcon}</button>
                        </div>
                        ${
                            requestRequirements === null
                                ? ""
                                : `<button class="try-request-button secondary-button inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-md px-2.5 py-2 text-xs font-semibold leading-4 transition-colors motion-reduce:transition-none" data-try-request type="button"${requestRequirements ? ' aria-describedby="try-request-auth"' : ""}>
                            Try request
                            <svg class="h-3.5 w-3.5 shrink-0" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14m-5-5 5 5 5-5"/></svg>
                        </button>`
                        }
                    </div>
                    ${requestRequirements ? `<p id="try-request-auth" class="try-request-auth">Requires ${requestRequirements}</p>` : ""}
                </div>

                <div class="docs-layout endpoint-layout grid grid-cols-1 xl:grid-cols-[minmax(0,850px)_240px] gap-10 lg:gap-14">
                    <aside class="docs-aside endpoint-aside" data-table-of-contents-aside="endpoint" aria-label="Endpoint details">
                        <button class="endpoint-contents-toggle" data-toggle-contents type="button" aria-expanded="false" aria-controls="muonica:endpoint-contents" hidden>On this page<span aria-hidden="true">⌄</span></button>
                        ${tableOfContents("muonica:endpoint-contents")}
                        <a class="endpoint-openapi text-primary hover:text-white hover:underline" href="./openapi.json">OpenAPI schema →</a>
                    </aside>
                    <article class="docs-article">
                        ${documentationBlocks(endpoint.documentationBlocks, endpoint, project, state)}
                    </article>
                </div>
            </div>`
                      : selectedSchema
                        ? schemaPage(
                              selectedSchemaName,
                              selectedSchema,
                              project.schemas,
                          )
                        : renderEmpty(project)
            }
        </main>
    </div>`;
}

function renderNavigation(
    pages,
    groups,
    schemas,
    selectedKey,
    selectedPageIndex,
    query,
    state = {},
) {
    const term = query.trim().toLowerCase();
    const matchingPages = pages
        .map((page, index) => ({ page, index }))
        .filter(
            ({ page }) =>
                !term ||
                String(page.title || "")
                    .toLowerCase()
                    .includes(term),
        );
    const pageMarkup = matchingPages
        .map(
            ({ page, index }) =>
                `<button class="documentation-page-link w-full text-left rounded-lg px-3 py-2 text-sm transition-colors ${index === selectedPageIndex ? "text-white bg-ink-800 font-medium" : "text-ink-400 hover:text-ink-200 hover:bg-ink-900"}" data-documentation-page="${index}" ${index === selectedPageIndex ? 'aria-current="page"' : ""} type="button">${escapeHtml(page.title)}</button>`,
        )
        .join("");
    const documentationOpen =
        Boolean(term) || (state.documentationOpen ?? true);
    const pageSection = matchingPages.length
        ? `<details class="documentation-section mb-7" data-documentation-section${documentationOpen ? " open" : ""}>
            ${navigationSummary("Documentation", matchingPages.length, Number.isInteger(selectedPageIndex))}
            <div class="space-y-0.5 text-[14px]">${pageMarkup}</div>
        </details>`
        : "";
    const endpointMarkup = groups
        .map((group, groupIndex) => {
            const endpoints = (group.endpoints || []).filter(
                (endpoint) =>
                    !term ||
                    [
                        endpoint.path,
                        endpoint.summary,
                        endpoint.description,
                        group.name,
                    ]
                        .filter(Boolean)
                        .join(" ")
                        .toLowerCase()
                        .includes(term),
            );
            if (!endpoints.length) return "";
            const groupKey = String(groupIndex);
            const active = selectedKey?.startsWith(`${groupKey}:`);
            const open =
                Boolean(term) ||
                (state.endpointGroupsOpen?.get(groupKey) ?? active);
            return `<details class="endpoint-group mb-2" data-endpoint-group="${groupKey}"${open ? " open" : ""}>
        ${navigationSummary(group.name || "API", endpoints.length, active)}
        <div class="space-y-0.5 text-[14px] pb-3">${endpoints
            .map((endpoint) => {
                const key = `${groupIndex}:${group.endpoints.indexOf(endpoint)}`;
                const selected = key === selectedKey;
                const method = (endpoint.method || "API").toUpperCase();
                const labels = documentationStatusLabels(endpoint.badges);
                const tooltip = [
                    endpoint.summary,
                    `${method} ${endpoint.path}`,
                    ...labels,
                ]
                    .filter(Boolean)
                    .join("\n");

                return `<button class="endpoint-link w-full text-left -mx-3 px-3 rounded-lg transition-colors ${selected ? "text-white bg-ink-800 font-medium" : "text-ink-400 hover:text-ink-200 hover:bg-ink-900"}" data-endpoint="${key}" title="${escapeHtml(tooltip)}" ${selected ? 'aria-current="page"' : ""} type="button">
                ${methodLabel(method)}
                <span class="sidebar-endpoint-details">
                    <code class="sidebar-endpoint-path">${escapeHtml(endpoint.path)}</code>
                    ${documentationStatuses(labels, true)}
                </span>
            </button>`;
            })
            .join("")}</div></details>`;
        })
        .join("");
    const schemaMarkup = schemaNavigation(schemas, query, state);
    return pageSection || endpointMarkup || schemaMarkup
        ? `${pageSection}${endpointMarkup}${schemaMarkup}`
        : `<p class="text-sm text-ink-400">No matching documentation.</p>`;
}

function renderEmpty(project) {
    return `<div class="mx-auto max-w-2xl pt-16 text-center">
        <p class="text-[11px] font-semibold tracking-wider text-ink-500 uppercase mb-3">${escapeHtml(project.name || "Muonica")}</p>
        <h1 class="text-4xl font-extrabold text-white tracking-tight mb-3">No documented endpoints yet</h1>
        <p class="text-ink-400 leading-relaxed max-w-2xl mx-auto">Add Spring MVC handlers to see generated documentation here.</p>
    </div>`;
}
