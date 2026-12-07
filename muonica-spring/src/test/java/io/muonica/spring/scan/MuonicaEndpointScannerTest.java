package io.muonica.spring.scan;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.muonica.core.annotation.api.MuonicaGroup;
import io.muonica.core.annotation.api.MuonicaResponse;
import io.muonica.core.model.documentation.DocumentationBlock;
import io.muonica.core.model.documentation.DocumentationWarning;
import io.muonica.spring.config.MuonicaDocumentation;
import io.muonica.spring.documentation.DocumentationResolution;
import java.lang.reflect.AnnotatedElement;
import java.lang.reflect.Method;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;
import org.junit.jupiter.api.Test;
import org.springframework.boot.webmvc.error.ErrorController;
import org.springframework.context.ApplicationContext;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.mvc.method.RequestMappingInfo;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

class MuonicaEndpointScannerTest {

    @Test
    void mergesExplicitGroupsAndPreservesControllerDocumentation() throws Exception {
        RequestMappingHandlerMapping mappings = mock(RequestMappingHandlerMapping.class);
        when(mappings.getHandlerMethods())
                .thenReturn(
                        Map.of(
                                RequestMappingInfo.paths("/a").methods(RequestMethod.GET).build(),
                                new HandlerMethod(
                                        new GroupA(), GroupA.class.getDeclaredMethod("endpoint")),
                                RequestMappingInfo.paths("/b").methods(RequestMethod.GET).build(),
                                new HandlerMethod(
                                        new GroupB(), GroupB.class.getDeclaredMethod("endpoint")),
                                RequestMappingInfo.paths("/c").methods(RequestMethod.GET).build(),
                                new HandlerMethod(
                                        new GroupC(), GroupC.class.getDeclaredMethod("endpoint"))));
        Function<AnnotatedElement, DocumentationResolution> resolver =
                source -> {
                    if (source == GroupA.class || source == GroupB.class) {
                        String name = ((Class<?>) source).getSimpleName();
                        return new DocumentationResolution(
                                List.of(new DocumentationBlock("text", name, Map.of())),
                                List.of(new DocumentationWarning("TEST", name, null, name)));
                    }
                    return DocumentationResolution.empty();
                };
        MuonicaEndpointScanner scanner =
                new MuonicaEndpointScanner(
                        mappings,
                        mock(ApplicationContext.class),
                        new MockEnvironment(),
                        documentation(),
                        resolver);

        var groups = scanner.scan().groups();
        assertEquals(1, groups.size());
        var group = groups.get(0);
        assertEquals("Shared", group.name());
        assertEquals("Description", group.description());
        assertEquals(
                List.of("/a", "/b", "/c"),
                group.endpoints().stream().map(endpoint -> endpoint.path()).toList());
        assertEquals(
                List.of("GroupA", "GroupB"),
                group.documentationBlocks().stream().map(DocumentationBlock::content).toList());
        assertEquals(2, group.documentationWarnings().size());
        assertEquals("GroupA", group.endpoints().get(0).documentationBlocks().get(0).content());
        assertEquals("GroupB", group.endpoints().get(1).documentationBlocks().get(0).content());
    }

    @Test
    void warnsAndOmitsConflictingGroupDescriptions() throws Exception {
        RequestMappingHandlerMapping mappings = mock(RequestMappingHandlerMapping.class);
        when(mappings.getHandlerMethods())
                .thenReturn(
                        Map.of(
                                RequestMappingInfo.paths("/a").build(),
                                        new HandlerMethod(
                                                new GroupA(),
                                                GroupA.class.getDeclaredMethod("endpoint")),
                                RequestMappingInfo.paths("/d").build(),
                                        new HandlerMethod(
                                                new GroupD(),
                                                GroupD.class.getDeclaredMethod("endpoint"))));
        var scanner =
                new MuonicaEndpointScanner(
                        mappings,
                        mock(ApplicationContext.class),
                        new MockEnvironment(),
                        documentation(),
                        ignored -> DocumentationResolution.empty());
        var group = scanner.scan().groups().get(0);
        assertNull(group.description());
        assertEquals("CONFLICTING_GROUP_DESCRIPTIONS", group.documentationWarnings().get(0).type());
    }

    @Test
    void resolvesControllerDocumentationOnceForAllControllerEndpoints() throws Exception {
        TestController controller = new TestController();
        Method firstMethod = TestController.class.getDeclaredMethod("first");
        Method secondMethod = TestController.class.getDeclaredMethod("second");
        RequestMappingInfo firstMapping =
                RequestMappingInfo.paths("/first").methods(RequestMethod.GET).build();
        RequestMappingInfo secondMapping =
                RequestMappingInfo.paths("/second").methods(RequestMethod.GET).build();

        RequestMappingHandlerMapping handlerMapping = mock(RequestMappingHandlerMapping.class);
        when(handlerMapping.getHandlerMethods())
                .thenReturn(
                        Map.of(
                                firstMapping, new HandlerMethod(controller, firstMethod),
                                secondMapping, new HandlerMethod(controller, secondMethod)));

        ApplicationContext applicationContext = mock(ApplicationContext.class);

        AtomicInteger controllerResolutions = new AtomicInteger();
        Function<AnnotatedElement, DocumentationResolution> resolver =
                source -> {
                    if (source instanceof Class<?>) controllerResolutions.incrementAndGet();
                    return DocumentationResolution.empty();
                };

        MuonicaEndpointScanner scanner =
                new MuonicaEndpointScanner(
                        handlerMapping,
                        applicationContext,
                        new MockEnvironment(),
                        documentation(),
                        resolver);

        assertEquals(2, scanner.scan().groups().get(0).endpoints().size());
        assertEquals(1, controllerResolutions.get());
    }

    @Test
    void excludesErrorControllerMappings() throws Exception {
        TestController controller = new TestController();
        ErrorTestController errorController = new ErrorTestController();
        Method endpoint = TestController.class.getDeclaredMethod("first");
        Method jsonError = ErrorTestController.class.getDeclaredMethod("jsonError");
        Method htmlError = ErrorTestController.class.getDeclaredMethod("htmlError");
        RequestMappingInfo endpointMapping =
                RequestMappingInfo.paths("/first").methods(RequestMethod.GET).build();
        RequestMappingInfo jsonErrorMapping = RequestMappingInfo.paths("/error").build();
        RequestMappingInfo htmlErrorMapping =
                RequestMappingInfo.paths("/error").produces("text/html").build();

        RequestMappingHandlerMapping handlerMapping = mock(RequestMappingHandlerMapping.class);
        when(handlerMapping.getHandlerMethods())
                .thenReturn(
                        Map.of(
                                endpointMapping, new HandlerMethod(controller, endpoint),
                                jsonErrorMapping, new HandlerMethod(errorController, jsonError),
                                htmlErrorMapping, new HandlerMethod(errorController, htmlError)));

        ApplicationContext applicationContext = mock(ApplicationContext.class);

        MuonicaEndpointScanner scanner =
                new MuonicaEndpointScanner(
                        handlerMapping,
                        applicationContext,
                        new MockEnvironment(),
                        documentation(),
                        ignored -> DocumentationResolution.empty());

        assertEquals(1, scanner.scan().groups().size());
        assertEquals("TestController", scanner.scan().groups().get(0).name());
        assertEquals("/first", scanner.scan().groups().get(0).endpoints().get(0).path());
    }

    @Test
    void addsResponsesDeclaredByGlobalExceptionAdviceWithoutOverridingEndpointResponses()
            throws Exception {
        TestController controller = new TestController();
        Method endpoint = TestController.class.getDeclaredMethod("first");
        RequestMappingInfo endpointMapping =
                RequestMappingInfo.paths("/first").methods(RequestMethod.GET).build();

        RequestMappingHandlerMapping handlerMapping = mock(RequestMappingHandlerMapping.class);
        when(handlerMapping.getHandlerMethods())
                .thenReturn(Map.of(endpointMapping, new HandlerMethod(controller, endpoint)));

        ApplicationContext applicationContext = mock(ApplicationContext.class);
        when(applicationContext.getBeansWithAnnotation(RestControllerAdvice.class))
                .thenReturn(Map.of("testExceptionHandler", new TestExceptionHandler()));
        when(applicationContext.getBeansWithAnnotation(
                        org.springframework.web.bind.annotation.ControllerAdvice.class))
                .thenReturn(Map.of());

        MuonicaEndpointScanner scanner =
                new MuonicaEndpointScanner(
                        handlerMapping,
                        applicationContext,
                        new MockEnvironment(),
                        documentation(),
                        ignored -> DocumentationResolution.empty());

        var responses = scanner.scan().groups().get(0).endpoints().get(0).responses();
        assertEquals(3, responses.size());
        assertEquals(
                "Endpoint-specific bad request",
                responses.stream()
                        .filter(response -> response.statusCode().equals("400"))
                        .findFirst()
                        .orElseThrow()
                        .description());
        assertEquals(
                "Internal server error",
                responses.stream()
                        .filter(response -> response.statusCode().equals("500"))
                        .findFirst()
                        .orElseThrow()
                        .description());
        assertEquals(
                "TestError",
                responses.stream()
                        .filter(response -> response.statusCode().equals("500"))
                        .findFirst()
                        .orElseThrow()
                        .content()
                        .get("application/json")
                        .ref());
    }

    @Test
    void skipsUnresolvablePagesAndRetainsTheirWarningsInLenientMode() throws Exception {
        MuonicaEndpointScanner scanner =
                scannerForPages(
                        MuonicaDocumentation.builder()
                                .project("Test", "1.0", null)
                                .page("Broken", "ignored")
                                .build(),
                        page ->
                                new DocumentationResolution(
                                        List.of(),
                                        List.of(
                                                new DocumentationWarning(
                                                        "INVALID_PAGE_SOURCE",
                                                        page.title(),
                                                        null,
                                                        "Page source is invalid"))));

        var project = scanner.scan();

        assertEquals(List.of(), project.documentationPages());
        assertEquals("INVALID_PAGE_SOURCE", project.documentationWarnings().get(0).type());
    }

    @Test
    void skipsDuplicatePagesAndRetainsTheirWarningsInLenientMode() throws Exception {
        DocumentationBlock block =
                new DocumentationBlock("markdown", "Page", Map.of("source", "test"));
        MuonicaEndpointScanner scanner =
                scannerForPages(
                        MuonicaDocumentation.builder()
                                .project("Test", "1.0", null)
                                .page("Overview", "first")
                                .page("Overview", "second")
                                .build(),
                        page -> new DocumentationResolution(List.of(block), List.of()));

        var project = scanner.scan();

        assertEquals(1, project.documentationPages().size());
        assertEquals("DUPLICATE_PAGE_TITLE", project.documentationWarnings().get(0).type());
    }

    private MuonicaEndpointScanner scannerForPages(
            MuonicaDocumentation documentation,
            Function<MuonicaDocumentation.Page, DocumentationResolution> pageResolver)
            throws Exception {
        TestController controller = new TestController();
        Method endpoint = TestController.class.getDeclaredMethod("first");
        RequestMappingHandlerMapping handlerMapping = mock(RequestMappingHandlerMapping.class);
        when(handlerMapping.getHandlerMethods())
                .thenReturn(
                        Map.of(
                                RequestMappingInfo.paths("/first")
                                        .methods(RequestMethod.GET)
                                        .build(),
                                new HandlerMethod(controller, endpoint)));

        ApplicationContext applicationContext = mock(ApplicationContext.class);
        return new MuonicaEndpointScanner(
                handlerMapping,
                applicationContext,
                new MockEnvironment(),
                documentation,
                ignored -> DocumentationResolution.empty(),
                pageResolver,
                false);
    }

    private static MuonicaDocumentation documentation() {
        return MuonicaDocumentation.builder().project("Test", "1.0", null).build();
    }

    static final class TestController {
        @RequestMapping(path = "/first", method = RequestMethod.GET)
        @MuonicaResponse(
                status = 400,
                description = "Endpoint-specific bad request",
                body = TestError.class)
        public String first() {
            return "first";
        }

        @RequestMapping(path = "/second", method = RequestMethod.GET)
        public String second() {
            return "second";
        }
    }

    @MuonicaGroup(name = "Shared", description = "Description")
    static final class GroupA {
        public String endpoint() {
            return "a";
        }
    }

    @MuonicaGroup(name = "Shared", description = "Description")
    static final class GroupB {
        public String endpoint() {
            return "b";
        }
    }

    @MuonicaGroup(name = "Shared")
    static final class GroupC {
        public String endpoint() {
            return "c";
        }
    }

    @MuonicaGroup(name = "Shared", description = "Other")
    static final class GroupD {
        public String endpoint() {
            return "d";
        }
    }

    @RestControllerAdvice
    static final class TestExceptionHandler {
        @ExceptionHandler(IllegalArgumentException.class)
        @MuonicaResponse(status = 400, description = "Global bad request", body = TestError.class)
        public ResponseEntity<TestError> badRequest() {
            return ResponseEntity.badRequest().body(new TestError("bad_request"));
        }

        @ExceptionHandler(Exception.class)
        @MuonicaResponse(
                status = 500,
                description = "Internal server error",
                body = TestError.class)
        public ResponseEntity<TestError> internalError() {
            return ResponseEntity.internalServerError().body(new TestError("internal_error"));
        }
    }

    record TestError(String code) {}

    static final class ErrorTestController implements ErrorController {
        @RequestMapping("/error")
        public String jsonError() {
            return "error";
        }

        @RequestMapping(path = "/error", produces = "text/html")
        public String htmlError() {
            return "error";
        }
    }
}
