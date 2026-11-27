import org.gradle.jvm.tasks.Jar
import org.gradle.api.tasks.Copy
import com.vanniktech.maven.publish.MavenPublishBaseExtension

plugins {
    id("com.diffplug.spotless") version "8.12.0"
    id("org.springframework.boot") version "4.2.0" apply false
    id("com.vanniktech.maven.publish") version "0.37.0" apply false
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
    group = "io.github.lorg0n"
    version = providers.gradleProperty("${project.name}.version").orElse("0.1.0-SNAPSHOT").get()

    repositories {
        mavenCentral()
    }
}

configure(listOf(project(":muonica-core"), project(":muonica-openapi"), project(":muonica-ui"), project(":muonica-spring"))) {
    apply(plugin = "com.vanniktech.maven.publish")
    extensions.configure<MavenPublishBaseExtension> {
        publishToMavenCentral(automaticRelease = true)
        signAllPublications()
        pom {
            name.set(project.name)
            description.set("Muonica API documentation library: ${project.name}")
            url.set("https://github.com/Lorg0n/muonica")
            licenses { license { name.set("Apache License, Version 2.0"); url.set("https://www.apache.org/licenses/LICENSE-2.0.txt") } }
            developers { developer { id.set("Lorg0n"); name.set("Heorhii"); url.set("https://github.com/Lorg0n") } }
            scm {
                url.set("https://github.com/Lorg0n/muonica")
                connection.set("scm:git:https://github.com/Lorg0n/muonica.git")
                developerConnection.set("scm:git:ssh://git@github.com/Lorg0n/muonica.git")
            }
        }
    }
}

subprojects {
    plugins.withId("java") {
        val moduleName = "io.muonica.${project.name.removePrefix("muonica-").replace('-', '.')}"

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

tasks.register<Exec>("releaseModule") {
    group = "publishing"
    description = "Create and push a release tag for -Pmodule=<module>."
    commandLine("bash", "scripts/release-module.sh", providers.gradleProperty("module").orElse("").get())
}
