package com.keluoluo.sanguobaye;

import java.util.Set;
import java.util.regex.Pattern;

final class ProgressKeys {
    private static final Pattern SAVE_KEY = Pattern.compile(
            "baye//data//sango[0-7]\\.sav(?:\\.(?:lib|name))?"
    );

    private static final Set<String> SETTINGS_KEYS = Set.of(
            "baye/libname",
            "baye/libpath",
            "baye/resolution",
            "baye/uiKind",
            "baye/mpage",
            "baye.kb.layout"
    );

    private ProgressKeys() {
    }

    static boolean isAllowed(String key) {
        return key != null && (SAVE_KEY.matcher(key).matches() || SETTINGS_KEYS.contains(key));
    }
}
