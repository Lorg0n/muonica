package io.muonica.spring.config;

import io.muonica.core.model.api.ApiParameter;
import io.muonica.core.model.api.ApiServer;
import io.muonica.core.model.security.ApiSecurityScheme;
import java.util.ArrayList;
import java.util.List;

/** Project-level documentation metadata supplied by an application configuration bean. */
public final class MuonicaDocumentation {
    private final String title;
    private final String version;
    private final String description;
    private final List<ApiServer> servers;
    private final List<Page> pages;
    private final List<ApiSecurityScheme> securitySchemes;

    private MuonicaDocumentation(Builder builder) {
        title = builder.title;
        version = builder.version;
        description = builder.description;
        servers = List.copyOf(builder.servers);
        pages = List.copyOf(builder.pages);
        securitySchemes = List.copyOf(builder.securitySchemes);
    }

    public static Builder builder() {
        return new Builder();
    }

    public String title() {
        return title;
    }

    public String version() {
        return version;
    }

    public String description() {
        return description;
    }

    public List<ApiServer> servers() {
        return servers;
    }

    public List<Page> pages() {
        return pages;
    }

    public List<ApiSecurityScheme> securitySchemes() {
        return securitySchemes;
    }

    /** A standalone page backed by inline Markdown or a resource location. */
    public record Page(String title, String content, String file) {}

    public static final class Builder {
        private String title;
        private String version;
        private String description;
        private final List<ApiServer> servers = new ArrayList<>();
        private final List<Page> pages = new ArrayList<>();
        private final List<ApiSecurityScheme> securitySchemes = new ArrayList<>();

        public Builder project(String title, String version, String description) {
            this.title = title;
            this.version = version;
            this.description = description;
            return this;
        }

        public Builder server(String url, String description) {
            servers.add(new ApiServer(url, blankToNull(description)));
            return this;
        }

        public Builder page(String title, String markdown) {
            pages.add(new Page(title, markdown, ""));
            return this;
        }

        public Builder pageFromFile(String title, String location) {
            pages.add(new Page(title, "", location));
            return this;
        }

        public Builder bearerAuth(String name, String bearerFormat) {
            securitySchemes.add(
                    new ApiSecurityScheme(
                            name,
                            ApiSecurityScheme.Type.HTTP,
                            "bearer",
                            bearerFormat,
                            "Authorization",
                            ApiParameter.ParameterLocation.HEADER));
            return this;
        }

        public Builder apiKeyAuth(String name, String parameterName) {
            return apiKeyAuth(name, parameterName, ApiParameter.ParameterLocation.HEADER);
        }

        public Builder apiKeyAuth(
                String name,
                String parameterName,
                ApiParameter.ParameterLocation parameterLocation) {
            securitySchemes.add(
                    new ApiSecurityScheme(
                            name,
                            ApiSecurityScheme.Type.API_KEY,
                            null,
                            null,
                            parameterName,
                            parameterLocation));
            return this;
        }

        public Builder httpAuth(
                String name,
                String scheme,
                String bearerFormat,
                String parameterName,
                ApiParameter.ParameterLocation parameterLocation) {
            securitySchemes.add(
                    new ApiSecurityScheme(
                            name,
                            ApiSecurityScheme.Type.HTTP,
                            scheme,
                            bearerFormat,
                            parameterName,
                            parameterLocation));
            return this;
        }

        public MuonicaDocumentation build() {
            return new MuonicaDocumentation(this);
        }

        private static String blankToNull(String value) {
            return value == null || value.isBlank() ? null : value;
        }
    }
}
