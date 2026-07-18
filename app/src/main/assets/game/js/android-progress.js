(function () {
    'use strict';

    const SAVE_KEY = /^baye\/\/data\/\/sango[0-7]\.sav(?:\.(?:lib|name))?$/;
    const SETTINGS = new Set([
        'baye/libname',
        'baye/libpath',
        'baye/resolution',
        'baye/uiKind',
        'baye/mpage',
        'baye.kb.layout'
    ]);

    function isAllowed(key) {
        return SAVE_KEY.test(key) || SETTINGS.has(key);
    }

    function restoreBackup() {
        if (!window.AndroidProgress || !window.AndroidProgress.loadBackup) return;
        try {
            const raw = window.AndroidProgress.loadBackup();
            if (!raw) return;
            const backup = JSON.parse(raw);
            Object.keys(backup).forEach(function (key) {
                if (isAllowed(key) && localStorage.getItem(key) === null) {
                    localStorage.setItem(key, String(backup[key]));
                }
            });
        } catch (error) {
            console.warn('忽略损坏的本机进度备份', error);
        }
    }

    function applyClassicSettings() {
        localStorage.setItem('baye/libname', '三国霸业-词典原版');
        localStorage.setItem('baye/libpath', 'libs/dat-v2-mod.lib');
        localStorage.setItem('baye/resolution', '1');
        localStorage.setItem('baye/uiKind', 'mobile');
        localStorage.setItem('baye/mpage', '0');
    }

    function makeBackup() {
        if (!window.AndroidProgress || !window.AndroidProgress.saveBackup) return;
        const backup = {};
        for (let index = 0; index < localStorage.length; index += 1) {
            const key = localStorage.key(index);
            if (key && isAllowed(key)) {
                backup[key] = localStorage.getItem(key) || '';
            }
        }
        try {
            window.AndroidProgress.saveBackup(JSON.stringify(backup));
        } catch (error) {
            console.warn('本机进度备份失败', error);
        }
    }

    function applyNativeOrientation() {
        let portrait = true;
        try {
            if (window.AndroidProgress && window.AndroidProgress.isPortrait) {
                portrait = window.AndroidProgress.isPortrait();
            }
        } catch (error) {
            portrait = window.innerHeight >= window.innerWidth;
        }
        document.documentElement.classList.toggle('pocket-portrait', portrait);
        document.documentElement.classList.toggle('pocket-landscape', !portrait);
        console.log('Android 原生方向:', portrait ? '竖屏' : '横屏');
    }

    function installSaveHook() {
        if (typeof window.bayeSaveFileContent !== 'function') {
            window.setTimeout(installSaveHook, 250);
            return;
        }
        if (window.bayeSaveFileContent.__pocketWrapped) return;

        const original = window.bayeSaveFileContent;
        const wrapped = function () {
            const result = original.apply(this, arguments);
            window.setTimeout(makeBackup, 0);
            return result;
        };
        wrapped.__pocketWrapped = true;
        window.bayeSaveFileContent = wrapped;
    }

    restoreBackup();
    applyClassicSettings();
    applyNativeOrientation();
    window.bayeDebugMode = false;
    window.bayePocketBackupNow = makeBackup;
    window.bayePocketApplyOrientation = applyNativeOrientation;
    window.addEventListener('pagehide', makeBackup);
    window.addEventListener('beforeunload', makeBackup);
    window.addEventListener('resize', applyNativeOrientation);
    window.setInterval(makeBackup, 15000);
    installSaveHook();
})();
