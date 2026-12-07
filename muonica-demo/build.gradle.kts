plugins {
    id("org.springframework.boot")
    java
}

dependencies {
    implementation(project(":muonica-spring"))
    implementation("org.springframework.boot:spring-boot-starter-webmvc")
    implementation("org.springframework.boot:spring-boot-starter-validation")
    implementation("org.springframework.data:spring-data-commons")
    testImplementation("org.springframework.boot:spring-boot-starter-test") {
        exclude(group = "com.vaadin.external.google", module = "android-json")
    }
    // JSONAssert needs org.json; android-json is affected by CVE-2026-110974.
    testImplementation("org.json:json:20260814")
}
