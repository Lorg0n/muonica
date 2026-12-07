package io.muonica.core.annotation.api;

import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

@Target(ElementType.TYPE)
@Retention(RetentionPolicy.RUNTIME)
public @interface MuonicaGroup {
    /** Controllers with the same non-blank name share a documentation group. */
    String name() default "";

    /** Shared group description; conflicting non-blank values produce a warning. */
    String description() default "";
}
