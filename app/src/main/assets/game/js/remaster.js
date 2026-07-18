(function () {
    'use strict';

    var KEY = {
        PAGE_UP: 0x20,
        PAGE_DOWN: 0x21,
        UP: 0x22,
        DOWN: 0x23,
        LEFT: 0x24,
        RIGHT: 0x25,
        HELP: 0x26,
        ENTER: 0x27,
        EXIT: 0x28,
        SEARCH: 0x33
    };

    var state = {
        installed: false,
        mode: 'boot',
        scenario: 0,
        modalOpen: false,
        drivingChoice: false,
        repeatTimer: null,
        repeatInterval: null,
        hudTimer: null
    };

    var scenarioMeta = [
        { title: '董卓弄权', subtitle: '群雄并起 · 洛阳风云' },
        { title: '曹操崛起', subtitle: '逐鹿中原 · 奉天子令诸侯' },
        { title: '赤壁之战', subtitle: '天下三分 · 江火照长空' },
        { title: '三国鼎立', subtitle: '魏蜀吴立 · 决胜山河' }
    ];

    function byId(id) {
        return document.getElementById(id);
    }

    function sendKey(value) {
        if (typeof window._bayeSendKey === 'function') {
            window._bayeSendKey(value);
        }
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function ensureDom() {
        if (document.body.classList.contains('remaster-ready')) return;

        var host = byId('rm-screen-host');
        var app = byId('app');
        if (host && app) host.appendChild(app);

        document.body.classList.add('remaster-ready');
        bindControls();
        layout();
    }

    function layout() {
        var canvas = byId('lcd');
        if (!canvas) return;
        var context = canvas.getContext('2d');
        if (context) {
            context.imageSmoothingEnabled = true;
            context.imageSmoothingQuality = 'high';
        }
    }

    function startRepeat(value) {
        stopRepeat();
        sendKey(value);
        state.repeatTimer = window.setTimeout(function () {
            state.repeatInterval = window.setInterval(function () {
                sendKey(value);
            }, 90);
        }, 260);
    }

    function stopRepeat() {
        if (state.repeatTimer) window.clearTimeout(state.repeatTimer);
        if (state.repeatInterval) window.clearInterval(state.repeatInterval);
        state.repeatTimer = null;
        state.repeatInterval = null;
    }

    function bindControls() {
        var repeatKeys = {
            up: KEY.UP,
            down: KEY.DOWN,
            left: KEY.LEFT,
            right: KEY.RIGHT
        };

        Array.prototype.forEach.call(document.querySelectorAll('[data-key]'), function (button) {
            var name = button.getAttribute('data-key');
            var value = repeatKeys[name];
            if (value == null) return;
            button.addEventListener('pointerdown', function (event) {
                event.preventDefault();
                button.setPointerCapture(event.pointerId);
                startRepeat(value);
            });
            button.addEventListener('pointerup', stopRepeat);
            button.addEventListener('pointercancel', stopRepeat);
            button.addEventListener('lostpointercapture', stopRepeat);
        });

        Array.prototype.forEach.call(document.querySelectorAll('[data-send-key]'), function (button) {
            button.addEventListener('click', function () {
                var value = parseInt(button.getAttribute('data-send-key'), 10);
                if (!isNaN(value)) sendKey(value);
            });
        });

        window.addEventListener('resize', layout);
    }

    function setGateCopy(config) {
        byId('rm-gate-heading').textContent = config.heading || '三国霸业';
        byId('rm-gate-subtitle').textContent = config.subtitle || '';
        byId('rm-gate-kicker').textContent = config.kicker || 'SANGUO BAYE · HD REMASTER';
        byId('rm-gate-copy').textContent = config.copy || '原作规则，现代呈现。';
    }

    function showChoice(config, onChoose) {
        ensureDom();
        var gate = byId('rm-gate');
        var list = byId('rm-choice-list');
        if (!gate || !list) return;

        setGateCopy(config);
        list.className = 'rm-choice-list ' + (config.kind || '');
        list.innerHTML = config.items.map(function (item, index) {
            var title = typeof item === 'string' ? item : item.title;
            var subtitle = typeof item === 'string' ? '' : (item.subtitle || '');
            return '<button class="rm-choice" type="button" data-choice-index="' + index + '" data-index="' + ('0' + (index + 1)).slice(-2) + '">' +
                '<strong>' + escapeHtml(title) + '</strong>' +
                '<span>' + escapeHtml(subtitle) + '</span>' +
                '</button>';
        }).join('');

        Array.prototype.forEach.call(list.querySelectorAll('[data-choice-index]'), function (button) {
            button.addEventListener('click', function () {
                if (state.drivingChoice) return;
                state.drivingChoice = true;
                button.classList.add('busy');
                onChoose(parseInt(button.getAttribute('data-choice-index'), 10));
            });
        });

        var cancel = byId('rm-gate-cancel');
        cancel.style.visibility = config.cancel === false ? 'hidden' : 'visible';
        cancel.onclick = function () {
            if (state.drivingChoice) return;
            state.drivingChoice = true;
            sendKey(KEY.EXIT);
        };

        gate.classList.add('visible');
        gate.setAttribute('aria-hidden', 'false');
        state.modalOpen = true;
        state.drivingChoice = false;
    }

    function hideChoice() {
        var gate = byId('rm-gate');
        if (gate) {
            gate.classList.remove('visible');
            gate.setAttribute('aria-hidden', 'true');
        }
        state.modalOpen = false;
        state.drivingChoice = false;
    }

    function driveEngineChoice(index) {
        var steps = Math.max(0, index);
        function next() {
            if (steps > 0) {
                sendKey(KEY.DOWN);
                steps -= 1;
                window.setTimeout(next, 52);
            } else {
                window.setTimeout(function () { sendKey(KEY.ENTER); }, 70);
            }
        }
        next();
    }

    function engineChoice(config, labels, mapResult, afterResult) {
        showChoice(config, driveEngineChoice);
        var rows = Math.max(2, Math.min(labels.length, 7));
        var height = Math.min(100, rows * 14 + 10);
        window.baye.centerChoose(128, height, labels, 0, function (index) {
            hideChoice();
            if (afterResult) afterResult(index);
            if (mapResult) return mapResult(index);
            return index;
        });
    }

    function actorOptions() {
        var ids = [];
        var seen = {};
        var cities = window.baye.data.g_Cities || [];
        for (var index = 0; index < cities.length; index += 1) {
            var belong = Number(cities[index].Belong || 0);
            if (belong > 0 && belong < 255 && !seen[belong]) {
                seen[belong] = true;
                ids.push(belong - 1);
            }
        }
        ids.sort(function (left, right) { return left - right; });
        return ids;
    }

    function safeName(personIndex) {
        try {
            return window.baye.getPersonName(personIndex) || '无名';
        } catch (error) {
            return '无名';
        }
    }

    function configureHooks() {
        var baye = window.baye;
        baye.hooks = baye.hooks || {};

        baye.hooks.chooseGameEntry = function () {
            engineChoice({
                heading: '再定山河',
                subtitle: '保留原作规则与剧本，以现代横屏界面重新出征。',
                kicker: 'SANGUO BAYE · 2.0',
                copy: '群雄竞逐，城池更迭。你的每一道军令，仍由原作引擎计算。',
                items: [
                    { title: '新建霸业', subtitle: '从四大历史剧本中选择一段征程' },
                    { title: '继续征途', subtitle: '读取已有进度，返回上一次决策' }
                ],
                cancel: false
            }, ['新建霸业', '继续征途'], function (index) {
                return index === baye.None ? 3 : index;
            });
        };

        baye.hooks.loadPeriod = function () {
            engineChoice({
                heading: '择时而起',
                subtitle: '不同年代拥有不同的势力格局与开局压力。',
                kicker: 'CHOOSE A PERIOD',
                copy: '历史不是背景，而是你即将改写的初始条件。',
                items: scenarioMeta,
                kind: 'scenarios'
            }, scenarioMeta.map(function (item) { return item.title; }), function (index) {
                if (index === baye.None) return 0;
                state.scenario = index;
                baye.loadPeriod(index + 1);
                return 1;
            });
        };

        baye.hooks.chooseActor = function () {
            var ids = actorOptions();
            var items = ids.map(function (id) {
                var person = baye.data.g_Persons[id] || {};
                return {
                    title: safeName(id),
                    subtitle: '武 ' + (person.Force == null ? '—' : person.Force) +
                        ' · 智 ' + (person.IQ == null ? '—' : person.IQ) +
                        ' · 德 ' + (person.Devotion == null ? '—' : person.Devotion)
                };
            });

            engineChoice({
                heading: '奉谁为主',
                subtitle: scenarioMeta[state.scenario].title + ' · 选择你要辅佐的君主。',
                kicker: 'CHOOSE YOUR LORD',
                copy: '同一片山河，会因君主、城池与人才而走向完全不同的结局。',
                items: items,
                kind: 'actors'
            }, items.map(function (item) { return item.title; }), function (index) {
                if (index === baye.None || ids[index] == null) return baye.None;
                return ids[index];
            });
        };

        baye.hooks.didOpenNewGame = function () {
            state.mode = 'world';
            hideChoice();
            updateHud();
            return 0;
        };

        baye.hooks.didLoadGame = function () {
            state.mode = 'world';
            hideChoice();
            updateHud();
            return 0;
        };

        baye.hooks.didShowMainMap = function () {
            state.mode = 'world';
            updateHud();
            return -1;
        };

        baye.hooks.enterBattle = function () {
            state.mode = 'battle';
            byId('rm-mode').textContent = '战场';
            updateHud();
            return -1;
        };

        baye.hooks.exitBattle = function () {
            state.mode = 'world';
            byId('rm-mode').textContent = '天下';
            updateHud();
            return -1;
        };

        baye.hooks.mainSystemMenu = function () {
            var items = [
                { title: '结束本月', subtitle: '完成当前策略阶段，推进时间' },
                { title: '保存进度', subtitle: '写入一个本机存档槽位' },
                { title: '返回主界面', subtitle: '结束本次游戏并回到入口' }
            ];
            engineChoice({
                heading: '军府议程',
                subtitle: '安排时间、保存局势或结束本次征程。',
                kicker: 'SYSTEM ORDERS',
                copy: '谨慎落子。推进月份后，其他势力也将采取行动。',
                items: items
            }, items.map(function (item) { return item.title; }));
        };

        baye.hooks.showMainHelp = function () {
            engineChoice({
                heading: '出征手册',
                subtitle: '方向键负责移动与选择；“确认”执行命令；“返回”退回上一层；“系统”保存进度或结束月份。',
                kicker: 'FIELD MANUAL',
                copy: '这仍是你记忆中的三国霸业。规则没有改变，操作已经为横屏触控重新排布。',
                items: [
                    { title: '返回战局', subtitle: '关闭手册，继续当前征程' }
                ]
            }, ['返回战局']);
        };

        baye.hooks.fightOpenMainMenu = function () {
            var items = [
                { title: '结束回合', subtitle: '让所有待命单位结束行动' },
                { title: '全军撤退', subtitle: '放弃当前战斗并承担结果' }
            ];
            engineChoice({
                heading: '战场军令',
                subtitle: '当前回合的全军操作。',
                kicker: 'BATTLE ORDERS',
                copy: '兵贵神速，也贵知止。',
                items: items
            }, items.map(function (item) { return item.title; }));
        };

        baye.hooks.fightChooseAction = function () {
            var items = [
                { title: '攻击', subtitle: '对范围内的敌军发动进攻' },
                { title: '计谋', subtitle: '消耗资源施展武将技能' },
                { title: '查看', subtitle: '检查单位与地形详情' },
                { title: '待机', subtitle: '结束当前武将行动' }
            ];
            engineChoice({
                heading: '武将行动',
                subtitle: '选择当前单位接下来执行的动作。',
                kicker: 'UNIT ACTION',
                copy: '地形、兵种与士气共同决定一次交锋的结果。',
                items: items,
                kind: 'scenarios'
            }, items.map(function (item) { return item.title; }));
        };
    }

    function ensureEngineData() {
        if (window.baye && window.baye.data) return true;
        if (typeof window._bayeGetGlobal !== 'function' || typeof window.baye_bridge_value !== 'function') {
            return false;
        }
        try {
            window.baye.data = window.baye_bridge_value(window._bayeGetGlobal());
            return Boolean(window.baye.data);
        } catch (error) {
            console.warn('高清显示层等待引擎状态桥接', error);
            return false;
        }
    }

    function ownedCityCount(playerKing) {
        var count = 0;
        var cities = (window.baye && window.baye.data && window.baye.data.g_Cities) || [];
        for (var index = 0; index < cities.length; index += 1) {
            if (Number(cities[index].Belong) === playerKing + 1) count += 1;
        }
        return count;
    }

    function updateHud() {
        if (!window.baye || !window.baye.data) return;
        var data = window.baye.data;
        var playerKing = Number(data.g_PlayerKing);
        var year = data.g_YearDate == null ? '—' : data.g_YearDate;
        var month = data.g_MonthDate == null ? '—' : data.g_MonthDate;
        byId('rm-year').textContent = year;
        byId('rm-month').textContent = month + '月';
        byId('rm-mode').textContent = state.mode === 'battle' ? '战场' : '天下';
        if (!isNaN(playerKing) && playerKing >= 0 && playerKing < 255) {
            byId('rm-ruler').textContent = safeName(playerKing);
            byId('rm-territory').textContent = ownedCityCount(playerKing) + ' 城';
        }
    }

    function install() {
        if (state.installed) return;
        state.installed = true;
        ensureDom();
        ensureEngineData();
        configureHooks();
        if (typeof window.lcdBlur === 'function') window.lcdBlur(true);
        layout();
        state.hudTimer = window.setInterval(updateHud, 1200);
    }

    window.BayeRemaster = {
        install: install,
        layout: layout,
        updateHud: updateHud,
        hideChoice: hideChoice
    };
})();
