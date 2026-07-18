(function () {
    'use strict';

    var api = null;
    var baye = null;
    var KEY = null;
    var sendKey = null;
    var mode = 'boot';
    var installed = false;
    var uiStack = [];
    var worldHits = [];
    var battleMetrics = null;
    var lastInspectorSignature = '';
    var inputLocked = false;
    var paintTimer = null;

    var ownerPalette = ['#9fb78e', '#c6945d', '#8fa7bb', '#b87867', '#9b8bb4', '#b3a36f', '#6f9c91'];
    var terrainPaint = [
        { name: '草地', fill: '#718765', line: '#a6ba91' },
        { name: '平原', fill: '#928667', line: '#b4a886' },
        { name: '山地', fill: '#596452', line: '#84907a' },
        { name: '森林', fill: '#405b48', line: '#6f8b70' },
        { name: '村落', fill: '#947b57', line: '#c1a471' },
        { name: '城池', fill: '#766a58', line: '#d0aa61' },
        { name: '营寨', fill: '#7d654c', line: '#c8925f' },
        { name: '河流', fill: '#405f69', line: '#7192a0' }
    ];

    function byId(id) { return document.getElementById(id); }
    function number(value, fallback) {
        var result = Number(value);
        return isFinite(result) ? result : (fallback || 0);
    }
    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
    }
    function safeCall(fn, value, fallback) {
        try { return fn(value) || fallback; } catch (error) { return fallback; }
    }
    function personName(id) { return safeCall(baye.getPersonName, id, '无名'); }
    function cityName(id) { return safeCall(baye.getCityName, id, '城池'); }
    function toolName(id) { return safeCall(baye.getToolName, id, '物品'); }
    function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }

    function ensureDom() {
        var host = byId('rm-screen-host');
        if (!host || byId('rm-game-view')) return;
        var view = document.createElement('section');
        view.id = 'rm-game-view';
        view.className = 'rm-game-view';
        view.setAttribute('aria-label', '高清游戏画面');
        view.innerHTML =
            '<div class="rm-game-surface">' +
              '<canvas id="rm-world-canvas" class="rm-game-canvas" aria-label="天下地图"></canvas>' +
              '<canvas id="rm-battle-canvas" class="rm-game-canvas" aria-label="战斗地图"></canvas>' +
              '<div class="rm-map-heading"><span id="rm-map-kicker">天下形势</span><strong id="rm-map-title">九州山河</strong></div>' +
            '</div>' +
            '<aside id="rm-inspector" class="rm-inspector"></aside>' +
            '<div id="rm-engine-overlay" class="rm-engine-overlay" aria-live="polite"></div>' +
            '<div id="rm-toast" class="rm-toast" aria-live="assertive"></div>';
        host.appendChild(view);
        bindInteraction(view);
    }

    function bindInteraction(view) {
        byId('rm-world-canvas').addEventListener('click', onWorldClick);
        byId('rm-battle-canvas').addEventListener('click', onBattleClick);
        view.addEventListener('click', function (event) {
            var target = event.target.closest('[data-modern-index],[data-modern-cancel],[data-modern-key],[data-help-close]');
            if (!target) return;
            event.preventDefault();
            if (target.hasAttribute('data-help-close')) {
                removeHelp();
                return;
            }
            if (target.hasAttribute('data-modern-cancel')) {
                sendKey(KEY.EXIT);
                return;
            }
            if (target.hasAttribute('data-modern-key')) {
                sendKey(number(target.getAttribute('data-modern-key')));
                return;
            }
            if (target.hasAttribute('data-modern-index')) {
                driveListSelection(number(target.getAttribute('data-modern-index')));
            }
        });
    }

    function setMode(next) {
        mode = next;
        document.body.classList.toggle('rm-game-active', next === 'world' || next === 'battle');
        document.body.classList.toggle('rm-battle-active', next === 'battle');
        byId('rm-world-canvas').classList.toggle('active', next === 'world');
        byId('rm-battle-canvas').classList.toggle('active', next === 'battle');
        byId('rm-map-kicker').textContent = next === 'battle' ? 'BATTLEFIELD' : '天下形势';
        byId('rm-map-title').textContent = next === 'battle' ? '两军阵前' : '九州山河';
        if (api && api.onMode) api.onMode(next);
        draw();
    }

    function fitCanvas(canvas) {
        var rect = canvas.getBoundingClientRect();
        var ratio = Math.min(window.devicePixelRatio || 1, 2.5);
        var pixelWidth = Math.max(1, Math.round(rect.width * ratio));
        var pixelHeight = Math.max(1, Math.round(rect.height * ratio));
        if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
            canvas.width = pixelWidth;
            canvas.height = pixelHeight;
        }
        var context = canvas.getContext('2d');
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = 'high';
        return { context: context, width: rect.width, height: rect.height, ratio: ratio };
    }

    function draw() {
        if (!baye || !baye.data || mode === 'boot') return;
        if (mode === 'battle') drawBattle(); else drawWorld();
    }

    function drawWorldBackdrop(ctx, width, height) {
        var gradient = ctx.createLinearGradient(0, 0, width, height);
        gradient.addColorStop(0, '#e4dfcd');
        gradient.addColorStop(0.55, '#d1d2bd');
        gradient.addColorStop(1, '#b9c4a9');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        ctx.globalAlpha = 0.26;
        ctx.strokeStyle = '#596e60';
        ctx.lineWidth = 1;
        for (var band = 0; band < 8; band += 1) {
            ctx.beginPath();
            for (var x = -20; x <= width + 20; x += 18) {
                var y = height * (0.15 + band * 0.095) + Math.sin(x * 0.024 + band * 1.7) * (9 + band);
                if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
            }
            ctx.stroke();
        }
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = 'rgba(67, 101, 109, 0.58)';
        ctx.lineWidth = Math.max(5, width * 0.008);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-20, height * 0.28);
        ctx.bezierCurveTo(width * 0.25, height * 0.42, width * 0.43, height * 0.22, width * 0.64, height * 0.48);
        ctx.bezierCurveTo(width * 0.78, height * 0.64, width * 0.91, height * 0.52, width + 20, height * 0.68);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(225, 235, 221, 0.5)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.restore();

        ctx.save();
        ctx.fillStyle = 'rgba(60, 78, 62, 0.28)';
        for (var i = 0; i < 22; i += 1) {
            var mx = ((i * 83) % 113) / 113 * width;
            var my = (0.12 + ((i * 37) % 71) / 100) * height;
            var size = 5 + (i % 4) * 2;
            ctx.beginPath();
            ctx.moveTo(mx - size, my + size);
            ctx.lineTo(mx, my - size);
            ctx.lineTo(mx + size, my + size);
            ctx.closePath();
            ctx.fill();
        }
        ctx.restore();
    }

    function collectCities(width, height) {
        var data = baye.data;
        var cities = data.g_Cities || [];
        var positions = data.g_CityPositions || [];
        var modernX = data.g_ModernCityX;
        var modernY = data.g_ModernCityY;
        var configuredCount = number(data.g_engineConfig && data.g_engineConfig.citiesCount, 38);
        var count = modernX && modernY ? Math.min(configuredCount, modernX.length, modernY.length) :
            Math.min(cities.length || 0, positions.length || 0, configuredCount);
        var maxX = number(data.g_engineConfig && data.g_engineConfig.cityMapWidth, 0);
        var maxY = number(data.g_engineConfig && data.g_engineConfig.cityMapHeight, 0);
        var i;
        if (!maxX || !maxY) {
            for (i = 0; i < count; i += 1) {
                maxX = Math.max(maxX, number(modernX ? modernX[i] : positions[i].x) + 1);
                maxY = Math.max(maxY, number(modernY ? modernY[i] : positions[i].y) + 1);
            }
        }
        var marginX = Math.max(38, width * 0.055);
        var marginY = Math.max(42, height * 0.095);
        var result = [];
        for (i = 0; i < count; i += 1) {
            var position = modernX ? { x: modernX[i], y: modernY[i] } : positions[i];
            result.push({
                id: i,
                mapX: number(position.x),
                mapY: number(position.y),
                x: marginX + number(position.x) / Math.max(1, maxX - 1) * (width - marginX * 2),
                y: marginY + number(position.y) / Math.max(1, maxY - 1) * (height - marginY * 1.65),
                city: citySnapshot(i, cities[i])
            });
        }
        return result;
    }

    function citySnapshot(index, fallback) {
        var data = baye.data;
        if (!data.g_ModernCityBelong) return fallback || {};
        return {
            State: data.g_ModernCityState[index], Belong: data.g_ModernCityBelong[index],
            SatrapId: data.g_ModernCitySatrap[index], Farming: data.g_ModernCityFarming[index],
            FarmingLimit: data.g_ModernCityFarmingLimit[index], Commerce: data.g_ModernCityCommerce[index],
            CommerceLimit: data.g_ModernCityCommerceLimit[index], PeopleDevotion: data.g_ModernCityDevotion[index],
            Money: data.g_ModernCityMoney[index], Food: data.g_ModernCityFood[index],
            MothballArms: data.g_ModernCityArms[index], Population: data.g_ModernCityPopulation[index],
            PopulationLimit: data.g_ModernCityPopulationLimit[index]
        };
    }

    function selectedWorldCity(cities) {
        var pos = baye.data.g_CityPos || { setx: 0, sety: 0 };
        var best = null;
        var distance = Infinity;
        for (var i = 0; i < cities.length; i += 1) {
            var d = Math.abs(cities[i].mapX - number(pos.setx)) + Math.abs(cities[i].mapY - number(pos.sety));
            if (d < distance) { distance = d; best = cities[i]; }
        }
        return distance <= 1 ? best : null;
    }

    function drawRoads(ctx, cities) {
        var used = {};
        var links = baye.data.g_ModernCityLinks;
        ctx.save();
        ctx.strokeStyle = 'rgba(91, 78, 55, 0.34)';
        ctx.lineWidth = 1.3;
        ctx.setLineDash([3, 5]);
        for (var i = 0; i < cities.length; i += 1) {
            var near;
            if (links && links.length >= (i + 1) * 8) {
                near = [];
                for (var link = 0; link < 8; link += 1) {
                    var linkedCity = number(links[i * 8 + link]) - 1;
                    if (linkedCity >= 0 && linkedCity < cities.length) near.push({ index: linkedCity });
                }
            } else {
                near = cities.map(function (city, index) {
                    var dx = city.x - cities[i].x;
                    var dy = city.y - cities[i].y;
                    return { index: index, distance: dx * dx + dy * dy };
                }).filter(function (item) { return item.index !== i; })
                  .sort(function (left, right) { return left.distance - right.distance; }).slice(0, 2);
            }
            for (var n = 0; n < near.length; n += 1) {
                var a = Math.min(i, near[n].index);
                var z = Math.max(i, near[n].index);
                var key = a + ':' + z;
                if (used[key]) continue;
                used[key] = true;
                ctx.beginPath();
                ctx.moveTo(cities[a].x, cities[a].y);
                ctx.lineTo(cities[z].x, cities[z].y);
                ctx.stroke();
            }
        }
        ctx.restore();
    }

    function cityColor(belong, playerKing) {
        if (!belong) return '#798078';
        if (belong === playerKing + 1) return '#2f5c4b';
        return ownerPalette[(belong - 1) % ownerPalette.length];
    }

    function drawWorld() {
        var canvas = byId('rm-world-canvas');
        var fitted = fitCanvas(canvas);
        var ctx = fitted.context;
        var width = fitted.width;
        var height = fitted.height;
        drawWorldBackdrop(ctx, width, height);
        var cities = collectCities(width, height);
        var selected = selectedWorldCity(cities);
        var playerKing = number(baye.data.g_PlayerKing, -1);
        drawRoads(ctx, cities);
        worldHits = [];

        cities.forEach(function (item) {
            var belong = number(item.city.Belong);
            var isSelected = selected && selected.id === item.id;
            var radius = isSelected ? 9 : 6.5;
            ctx.save();
            if (isSelected) {
                ctx.strokeStyle = '#8e6c31';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(item.x, item.y, 15, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.fillStyle = cityColor(belong, playerKing);
            ctx.strokeStyle = '#f0ebda';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(item.x, item.y, radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
            worldHits.push({ id: item.id, x: item.x, y: item.y, radius: 25, mapX: item.mapX, mapY: item.mapY });
        });
        drawCityLabels(ctx, cities, selected, playerKing);
        updateWorldInspector(selected);
    }

    function drawCityLabels(ctx, cities, selected, playerKing) {
        var boxes = [];
        var ordered = cities.slice().sort(function (left, right) {
            var leftSelected = selected && left.id === selected.id;
            var rightSelected = selected && right.id === selected.id;
            if (leftSelected !== rightSelected) return leftSelected ? -1 : 1;
            var leftMine = number(left.city.Belong) === playerKing + 1;
            var rightMine = number(right.city.Belong) === playerKing + 1;
            if (leftMine !== rightMine) return leftMine ? -1 : 1;
            return left.y - right.y;
        });
        ordered.forEach(function (item) {
            var isSelected = selected && selected.id === item.id;
            var label = cityName(item.id);
            var fontSize = isSelected ? 15 : 11;
            ctx.save();
            ctx.font = (isSelected ? '800 ' : '650 ') + fontSize + 'px "Songti SC", "STSong", serif';
            var width = ctx.measureText(label).width + (isSelected ? 13 : 9);
            var height = fontSize + 7;
            var x = item.x - width / 2;
            var y = item.y + (isSelected ? 13 : 10);
            var candidate = { left: x - 3, right: x + width + 3, top: y - 2, bottom: y + height + 2 };
            var collides = boxes.some(function (box) {
                return candidate.left < box.right && candidate.right > box.left && candidate.top < box.bottom && candidate.bottom > box.top;
            });
            if (!isSelected && collides) { ctx.restore(); return; }
            boxes.push(candidate);
            if (isSelected) {
                ctx.fillStyle = 'rgba(239, 235, 218, 0.92)';
                ctx.fillRect(x, y, width, height);
                ctx.strokeStyle = 'rgba(142, 108, 49, 0.58)';
                ctx.lineWidth = 1;
                ctx.strokeRect(x + 0.5, y + 0.5, width - 1, height - 1);
            }
            ctx.fillStyle = '#29342c';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(label, item.x, y + height / 2);
            ctx.restore();
        });
    }

    function updateWorldInspector(selected) {
        var inspector = byId('rm-inspector');
        if (!selected) {
            setInspector('world:none',
                '<div class="rm-inspector-kicker">GRAND STRATEGY</div>' +
                '<h2>执掌山河</h2><p>轻触城池查看详情，再次确认即可进入城池政务。</p>' +
                '<div class="rm-inspector-legend"><i class="mine"></i>我方城池<i class="rival"></i>其他势力</div>');
            return;
        }
        var c = selected.city;
        var belong = number(c.Belong);
        var ruler = belong ? personName(belong - 1) : '无主';
        var satrap = number(c.SatrapId) ? personName(number(c.SatrapId) - 1) : '未任命';
        var signature = ['world', selected.id, belong, c.Farming, c.Commerce, c.PeopleDevotion, c.Population, c.Money, c.Food, c.MothballArms].join(':');
        var html =
            '<div class="rm-inspector-kicker">CITY DOSSIER · ' + ('0' + (selected.id + 1)).slice(-2) + '</div>' +
            '<h2>' + escapeHtml(cityName(selected.id)) + '</h2>' +
            '<div class="rm-city-rule"><span>' + escapeHtml(ruler) + '</span><small>太守 · ' + escapeHtml(satrap) + '</small></div>' +
            '<div class="rm-stat-grid">' +
              stat('农业', c.Farming, c.FarmingLimit) + stat('商业', c.Commerce, c.CommerceLimit) +
              stat('民忠', c.PeopleDevotion, 100) + stat('人口', compact(c.Population), compact(c.PopulationLimit)) +
            '</div>' +
            '<div class="rm-ledger"><span>金 <b>' + compact(c.Money) + '</b></span><span>粮 <b>' + compact(c.Food) + '</b></span><span>兵 <b>' + compact(c.MothballArms) + '</b></span></div>' +
            '<p class="rm-inspector-hint">轻触已选城池进入政务 · 方向键仍可巡览</p>';
        setInspector(signature, html);
    }

    function stat(label, value, max) {
        return '<div><small>' + label + '</small><strong>' + escapeHtml(value == null ? '—' : value) + '</strong><em>/ ' + escapeHtml(max == null ? '—' : max) + '</em></div>';
    }
    function compact(value) {
        var n = number(value);
        if (n >= 10000) return (n / 10000).toFixed(n >= 100000 ? 0 : 1) + '万';
        return String(n);
    }
    function setInspector(signature, html) {
        if (signature === lastInspectorSignature) return;
        lastInspectorSignature = signature;
        byId('rm-inspector').innerHTML = html;
    }

    function localPoint(canvas, event) {
        var rect = canvas.getBoundingClientRect();
        return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    }
    function onWorldClick(event) {
        if (mode !== 'world' || inputLocked || topBlockingUi()) return;
        var point = localPoint(event.currentTarget, event);
        var best = null;
        var dist = Infinity;
        worldHits.forEach(function (hit) {
            var dx = hit.x - point.x;
            var dy = hit.y - point.y;
            var d = dx * dx + dy * dy;
            if (d < dist && d <= hit.radius * hit.radius) { best = hit; dist = d; }
        });
        if (!best) return;
        var pos = baye.data.g_CityPos || { setx: 0, sety: 0 };
        driveGrid(number(pos.setx), number(pos.sety), best.mapX, best.mapY, true);
    }

    function terrainType(raw) {
        raw = number(raw);
        if (raw > 15) return raw === 41 ? 6 : 7;
        if (raw > 5) return 2;
        if (raw > 4) return 3;
        if (raw > 3) return 4;
        if (raw > 2) return 5;
        if (raw > 1) return 0;
        return 1;
    }

    function drawBattle() {
        var canvas = byId('rm-battle-canvas');
        var fitted = fitCanvas(canvas);
        var ctx = fitted.context;
        var width = fitted.width;
        var height = fitted.height;
        var data = baye.data;
        var mapWidth = clamp(number(data.g_MapWid, 1), 1, 255);
        var mapHeight = clamp(number(data.g_MapHgt, 1), 1, 255);
        var viewWidth = Math.min(16, mapWidth);
        var viewHeight = Math.min(16, mapHeight);
        var startX = clamp(number(data.g_MapSX), 0, Math.max(0, mapWidth - viewWidth));
        var startY = clamp(number(data.g_MapSY), 0, Math.max(0, mapHeight - viewHeight));
        var padding = Math.max(18, Math.min(width, height) * 0.04);
        var cell = Math.min((width - padding * 2) / viewWidth, (height - padding * 2) / viewHeight);
        var gridWidth = cell * viewWidth;
        var gridHeight = cell * viewHeight;
        var ox = (width - gridWidth) / 2;
        var oy = (height - gridHeight) / 2;
        battleMetrics = { ox: ox, oy: oy, cell: cell, width: viewWidth, height: viewHeight, startX: startX, startY: startY };

        var bg = ctx.createLinearGradient(0, 0, width, height);
        bg.addColorStop(0, '#17211a'); bg.addColorStop(1, '#0d130f');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, width, height);
        var map = data.g_ModernFightMap || data.g_FightMapData || [];
        for (var y = 0; y < viewHeight; y += 1) {
            for (var x = 0; x < viewWidth; x += 1) {
                var raw = map[(startY + y) * mapWidth + startX + x];
                var terrain = terrainPaint[terrainType(raw)];
                var px = ox + x * cell;
                var py = oy + y * cell;
                ctx.fillStyle = terrain.fill;
                ctx.fillRect(px, py, Math.ceil(cell) + 0.5, Math.ceil(cell) + 0.5);
                ctx.strokeStyle = 'rgba(235, 238, 221, 0.1)';
                ctx.lineWidth = 0.7;
                ctx.strokeRect(px + 0.35, py + 0.35, cell - 0.7, cell - 0.7);
                drawTerrainMark(ctx, terrainType(raw), px, py, cell, terrain);
            }
        }

        drawFightRanges(ctx, data, ox, oy, cell, startX, startY, viewWidth, viewHeight);
        drawUnits(ctx, data, ox, oy, cell, startX, startY, viewWidth, viewHeight);

        var focusX = number(data.g_FoucsX);
        var focusY = number(data.g_FoucsY);
        ctx.strokeStyle = '#f1cf83';
        ctx.lineWidth = Math.max(2, cell * 0.08);
        ctx.strokeRect(ox + (focusX - startX) * cell + 2, oy + (focusY - startY) * cell + 2, cell - 4, cell - 4);
        updateBattleInspector(focusX, focusY);
    }

    function drawTerrainMark(ctx, type, px, py, cell, terrain) {
        if (cell < 18) return;
        ctx.save();
        ctx.strokeStyle = terrain.line;
        ctx.fillStyle = terrain.line;
        ctx.globalAlpha = 0.58;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (type === 7) {
            ctx.lineWidth = Math.max(2, cell * 0.1);
            ctx.beginPath(); ctx.moveTo(px + cell * 0.05, py + cell * 0.68); ctx.bezierCurveTo(px + cell * 0.3, py + cell * 0.25, px + cell * 0.65, py + cell * 0.78, px + cell * 0.95, py + cell * 0.34); ctx.stroke();
        } else if (type === 2) {
            ctx.beginPath(); ctx.moveTo(px + cell * 0.12, py + cell * 0.78); ctx.lineTo(px + cell * 0.42, py + cell * 0.24); ctx.lineTo(px + cell * 0.62, py + cell * 0.58); ctx.lineTo(px + cell * 0.78, py + cell * 0.35); ctx.lineTo(px + cell * 0.92, py + cell * 0.78); ctx.closePath(); ctx.fill();
        } else if (type === 3) {
            [[0.28, 0.58], [0.52, 0.37], [0.72, 0.63]].forEach(function (tree) {
                ctx.beginPath(); ctx.arc(px + cell * tree[0], py + cell * tree[1], cell * 0.13, 0, Math.PI * 2); ctx.fill();
            });
        } else if (type === 4 || type === 5 || type === 6) {
            ctx.lineWidth = Math.max(1.4, cell * 0.055);
            var inset = type === 5 ? 0.18 : 0.26;
            ctx.strokeRect(px + cell * inset, py + cell * 0.38, cell * (1 - inset * 2), cell * 0.4);
            ctx.beginPath(); ctx.moveTo(px + cell * (inset - 0.04), py + cell * 0.4); ctx.lineTo(px + cell * 0.5, py + cell * 0.18); ctx.lineTo(px + cell * (1 - inset + 0.04), py + cell * 0.4); ctx.stroke();
        } else if (type === 0) {
            ctx.lineWidth = Math.max(1, cell * 0.035);
            for (var grass = 0; grass < 3; grass += 1) {
                var gx = px + cell * (0.28 + grass * 0.2);
                ctx.beginPath(); ctx.moveTo(gx, py + cell * 0.72); ctx.lineTo(gx - cell * 0.06, py + cell * 0.53); ctx.moveTo(gx, py + cell * 0.72); ctx.lineTo(gx + cell * 0.05, py + cell * 0.48); ctx.stroke();
            }
        }
        ctx.restore();
    }

    function drawFightRanges(ctx, data, ox, oy, cell, startX, startY, viewWidth, viewHeight) {
        var path = data.g_ModernFightPath || data.g_FightPath || [];
        var sx = number(data.g_PathSX, startX);
        var sy = number(data.g_PathSY, startY);
        ctx.save();
        ctx.fillStyle = 'rgba(183, 202, 151, 0.14)';
        for (var y = 0; y < 16; y += 1) {
            for (var x = 0; x < 16; x += 1) {
                var value = number(path[y * 16 + x]);
                var gx = sx + x;
                var gy = sy + y;
                if (value > 0 && value < 250 && gx >= startX && gy >= startY && gx < startX + viewWidth && gy < startY + viewHeight) {
                    ctx.fillRect(ox + (gx - startX) * cell + 1, oy + (gy - startY) * cell + 1, cell - 2, cell - 2);
                }
            }
        }
        ctx.restore();
    }

    function drawUnits(ctx, data, ox, oy, cell, startX, startY, viewWidth, viewHeight) {
        var positions = data.g_GenPos || [];
        var params = data.g_FgtParam || { GenArray: [] };
        for (var i = 0; i < Math.min(20, positions.length || 0); i += 1) {
            var unit = positions[i];
            if (!unit || number(unit.state) === 8) continue;
            var mapX = number(unit.x);
            var mapY = number(unit.y);
            if (mapX < startX || mapY < startY || mapX >= startX + viewWidth || mapY >= startY + viewHeight) continue;
            var x = ox + (mapX - startX + 0.5) * cell;
            var y = oy + (mapY - startY + 0.5) * cell;
            var friendly = i < 10;
            var radius = Math.max(7, cell * 0.34);
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.42)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
            ctx.fillStyle = friendly ? '#c7d7b6' : '#c7806c';
            ctx.strokeStyle = friendly ? '#335846' : '#743d35';
            ctx.lineWidth = Math.max(2, cell * 0.07);
            ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.shadowColor = 'transparent';
            var personId = number(params.GenArray && params.GenArray[i], 0) - 1;
            var label = personId >= 0 ? personName(personId).slice(0, 1) : (friendly ? '军' : '敌');
            ctx.fillStyle = friendly ? '#1f352a' : '#3c211d';
            ctx.font = '800 ' + Math.max(10, cell * 0.35) + 'px "Songti SC", serif';
            ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(label, x, y - 0.5);
            ctx.fillStyle = friendly ? '#edf2e5' : '#f4dfd8';
            ctx.globalAlpha = 0.9;
            ctx.fillRect(x - radius * 0.72, y + radius + 3, radius * 1.44, Math.max(2, cell * 0.055));
            ctx.globalAlpha = 1;
            if (number(unit.active)) {
                ctx.strokeStyle = 'rgba(20, 25, 21, 0.6)'; ctx.lineWidth = 2;
                ctx.beginPath(); ctx.moveTo(x - radius * 0.7, y + radius * 0.7); ctx.lineTo(x + radius * 0.7, y - radius * 0.7); ctx.stroke();
            }
            ctx.restore();
        }
    }

    function findUnitAt(x, y) {
        var positions = baye.data.g_GenPos || [];
        for (var i = 0; i < Math.min(20, positions.length || 0); i += 1) {
            if (number(positions[i].state) !== 8 && number(positions[i].x) === x && number(positions[i].y) === y) return i;
        }
        return -1;
    }

    function updateBattleInspector(x, y) {
        var data = baye.data;
        var index = findUnitAt(x, y);
        var fightMap = data.g_ModernFightMap || data.g_FightMapData || [];
        var raw = fightMap[y * number(data.g_MapWid, 1) + x];
        var terrain = terrainPaint[terrainType(raw)];
        if (index < 0) {
            setInspector(['battle', x, y, raw, data.g_FgtBoutCnt].join(':'),
                '<div class="rm-inspector-kicker">TERRAIN · ' + x + ',' + y + '</div>' +
                '<h2>' + terrain.name + '</h2><div class="rm-terrain-swatch" style="--terrain:' + terrain.fill + '"></div>' +
                '<p>回合 ' + number(data.g_FgtBoutCnt) + ' / ' + number(data.g_FgtBoutMax) + '</p>' +
                '<div class="rm-ledger"><span>我军粮 <b>' + compact(data.g_FgtParam && data.g_FgtParam.MProvender) + '</b></span><span>敌军粮 <b>' + compact(data.g_FgtParam && data.g_FgtParam.EProvender) + '</b></span></div>' +
                '<p class="rm-inspector-hint">轻触地格移动焦点 · 再次确认执行</p>');
            return;
        }
        var pos = data.g_GenPos[index];
        var personId = number(data.g_FgtParam.GenArray[index]) - 1;
        var person = data.g_Persons[personId] || {};
        var stateNames = ['正常', '混乱', '禁咒', '定身', '奇门', '遁甲', '石阵', '潜踪', '阵亡'];
        var signature = ['unit', index, pos.hp, pos.mp, pos.move, pos.active, pos.state, x, y].join(':');
        setInspector(signature,
            '<div class="rm-inspector-kicker">' + (index < 10 ? '我军' : '敌军') + ' · UNIT ' + ('0' + (index + 1)).slice(-2) + '</div>' +
            '<h2>' + escapeHtml(personName(personId)) + '</h2>' +
                '<div class="rm-unit-status"><span>' + escapeHtml(stateNames[number(pos.state)] || '未知') + '</span><small>' + terrain.name + ' · ' + (number(pos.active) ? '已行动' : '可行动') + '</small></div>' +
            '<div class="rm-stat-grid"><div><small>兵力</small><strong>' + compact(pos.hp) + '</strong></div><div><small>谋略</small><strong>' + compact(pos.mp) + '</strong></div><div><small>武力</small><strong>' + number(person.Force) + '</strong></div><div><small>智力</small><strong>' + number(person.IQ) + '</strong></div></div>' +
            '<p class="rm-inspector-hint">确认选择单位或地格 · 返回取消当前行动</p>');
    }

    function onBattleClick(event) {
        if (mode !== 'battle' || inputLocked || topBlockingUi() || !battleMetrics) return;
        var point = localPoint(event.currentTarget, event);
        var x = Math.floor((point.x - battleMetrics.ox) / battleMetrics.cell);
        var y = Math.floor((point.y - battleMetrics.oy) / battleMetrics.cell);
        if (x < 0 || y < 0 || x >= battleMetrics.width || y >= battleMetrics.height) return;
        driveGrid(number(baye.data.g_FoucsX), number(baye.data.g_FoucsY), x + battleMetrics.startX, y + battleMetrics.startY, true);
    }

    function queueKeys(keys, confirm) {
        if (inputLocked) return;
        inputLocked = true;
        var index = 0;
        function next() {
            if (index < keys.length) {
                sendKey(keys[index++]);
                window.setTimeout(next, 34);
            } else {
                if (confirm) window.setTimeout(function () { sendKey(KEY.ENTER); inputLocked = false; }, 54);
                else inputLocked = false;
            }
        }
        next();
    }

    function driveGrid(fromX, fromY, toX, toY, confirm) {
        var keys = [];
        var dx = toX - fromX;
        var dy = toY - fromY;
        while (dx < 0) { keys.push(KEY.LEFT); dx += 1; }
        while (dx > 0) { keys.push(KEY.RIGHT); dx -= 1; }
        while (dy < 0) { keys.push(KEY.UP); dy += 1; }
        while (dy > 0) { keys.push(KEY.DOWN); dy -= 1; }
        queueKeys(keys, confirm);
    }

    function captureUi() {
        var data = baye.data;
        var count = clamp(number(data.g_ModernUiCount), 0, 256);
        var ids = [];
        for (var i = 0; i < count; i += 1) ids.push(number(data.g_ModernUiIds[i]));
        return {
            revision: number(data.g_ModernUiRevision), kind: number(data.g_ModernUiKind), count: count,
            selected: number(data.g_ModernUiSelected), actor: number(data.g_ModernUiActor, 65535),
            min: number(data.g_ModernUiMin), max: number(data.g_ModernUiMax), value: number(data.g_ModernUiValue),
            ids: ids, text: String(data.g_ModernUiText || '')
        };
    }

    function modernUiOpen() {
        var model = captureUi();
        uiStack.push(model);
        if (model.kind === 5) showToast(model.text, model.value); else renderOverlay();
        return -1;
    }
    function modernUiUpdate() {
        if (!uiStack.length) return -1;
        var fresh = captureUi();
        var model = uiStack[uiStack.length - 1];
        model.selected = fresh.selected; model.value = fresh.value; model.revision = fresh.revision;
        if (model.kind !== 5) renderOverlay();
        return -1;
    }
    function modernUiClose() {
        if (uiStack.length) uiStack.pop();
        inputLocked = false;
        renderOverlay();
        return -1;
    }

    function topVisualUi() {
        for (var i = uiStack.length - 1; i >= 0; i -= 1) if (uiStack[i].kind !== 5) return uiStack[i];
        return null;
    }
    function topBlockingUi() { return Boolean(topVisualUi() || byId('rm-help-card')); }

    function menuSubtitle(label) {
        var descriptions = {
            '内政': '发展农业、商业与民心', '外交': '与其他势力交涉', '军事': '征兵、训练与出征',
            '人才': '任命、搜索与调度武将', '物品': '查看、赏赐或装备物品', '系统': '存档、读档与结束本月',
            '攻击': '向范围内敌军发动进攻', '计谋': '施展武将技能改变战局', '查看': '查看武将与地形详情', '待机': '结束当前武将行动'
        };
        return descriptions[label.replace(/\s/g, '')] || '执行此项军令';
    }

    function renderOverlay() {
        var overlay = byId('rm-engine-overlay');
        var model = topVisualUi();
        if (!model) { overlay.className = 'rm-engine-overlay'; overlay.innerHTML = ''; return; }
        overlay.className = 'rm-engine-overlay visible kind-' + model.kind;
        if (model.kind === 6) {
            overlay.innerHTML = '<section class="rm-dialog-card"><div class="rm-dialog-seal">令</div><div><small>' +
                escapeHtml(model.actor === 65535 ? '军情' : personName(model.actor)) + '</small><p>' + escapeHtml(model.text) +
                '</p></div><button data-modern-key="39">继续</button></section>';
            return;
        }
        if (model.kind === 4) {
            overlay.innerHTML = '<section class="rm-number-card"><small>调配数量</small><strong>' + compact(model.value) +
                '</strong><p>范围 ' + compact(model.min) + ' — ' + compact(model.max) + '</p><div class="rm-number-keys">' +
                '<button data-modern-key="35">−</button><button data-modern-key="34">＋</button>' +
                '<button data-modern-key="36">高位</button><button data-modern-key="37">低位</button>' +
                '<button data-modern-key="38">最大</button></div><div class="rm-sheet-actions"><button data-modern-cancel>取消</button><button class="primary" data-modern-key="39">确定</button></div></section>';
            return;
        }

        var title = model.kind === 2 ? '择将听令' : (model.kind === 3 ? '府库物品' : '军府命令');
        var kicker = model.kind === 2 ? 'OFFICERS' : (model.kind === 3 ? 'INVENTORY' : 'ORDERS');
        var labels = [];
        if (model.kind === 1) labels = model.text.split('\n').filter(function (label) { return label.trim(); });
        else if (model.kind === 2) labels = model.ids.map(personName);
        else if (model.kind === 3) labels = model.ids.map(toolName);
        var items = labels.map(function (label, index) {
            var detail = menuSubtitle(label);
            if (model.kind === 2) {
                var p = baye.data.g_Persons[model.ids[index]] || {};
                detail = '武 ' + number(p.Force) + ' · 智 ' + number(p.IQ) + ' · 忠 ' + number(p.Devotion) + ' · 兵 ' + compact(p.Arms);
            } else if (model.kind === 3) {
                var tool = baye.data.g_Tools[model.ids[index]] || {};
                detail = '武 +' + number(tool.at) + ' · 智 +' + number(tool.iq) + ' · 移 +' + number(tool.move);
            }
            return '<button class="rm-modern-option ' + (index === model.selected ? 'selected' : '') + '" data-modern-index="' + index + '">' +
                '<span>' + ('0' + (index + 1)).slice(-2) + '</span><strong>' + escapeHtml(label) + '</strong><small>' + escapeHtml(detail) + '</small></button>';
        }).join('');
        overlay.innerHTML = '<section class="rm-command-sheet"><header><div><small>' + kicker + '</small><h2>' + title +
            '</h2></div><button data-modern-cancel>返回</button></header><div class="rm-modern-options">' + items + '</div></section>';
        var selected = overlay.querySelector('.selected');
        if (selected) selected.scrollIntoView({ block: 'nearest' });
    }

    function driveListSelection(target) {
        var model = topVisualUi();
        if (!model || inputLocked) return;
        var delta = target - model.selected;
        var keys = [];
        while (delta < 0) { keys.push(KEY.UP); delta += 1; }
        while (delta > 0) { keys.push(KEY.DOWN); delta -= 1; }
        queueKeys(keys, true);
    }

    function showToast(message, delay) {
        var toast = byId('rm-toast');
        toast.textContent = message || '军情已更新';
        toast.classList.add('visible');
        window.clearTimeout(showToast.timer);
        showToast.timer = window.setTimeout(function () { toast.classList.remove('visible'); }, Math.max(1600, number(delay) * 900));
    }

    function showHelp() {
        var overlay = byId('rm-engine-overlay');
        if (byId('rm-help-card')) return 0;
        var help = document.createElement('section');
        help.id = 'rm-help-card';
        help.className = 'rm-help-card';
        help.innerHTML = '<small>FIELD MANUAL</small><h2>出征手册</h2><div><p><b>巡览</b> 轻触城池或地格，也可使用左侧方向键。</p><p><b>执行</b> 再次轻触目标或按“确认”。</p><p><b>撤回</b> 使用“返回”退出当前命令。</p><p><b>军府</b> 右侧“系统”负责存档与结束月份。</p></div><button data-help-close>返回战局</button>';
        overlay.className = 'rm-engine-overlay visible help';
        overlay.appendChild(help);
        return 0;
    }
    function removeHelp() {
        var help = byId('rm-help-card');
        if (help) help.remove();
        renderOverlay();
    }

    function installHooks() {
        baye.hooks = baye.hooks || {};
        baye.hooks.modernUiOpen = modernUiOpen;
        baye.hooks.modernUiUpdate = modernUiUpdate;
        baye.hooks.modernUiClose = modernUiClose;
        baye.hooks.didShowMainMap = function () { setMode('world'); return -1; };
        baye.hooks.enterBattle = function () { setMode('battle'); return -1; };
        baye.hooks.exitBattle = function () { setMode('world'); return -1; };
        baye.hooks.didRefreshFightStateBar = function () { drawBattle(); return -1; };
        baye.hooks.drawGenerals = function () { drawBattle(); return -1; };
        baye.hooks.showStateChanged = function () { drawBattle(); return -1; };
        baye.hooks.showMainHelp = showHelp;
    }

    function install(options) {
        if (installed) return;
        installed = true;
        api = options;
        baye = options.baye;
        KEY = options.KEY;
        sendKey = options.sendKey;
        ensureDom();
        installHooks();
        window.addEventListener('resize', draw);
        paintTimer = window.setInterval(draw, 140);
    }

    window.BayeGameView = { install: install, setMode: setMode, draw: draw };
})();
