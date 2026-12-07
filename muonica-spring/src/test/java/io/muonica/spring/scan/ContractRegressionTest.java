package io.muonica.spring.scan;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

import io.muonica.core.annotation.api.MuonicaResponse;
import io.muonica.core.model.api.*;
import io.muonica.openapi.OpenApiExporter;
import jakarta.validation.constraints.Size;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationContext;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;

class ContractRegressionTest {
    @Test
    void optionalParametersAndDefaultsAreNotRequired() throws Exception {
        var method =
                Controller.class.getDeclaredMethod(
                        "parameters", Optional.class, String.class, String.class, String.class);
        var parameters =
                new HandlerParameterResolver(new SchemaResolver())
                        .resolve(method, RequestMappingInfo.paths("/").build())
                        .parameters();
        assertFalse(parameters.get(0).required());
        assertFalse(parameters.get(1).required());
        assertFalse(parameters.get(2).required());
        assertFalse(parameters.get(3).required());
    }

    @Test
    void inheritedFieldsAreIncludedAndCollectionSizeIsNotStringLength() {
        var resolver = new SchemaResolver();
        var reference = resolver.resolve(Child.class);
        var properties = resolver.components().get(reference.ref()).properties();
        assertTrue(properties.containsKey("inherited"));
        assertFalse(properties.containsKey("ignored"));
        assertNull(properties.get("items").minLength());
        assertEquals(2, properties.get("text").minLength());
    }

    @Test
    void scopedAdviceOnlyAppliesToMatchingControllers() throws Exception {
        var context = mock(ApplicationContext.class);
        when(context.getBeansWithAnnotation(RestControllerAdvice.class))
                .thenReturn(Map.of("advice", new ScopedAdvice()));
        when(context.getBeansWithAnnotation(ControllerAdvice.class)).thenReturn(Map.of());
        var resolver = new HandlerResponseResolver(context, new SchemaResolver());
        var method = Controller.class.getDeclaredMethod("endpoint");
        var mapping = RequestMappingInfo.paths("/").build();
        assertTrue(
                resolver.resolve(method, mapping, Controller.class).stream()
                        .anyMatch(r -> r.statusCode().equals("418")));
        assertFalse(
                resolver.resolve(method, mapping, OtherController.class).stream()
                        .anyMatch(r -> r.statusCode().equals("418")));
    }

    @Test
    @SuppressWarnings("unchecked")
    void exporterExpandsAnyAndUsesUniqueOperationIds() {
        var project =
                project(
                        new ApiEndpoint("ANY", "/a", "C", "handler"),
                        new ApiEndpoint("GET", "/b", "C", "handler"));
        var paths =
                (Map<String, Map<String, Map<String, Object>>>)
                        (Map<?, ?>) new OpenApiExporter().export(project).get("paths");
        assertEquals(8, paths.get("/a").size());
        Set<Object> ids = new HashSet<>();
        paths.values()
                .forEach(path ->
                        path.values()
                                .forEach(operation ->
                                        assertTrue(ids.add(operation.get("operationId")))));
        assertEquals(9, ids.size());
    }

    @Test
    void exporterRejectsAmbiguousMappings() {
        var project =
                project(
                        new ApiEndpoint("GET", "/a", "C", "first"),
                        new ApiEndpoint("GET", "/a", "C", "second"));
        assertThrows(IllegalStateException.class, () -> new OpenApiExporter().export(project));
    }

    private ApiProject project(ApiEndpoint... endpoints) {
        return new ApiProject(
                "Test", List.of(new ApiGroup("Group", List.of(endpoints), List.of())), List.of());
    }

    static class Controller {
        void parameters(
                @RequestParam("optional") Optional<String> value,
                @RequestParam(name = "query", defaultValue = "x") String query,
                @RequestHeader(name = "header", defaultValue = "x") String header,
                @CookieValue(name = "cookie", defaultValue = "x") String cookie) {}

        void endpoint() {}
    }

    static class OtherController {}

    static class Parent {
        String inherited;
        transient String ignored;
    }

    static class Child extends Parent {
        @Size(min = 2)
        List<String> items;

        @Size(min = 2)
        String text;
    }

    @RestControllerAdvice(assignableTypes = Controller.class)
    static class ScopedAdvice {
        @ExceptionHandler(IllegalArgumentException.class)
        @MuonicaResponse(status = 418, description = "Error")
        public void handle() {}
    }
}
