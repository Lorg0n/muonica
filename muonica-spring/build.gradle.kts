plugins {
    `java-library`
}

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
    compileOnly("jakarta.validation:jakarta.validation-api")
    compileOnly("com.fasterxml.jackson.core:jackson-databind")
    testImplementation("org.springframework.boot:spring-boot-starter-test")
    testImplementation("jakarta.validation:jakarta.validation-api")
    testRuntimeOnly("jakarta.servlet:jakarta.servlet-api")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}
