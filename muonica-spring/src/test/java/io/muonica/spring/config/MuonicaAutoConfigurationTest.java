package io.muonica.spring.config;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import io.muonica.core.model.api.ApiParameter;
import io.muonica.spring.scan.MuonicaEndpointScanner;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.ApplicationContext;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.web.servlet.mvc.method.annotation.RequestMappingHandlerMapping;

class MuonicaAutoConfigurationTest {

    @Test
    void supportsQueryAndCookieApiKeyLocations() {
        MuonicaDocumentation documentation =
                MuonicaDocumentation.builder()
                        .project("Test", "1.0", null)
                        .apiKeyAuth("queryKey", "api_key", ApiParameter.ParameterLocation.QUERY)
                        .apiKeyAuth(
                                "cookieKey", "session_key", ApiParameter.ParameterLocation.COOKIE)
                        .build();

        assertEquals(
                ApiParameter.ParameterLocation.QUERY,
                documentation.securitySchemes().get(0).parameterLocation());
        assertEquals(
                ApiParameter.ParameterLocation.COOKIE,
                documentation.securitySchemes().get(1).parameterLocation());
    }

    @Test
    void rejectsMissingDocumentationBean() {
        ObjectProvider<MuonicaDocumentation> provider = provider(Stream.empty());

        IllegalStateException error =
                assertThrows(IllegalStateException.class, () -> scanner(provider));

        assertEquals(
                "Muonica requires exactly one MuonicaDocumentation bean; found 0. "
                        + "Define one with @Bean in a @Configuration class.",
                error.getMessage());
    }

    @Test
    void rejectsMultipleDocumentationBeans() {
        ObjectProvider<MuonicaDocumentation> provider =
                provider(Stream.of(documentation(), documentation()));

        IllegalStateException error =
                assertThrows(IllegalStateException.class, () -> scanner(provider));

        assertEquals(
                "Muonica requires exactly one MuonicaDocumentation bean; found 2. "
                        + "Define one with @Bean in a @Configuration class.",
                error.getMessage());
    }

    private MuonicaEndpointScanner scanner(ObjectProvider<MuonicaDocumentation> provider) {
        return new MuonicaAutoConfiguration()
                .muonicaEndpointScanner(
                        mock(RequestMappingHandlerMapping.class),
                        mock(ApplicationContext.class),
                        new StandardEnvironment(),
                        provider);
    }

    @SuppressWarnings("unchecked")
    private ObjectProvider<MuonicaDocumentation> provider(
            Stream<MuonicaDocumentation> documentation) {
        ObjectProvider<MuonicaDocumentation> provider = mock(ObjectProvider.class);
        when(provider.orderedStream()).thenReturn(documentation);
        return provider;
    }

    private MuonicaDocumentation documentation() {
        return MuonicaDocumentation.builder().project("Test", "1.0", null).build();
    }
}
