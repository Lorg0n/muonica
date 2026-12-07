plugins {
    `java-library`
}

// The same optional API is needed to compile the library and to compile/run its tests.
val validationApi = configurations.create("validationApi") {
    isCanBeConsumed = false
    isCanBeResolved = false
}
configurations.compileOnly { extendsFrom(validationApi) }
configurations.testImplementation { extendsFrom(validationApi) }

dependencies {
    api(platform("org.springframework.boot:spring-boot-dependencies:4.2.0"))
    if (providers.gradleProperty("releaseBuild").isPresent) {
        api("io.github.lorg0n:muonica-core:${providers.gradleProperty("muonica-spring.coreVersion").get()}")
        implementation("io.github.lorg0n:muonica-ui:${providers.gradleProperty("muonica-spring.uiVersion").get()}")
        implementation("io.github.lorg0n:muonica-openapi:${providers.gradleProperty("muonica-spring.openapiVersion").get()}")
    } else {
        api(project(":muonica-core"))
        implementation(project(":muonica-ui"))
        implementation(project(":muonica-openapi"))
    }
    implementation("org.springframework.boot:spring-boot-autoconfigure")
    implementation("org.springframework:spring-webmvc")
    implementation("org.springframework.boot:spring-boot-webmvc")
    compileOnly("org.springframework.data:spring-data-commons")
    add(validationApi.name, "jakarta.validation:jakarta.validation-api")
    compileOnly("com.fasterxml.jackson.core:jackson-databind")
    testImplementation("org.springframework.boot:spring-boot-starter-test") {
        exclude(group = "com.vaadin.external.google", module = "android-json")
    }
    // JSONAssert needs org.json; android-json is affected by CVE-2026-110974.
    testImplementation("org.json:json:20260814")
    testRuntimeOnly("jakarta.servlet:jakarta.servlet-api")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}
