package com.keluoluo.sanguobaye;

import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public final class ProgressKeysTest {
    @Test
    public void acceptsSaveFilesAndRequiredMetadata() {
        assertTrue(ProgressKeys.isAllowed("baye//data//sango0.sav"));
        assertTrue(ProgressKeys.isAllowed("baye//data//sango7.sav.lib"));
        assertTrue(ProgressKeys.isAllowed("baye//data//sango3.sav.name"));
        assertTrue(ProgressKeys.isAllowed("baye/libpath"));
    }

    @Test
    public void rejectsCachedRomAndUnrelatedStorage() {
        assertFalse(ProgressKeys.isAllowed("baye//data/dat.lib"));
        assertFalse(ProgressKeys.isAllowed("vip.agricultureMultiplier"));
        assertFalse(ProgressKeys.isAllowed("baye//data//sango8.sav"));
        assertFalse(ProgressKeys.isAllowed("unrelated"));
    }
}
