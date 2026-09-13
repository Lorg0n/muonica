package io.muonica.demo;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "muonica.web.path=/")
class RootMuonicaDocumentationPathIntegrationTest {
    @Autowired
    private WebApplicationContext webApplicationContext;

    private MockMvc mockMvc;

    @BeforeEach
    void setUpMockMvc() {
        mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
    }

    @Test
    void servesDocumentationFromTheRootPath() throws Exception {
        mockMvc.perform(get("/"))
                .andExpect(status().isOk())
                .andExpect(content().string(org.hamcrest.Matchers.containsString("./js/app.js")));
        mockMvc.perform(get("/getting-started")).andExpect(status().isOk());
        mockMvc.perform(get("/operations/get-orders")).andExpect(status().isOk());
        mockMvc.perform(get("/schemas/user-response")).andExpect(status().isOk());
        mockMvc.perform(get("/руководство")).andExpect(status().isOk());
        mockMvc.perform(get("/operations/получить-отчёт")).andExpect(status().isOk());
        mockMvc.perform(get("/schemas/ответ-пользователя")).andExpect(status().isOk());
        mockMvc.perform(get("/js/app.js")).andExpect(status().isOk());
        mockMvc.perform(get("/api")).andExpect(status().isOk());
        mockMvc.perform(get("/openapi.json")).andExpect(status().isOk());
    }
}
