package io.muonica.spring.scan;

import io.muonica.core.annotation.security.MuonicaSecurityRequirement;
import java.lang.reflect.AnnotatedElement;
import java.lang.reflect.Method;
import java.util.ArrayList;
import java.util.List;
import java.util.stream.Stream;

/** Maps project and operation annotations that do not depend on handler payloads. */
final class AnnotationModelResolver {
    private AnnotationModelResolver() {}

    static List<List<String>> securityRequirements(Class<?> controller, Method method) {
        List<List<String>> controllerGroups = securityGroups(controller);
        List<List<String>> methodGroups = securityGroups(method);
        if (controllerGroups.isEmpty()) {
            return methodGroups;
        }
        if (methodGroups.isEmpty()) {
            return controllerGroups;
        }

        List<List<String>> combined = new ArrayList<>();
        for (List<String> controllerGroup : controllerGroups) {
            for (List<String> methodGroup : methodGroups) {
                List<String> group = new ArrayList<>(controllerGroup);
                methodGroup.stream().filter(name -> !group.contains(name)).forEach(group::add);
                combined.add(List.copyOf(group));
            }
        }
        return List.copyOf(combined);
    }

    private static List<List<String>> securityGroups(AnnotatedElement source) {
        return Stream.of(source.getAnnotationsByType(MuonicaSecurityRequirement.class))
                .map(annotation ->
                        Stream.of(annotation.value())
                                .filter(value -> !value.isBlank())
                                .distinct()
                                .toList())
                .filter(group -> !group.isEmpty())
                .toList();
    }
}
