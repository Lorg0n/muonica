package io.muonica.openapi;

import io.muonica.core.model.api.ApiEndpoint;
import io.muonica.core.model.api.ApiHeader;
import io.muonica.core.model.api.ApiParameter;
import io.muonica.core.model.api.ApiProject;
import io.muonica.core.model.api.ApiResponse;
import io.muonica.core.model.api.ApiSchema;
import io.muonica.core.model.security.ApiSecurityScheme;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/** Converts the neutral Muonica model to an OpenAPI 3.1.1 JSON-compatible document. */
public final class OpenApiExporter {
    public Map<String, Object> export(ApiProject project) {
        Map<String, Object> document = new LinkedHashMap<>();
        document.put("openapi", "3.1.1");
        Map<String, Object> info = new LinkedHashMap<>();
        info.put("title", project.name());
        info.put("version", project.version());
        putIfNotBlank(info, "description", project.description());
        document.put("info", info);
        if (!project.servers().isEmpty()) {
            document.put(
                    "servers",
                    project.servers().stream()
                            .map(server -> {
                                Map<String, Object> value = new LinkedHashMap<>();
                                value.put("url", server.url());
                                putIfNotBlank(value, "description", server.description());
                                return value;
                            })
                            .toList());
        }

        Map<String, Object> paths = new TreeMap<>();
        Set<String> operationIds = new HashSet<>();
        project.groups()
                .forEach(group ->
                        group.endpoints()
                                .forEach(endpoint -> {
                                    List<String> methods =
                                            "ANY".equals(endpoint.method())
                                                    ? List.of(
                                                            "get", "put", "post", "delete",
                                                            "options", "head", "patch", "trace")
                                                    : List.of(
                                                            endpoint.method()
                                                                    .toLowerCase(Locale.ROOT));
                                    for (String method : methods) {
                                        @SuppressWarnings("unchecked")
                                        Map<String, Object> pathItem =
                                                (Map<String, Object>)
                                                        paths.computeIfAbsent(
                                                                endpoint.path(),
                                                                ignored -> new LinkedHashMap<>());
                                        if (pathItem.containsKey(method)) {
                                            throw new IllegalStateException(
                                                    "Multiple operations map to "
                                                            + method.toUpperCase(Locale.ROOT)
                                                            + " "
                                                            + endpoint.path()
                                                            + "; OpenAPI cannot represent Spring mapping conditions separately");
                                        }
                                        String baseId =
                                                endpoint.controller() + "_" + endpoint.handler();
                                        String id = baseId;
                                        if (!operationIds.add(id)) {
                                            String suffix =
                                                    method
                                                            + "_"
                                                            + endpoint.path()
                                                                    .replaceAll(
                                                                            "[^A-Za-z0-9]+", "_");
                                            id = baseId + "_" + suffix;
                                            for (int n = 2; !operationIds.add(id); n++)
                                                id = baseId + "_" + suffix + "_" + n;
                                        }
                                        pathItem.put(method, operation(endpoint, group.name(), id));
                                    }
                                }));
        document.put("paths", paths);

        Map<String, Object> components = new LinkedHashMap<>();
        Map<String, Object> schemas = new TreeMap<>();
        project.schemas().forEach((name, schema) -> schemas.put(name, schema(schema)));
        if (!schemas.isEmpty()) components.put("schemas", schemas);
        Map<String, Object> securitySchemes = new TreeMap<>();
        project.securitySchemes()
                .forEach(scheme -> securitySchemes.put(scheme.name(), securityScheme(scheme)));
        if (!securitySchemes.isEmpty()) components.put("securitySchemes", securitySchemes);
        if (!components.isEmpty()) document.put("components", components);
        return document;
    }

    private Map<String, Object> operation(ApiEndpoint endpoint, String group, String operationId) {
        Map<String, Object> operation = new LinkedHashMap<>();
        operation.put("operationId", operationId);
        operation.put("tags", List.of(group));
        putIfNotBlank(operation, "summary", endpoint.summary());
        putIfNotBlank(operation, "description", endpoint.description());
        if (!endpoint.parameters().isEmpty()) {
            operation.put(
                    "parameters", endpoint.parameters().stream().map(this::parameter).toList());
        }
        if (endpoint.request() != null) {
            Map<String, Object> request = new LinkedHashMap<>();
            request.put("required", endpoint.request().required());
            putIfNotBlank(request, "description", endpoint.request().description());
            request.put("content", content(endpoint.request().content()));
            operation.put("requestBody", request);
        }
        Map<String, Object> responses = new TreeMap<>();
        endpoint.responses()
                .forEach(response -> responses.put(response.statusCode(), response(response)));
        operation.put("responses", responses);
        if (!endpoint.securityRequirements().isEmpty()) {
            operation.put(
                    "security",
                    endpoint.securityRequirements().stream()
                            .map(requirementGroup ->
                                    requirementGroup.stream()
                                            .collect(
                                                    LinkedHashMap::new,
                                                    (map, name) -> map.put(name, List.of()),
                                                    LinkedHashMap::putAll))
                            .toList());
        }
        if (!endpoint.badges().isEmpty()) operation.put("x-muonica-badges", endpoint.badges());
        return operation;
    }

    private Map<String, Object> parameter(ApiParameter parameter) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("name", parameter.name());
        result.put("in", parameter.location().name().toLowerCase(Locale.ROOT));
        result.put("required", parameter.required());
        putIfNotBlank(result, "description", parameter.description());
        result.put("schema", schema(parameter.schema()));
        return result;
    }

    private Map<String, Object> response(ApiResponse response) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put(
                "description",
                response.description() == null || response.description().isBlank()
                        ? "Response"
                        : response.description());
        if (!response.content().isEmpty()) result.put("content", content(response.content()));
        if (!response.headers().isEmpty()) {
            Map<String, Object> headers = new TreeMap<>();
            response.headers().forEach((name, header) -> headers.put(name, header(header)));
            result.put("headers", headers);
        }
        return result;
    }

    private Map<String, Object> header(ApiHeader header) {
        Map<String, Object> result = new LinkedHashMap<>();
        putIfNotBlank(result, "description", header.description());
        result.put("schema", schema(header.schema()));
        return result;
    }

    private Map<String, Object> content(Map<String, ApiSchema> schemas) {
        Map<String, Object> content = new TreeMap<>();
        schemas.forEach((contentType, schema) ->
                content.put(contentType, Map.of("schema", schema(schema))));
        return content;
    }

    private Map<String, Object> schema(ApiSchema schema) {
        Map<String, Object> result = new LinkedHashMap<>();
        if (schema.ref() != null && !schema.ref().isBlank()) {
            result.put("$ref", "#/components/schemas/" + schema.ref());
            putIfNotBlank(result, "description", schema.description());
            if (schema.example() != null)
                result.put("examples", List.of(coerce(schema.example(), schema)));
            if (schema.defaultValue() != null)
                result.put("default", coerce(schema.defaultValue(), schema));
            return result;
        }
        putIfNotBlank(result, "type", schema.type());
        putIfNotBlank(result, "format", schema.format());
        putIfNotBlank(result, "description", schema.description());
        if (schema.example() != null)
            result.put("examples", List.of(coerce(schema.example(), schema)));
        if (schema.defaultValue() != null)
            result.put("default", coerce(schema.defaultValue(), schema));
        if (!schema.properties().isEmpty())
            result.put(
                    "properties",
                    schema.properties().entrySet().stream()
                            .collect(
                                    LinkedHashMap::new,
                                    (map, item) -> map.put(item.getKey(), schema(item.getValue())),
                                    LinkedHashMap::putAll));
        if (!schema.requiredProperties().isEmpty())
            result.put("required", schema.requiredProperties());
        if (schema.items() != null) result.put("items", schema(schema.items()));
        if (!schema.enumValues().isEmpty()) result.put("enum", schema.enumValues());
        if (schema.minLength() != null) result.put("minLength", schema.minLength());
        if (schema.maxLength() != null) result.put("maxLength", schema.maxLength());
        putIfNotBlank(result, "pattern", schema.pattern());
        if (schema.minimum() != null) result.put("minimum", schema.minimum());
        if (schema.maximum() != null) result.put("maximum", schema.maximum());
        return result;
    }

    private Map<String, Object> securityScheme(ApiSecurityScheme scheme) {
        Map<String, Object> result = new LinkedHashMap<>();
        if (scheme.type() == ApiSecurityScheme.Type.HTTP) {
            result.put("type", "http");
            result.put("scheme", scheme.scheme());
            putIfNotBlank(result, "bearerFormat", scheme.bearerFormat());
        } else {
            result.put("type", "apiKey");
            result.put("name", scheme.parameterName());
            result.put("in", scheme.parameterLocation().name().toLowerCase(Locale.ROOT));
        }
        return result;
    }

    private static void putIfNotBlank(Map<String, Object> target, String key, String value) {
        if (value != null && !value.isBlank()) target.put(key, value);
    }

    private static Object coerce(String value, ApiSchema schema) {
        String trimmed = value == null ? "" : value.trim();
        if ("array".equals(schema.type()) && trimmed.startsWith("[") && trimmed.endsWith("]")) {
            String body = trimmed.substring(1, trimmed.length() - 1).trim();
            if (body.isEmpty()) return List.of();
            return splitJsonElements(body).stream()
                    .map(item -> coerce(item, schema.items()))
                    .toList();
        }
        try {
            if ("integer".equals(schema.type())) return Long.valueOf(value);
            if ("number".equals(schema.type())) return Double.valueOf(value);
            if ("boolean".equals(schema.type())) return Boolean.valueOf(value);
        } catch (NumberFormatException ignored) {
            // Preserve invalid examples verbatim instead of failing document generation.
        }
        return value;
    }

    private static List<String> splitJsonElements(String value) {
        List<String> elements = new ArrayList<>();
        int start = 0;
        int depth = 0;
        boolean quoted = false;
        for (int index = 0; index < value.length(); index++) {
            char character = value.charAt(index);
            if (character == '"' && (index == 0 || value.charAt(index - 1) != '\\'))
                quoted = !quoted;
            if (quoted) continue;
            if (character == '[' || character == '{') depth++;
            else if (character == ']' || character == '}') depth--;
            else if (character == ',' && depth == 0) {
                elements.add(value.substring(start, index).trim());
                start = index + 1;
            }
        }
        elements.add(value.substring(start).trim());
        return elements;
    }
}
