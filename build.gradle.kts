import org.gradle.jvm.tasks.Jar
import org.gradle.api.tasks.Copy

plugins {
    id("com.diffplug.spotless") version "8.12.0"
    id("org.springframework.boot") version "4.2.0" apply false
}

spotless {
    setEnforceCheck(false)
    java {
        target("*/src/**/*.java")
        googleJavaFormat().aosp()
    }
    javascript {
        target("*/src/**/*.js", "*/src/**/*.mjs")
        targetExclude("muonica-ui/src/main/resources/META-INF/muonica/vendor/**")
        prettier("3.6.2").config(mapOf("tabWidth" to 4))
    }
}

allprojects {
    group = "io.muonica"
    version = "0.1.0-SNAPSHOT"

    repositories {
        mavenCentral()
    }
}

subprojects {
    plugins.withId("java") {
        val moduleName = "${project.group}.${project.name.removePrefix("muonica-").replace('-', '.')}"

        extensions.configure<JavaPluginExtension> {
            toolchain.languageVersion = JavaLanguageVersion.of(27)
        }

        tasks.withType<Test>().configureEach {
            useJUnitPlatform()
        }

        tasks.withType<Jar>().configureEach {
            manifest.attributes["Automatic-Module-Name"] = moduleName
        }
    }
}

val libraryProjects = listOf(
    ":muonica-core",
    ":muonica-openapi",
    ":muonica-ui",
    ":muonica-spring"
)

tasks.register<Copy>("buildLibraries") {
    group = "build"
    description = "Tests Muonica libraries and copies their JARs to the root build/libs directory."
    dependsOn(libraryProjects.map { "$it:check" })
    from(libraryProjects.map { project(it).tasks.named<Jar>("jar") })
    into(layout.buildDirectory.dir("libs"))
}
