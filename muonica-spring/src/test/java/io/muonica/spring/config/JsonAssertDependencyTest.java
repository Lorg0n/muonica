package io.muonica.spring.config;

import org.junit.jupiter.api.Test;
import org.skyscreamer.jsonassert.JSONAssert;

class JsonAssertDependencyTest {
    @Test
    void jsonAssertWorksWithTheReplacementJsonParser() throws Exception {
        JSONAssert.assertEquals("{\"message\":\"ok\"}", "{\"message\":\"ok\"}", true);
    }
}
