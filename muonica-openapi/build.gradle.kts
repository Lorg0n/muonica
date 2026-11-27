plugins {
    `java-library`
}

dependencies {
    if (providers.gradleProperty("releaseBuild").isPresent) {
        api("io.github.lorg0n:muonica-core:${providers.gradleProperty("muonica-openapi.coreVersion").get()}")
    } else {
        api(project(":muonica-core"))
    }
}
