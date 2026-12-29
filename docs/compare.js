/* Compare page: release notes and spec changes between two API versions. */

(function () {
    var METHODS = ['get', 'put', 'post', 'patch', 'delete'];
    var NOTE_LABELS = {
        added: 'Added',
        changed: 'Changed',
        deprecated: 'Deprecated',
        removed: 'Removed',
        fixed: 'Fixed',
        security: 'Security'
    };
    /* Who calls a Reach internal endpoint, worded as on the version pages. */
    var CALLER_BADGES = {
        sys_admin: 'Sys admin only',
        service_account: 'Service account only'
    };
    /* api-smart-diff's change types, most serious first. */
    var LEVELS = [
        { type: 'breaking', label: 'Breaking' },
        { type: 'risky', label: 'Check' },
        { type: 'non-breaking', label: 'Compatible' },
        { type: 'annotation', label: 'Text' }
    ];

    var state = { versions: [], releases: [], internal: {}, result: null };
    var specs = {};
    var latestRequest = 0;

    /* Text always goes in as text nodes: specs and notes are data, not HTML. */
    function el(tag, className, children) {
        var node = document.createElement(tag);
        if (className) node.className = className;
        [].concat(children || []).forEach(function (child) {
            node.append(child);
        });
        return node;
    }

    /* `code` in a description becomes a code element. */
    function withCode(text) {
        return text.split('`').map(function (part, i) {
            return i % 2 ? el('code', '', part) : part;
        });
    }

    function byId(id) {
        return document.getElementById(id);
    }

    function compareVersions(a, b) {
        var x = a.split('.').map(Number);
        var y = b.split('.').map(Number);
        return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
    }

    function plural(count, word) {
        return count + ' ' + word + (count === 1 ? '' : 's');
    }

    function fetchJson(url) {
        return fetch(url).then(function (r) {
            if (!r.ok) throw new Error('Could not load ' + url + ' (' + r.status + ')');
            return r.json();
        });
    }

    function loadSpec(version) {
        if (!specs[version]) {
            specs[version] = fetchJson(version + '/openapi.json').catch(function (err) {
                delete specs[version];
                throw err;
            });
        }
        return specs[version];
    }

    /* ── Working out the changes ─────────────────────────────────────────── */

    function listOperations(spec) {
        var operations = {};
        Object.keys(spec.paths).forEach(function (path) {
            METHODS.forEach(function (method) {
                var operation = spec.paths[path][method];
                if (operation) {
                    operations[method.toUpperCase() + ' ' + path] = operation.summary || '';
                }
            });
        });
        return operations;
    }

    /* "[Removed] property `x` in Response 200 content (application/json)"
       becomes "Removed property `x` in the 200 response". */
    function tidy(description) {
        return description
            .replace(/^\[(\w+)\]/, '$1')
            .replace(/^Replaced annotation \((\w+)\)/, 'Changed $1')
            .replace(/^(\w+) annotation \((\w+)\)/, '$1 $2')
            .replace(/ (in|of|to) Response (\d+)( content \([^)]*\))?/, ' $1 the $2 response')
            .replace(/ in Request Body( content \([^)]*\))?/, ' in the request');
    }

    function levelIndex(type) {
        return LEVELS.findIndex(function (level) {
            return level.type === type;
        });
    }

    /* Changes to endpoints both versions have, grouped by endpoint. Schema
       components are left out: their changes show on the endpoints using them. */
    function changedOperations(from, to, before, after) {
        var changed = {};
        window.ApiSmartDiff.apiCompare(from, to).diffs.forEach(function (diff) {
            if (diff.path[0] !== 'paths' || levelIndex(diff.type) < 0) return;
            var name = String(diff.path[2]).toUpperCase() + ' ' + diff.path[1];
            if (!(name in before) || !(name in after)) return;
            /* A removed property also reports its removed "required" entry. */
            if (/^\[Removed\] required status/.test(diff.description)) return;

            var changes = (changed[name] = changed[name] || []);
            var text = tidy(diff.description);
            var known = changes.some(function (change) {
                return change.text === text;
            });
            if (!known) changes.push({ level: levelIndex(diff.type), text: text });
        });
        Object.keys(changed).forEach(function (name) {
            changed[name].sort(function (a, b) {
                return a.level - b.level;
            });
        });
        return changed;
    }

    function compareSpecs(from, to) {
        var before = listOperations(from);
        var after = listOperations(to);
        var changed = changedOperations(from, to, before, after);

        /* The changes to Reach internal endpoints, or those to all others. */
        function changesFor(internal) {
            function belongs(name) {
                return name in state.internal === internal;
            }
            return {
                removed: Object.keys(before).filter(function (name) {
                    return !(name in after) && belongs(name);
                }),
                added: Object.keys(after).filter(function (name) {
                    return !(name in before) && belongs(name);
                }),
                changed: Object.fromEntries(Object.entries(changed).filter(function (entry) {
                    return belongs(entry[0]);
                }))
            };
        }

        return {
            before: before,
            after: after,
            client: changesFor(false),
            internal: changesFor(true)
        };
    }

    /* A client on the older version can't be broken by a change to endpoints
       that version doesn't have. */
    function affects(note, before) {
        if (!note.breaking || !note.endpoints.length) return note.breaking;
        return note.endpoints.some(function (endpoint) {
            return endpoint in before;
        });
    }

    /* ── Drawing ─────────────────────────────────────────────────────────── */

    function endpointName(name) {
        var space = name.indexOf(' ');
        var method = name.slice(0, space);
        return el('code', 'cmp-endpoint', [
            el('b', 'cmp-' + method.toLowerCase(), method),
            ' ' + name.slice(space + 1)
        ]);
    }

    function drawNote(note, from, before) {
        var tags = [el('span', 'cmp-type', NOTE_LABELS[note.type] || note.type)];
        var breaking = affects(note, before);
        if (breaking) {
            tags.push(el('span', 'cmp-badge', 'Breaking'));
        } else if (note.breaking) {
            tags.push(el('span', 'cmp-badge-quiet', 'Not in ' + from));
        }
        var body = [el('p', '', note.summary)];
        if (note.action) {
            body.push(el('p', '', [el('b', '', 'What to do: '), note.action]));
        }
        if (note.endpoints.length) {
            body.push(el('div', 'cmp-endpoints', note.endpoints.map(endpointName)));
        }
        return el('li', breaking ? 'cmp-note cmp-note-breaking' : 'cmp-note', [
            el('div', 'cmp-tags', tags),
            el('div', '', body)
        ]);
    }

    function drawNotes(result, breakingOnly) {
        var section = byId('release-notes');
        section.replaceChildren(el('h2', '', 'Release notes'));

        var oldest = state.releases[state.releases.length - 1];
        var inRange = state.releases.filter(function (release) {
            return (
                compareVersions(release.version, result.from) > 0 &&
                compareVersions(release.version, result.to) <= 0
            );
        });
        var gaps = [];
        if (!oldest) {
            gaps.push('No release notes are published yet.');
        } else {
            var missing = result.range.filter(function (version) {
                return !inRange.some(function (release) {
                    return release.version === version;
                });
            });
            if (missing.length) {
                gaps.push(
                    'There are no release notes for ' +
                        (missing.length === 1
                            ? missing[0]
                            : missing[missing.length - 1] + ' to ' + missing[0]) +
                        '. Changes there show only under Spec changes, which can’t show ' +
                        'changes to permissions or behavior.'
                );
            }
            var partial = inRange.filter(function (release) {
                return release.breaking_only;
            });
            if (partial.length) {
                gaps.push(
                    'Release notes up to ' + partial[0].version +
                        ' list breaking changes only.'
                );
            }
        }
        gaps.forEach(function (text) {
            section.append(el('p', 'cmp-hint', text));
        });

        var drawn = 0;
        inRange.forEach(function (release) {
            var notes = release.notes.filter(function (note) {
                return !breakingOnly || affects(note, result.before);
            });
            if (!notes.length) return;
            drawn += notes.length;
            section.append(
                el('h3', '', [release.version, el('small', '', release.date)]),
                el('ul', 'cmp-list', notes.map(function (note) {
                    return drawNote(note, result.from, result.before);
                }))
            );
        });
        if (!drawn && inRange.length) {
            section.append(
                el('p', '', breakingOnly ? 'No breaking changes.' : 'No notes for these versions.')
            );
        }
        return inRange;
    }

    function rowNote(name, text) {
        var caller = state.internal[name];
        return el('span', 'cmp-row-note', caller
            ? [text, el('span', 'cmp-badge-quiet', CALLER_BADGES[caller] || 'Reach internal')]
            : text);
    }

    function drawOperationList(title, names, summaries) {
        return [
            el('h3', '', title + ' (' + names.length + ')'),
            el('ul', 'cmp-list', names.map(function (name) {
                return el('li', 'cmp-row', [
                    endpointName(name),
                    rowNote(name, summaries[name])
                ]);
            }))
        ];
    }

    function drawChanged(name, changes) {
        var counts = LEVELS.map(function (level, i) {
            var count = changes.filter(function (change) {
                return change.level === i;
            }).length;
            return count ? count + ' ' + level.label.toLowerCase() : '';
        }).filter(Boolean);

        var details = el('details', 'cmp-row', [
            el('summary', '', [
                endpointName(name),
                rowNote(name, counts.join(', '))
            ]),
            el('ul', '', changes.map(function (change) {
                var level = LEVELS[change.level];
                return el('li', '', [
                    el('span', 'cmp-level cmp-level-' + level.type, level.label),
                    el('span', '', withCode(change.text))
                ]);
            }))
        ]);
        details.open = changes[0].level === 0;
        return details;
    }

    /* Adds one group of spec changes, the clients' or Reach's, to a section.
       Returns whether there was anything to show. */
    function drawChanges(section, result, changes, breakingOnly, showText) {
        var lists = [];
        if (changes.removed.length) {
            lists = drawOperationList('Removed endpoints', changes.removed, result.before);
        }
        if (changes.added.length && !breakingOnly) {
            lists = lists.concat(
                drawOperationList('Added endpoints', changes.added, result.after)
            );
        }
        section.append.apply(section, lists);

        var rows = Object.keys(changes.changed)
            .map(function (name) {
                var shown = changes.changed[name].filter(function (change) {
                    var type = LEVELS[change.level].type;
                    if (breakingOnly) return type === 'breaking';
                    return showText || type !== 'annotation';
                });
                return { name: name, changes: shown };
            })
            .filter(function (row) {
                return row.changes.length;
            })
            .sort(function (a, b) {
                return a.changes[0].level - b.changes[0].level;
            });
        if (rows.length) {
            section.append(el('h3', '', 'Changed endpoints (' + rows.length + ')'));
            if (!breakingOnly) {
                section.append(
                    el('p', 'cmp-hint', 'Check means it depends on your client, such as a new ' +
                        'value in a list of possible values.')
                );
            }
            rows.forEach(function (row) {
                section.append(drawChanged(row.name, row.changes));
            });
        }
        return lists.length + rows.length > 0;
    }

    function drawSpecChanges(result, breakingOnly, showText) {
        var section = byId('spec-changes');
        section.replaceChildren(el('h2', '', 'Spec changes'));
        if (!drawChanges(section, result, result.client, breakingOnly, showText)) {
            section.append(
                el('p', '', breakingOnly
                    ? 'No breaking changes.'
                    : 'No endpoints or fields were added, removed or changed.')
            );
        }
    }

    function drawInternalChanges(result, breakingOnly, showText) {
        var section = byId('internal-changes');
        section.replaceChildren();
        if (!byId('show-internal').checked) return;
        section.append(
            el('h2', '', 'Reach internal'),
            el('p', 'cmp-hint', 'Reach staff and paired Power Sheaves use these endpoints. ' +
                'Client applications don’t need them.')
        );
        if (!drawChanges(section, result, result.internal, breakingOnly, showText)) {
            section.append(el('p', '', breakingOnly ? 'No breaking changes.' : 'No changes.'));
        }
    }

    function drawSummary(result, inRange) {
        var breakingNotes = 0;
        inRange.forEach(function (release) {
            release.notes.forEach(function (note) {
                if (affects(note, result.before)) breakingNotes += 1;
            });
        });
        var client = result.client;
        var breakingEndpoints = Object.keys(client.changed).filter(function (name) {
            return client.changed[name][0].level === 0;
        }).length;
        byId('summary').replaceChildren(
            'From ' + result.from + ' to ' + result.to + ': ',
            el('b', '', plural(breakingNotes, 'breaking release note')),
            '. In the spec, ' + plural(client.removed.length, 'endpoint') + ' removed, ' +
                breakingEndpoints + ' changed in a breaking way and ' +
                client.added.length + ' added.'
        );

        var internal = result.internal;
        var notCounted = internal.removed.length + internal.added.length +
            Object.keys(internal.changed).filter(function (name) {
                return LEVELS[internal.changed[name][0].level].type !== 'annotation';
            }).length;
        if (notCounted) {
            byId('summary').append(
                el('span', 'cmp-not-counted', 'Not counted: changes to ' +
                    plural(notCounted, 'Reach internal endpoint') +
                    ', which client applications don’t need.')
            );
        }
    }

    function draw() {
        var result = state.result;
        if (!result) return;
        var breakingOnly = byId('breaking-only').checked;
        byId('show-text').disabled = breakingOnly;
        drawSummary(result, drawNotes(result, breakingOnly));
        drawSpecChanges(result, breakingOnly, byId('show-text').checked);
        drawInternalChanges(result, breakingOnly, byId('show-text').checked);
    }

    /* ── Page ────────────────────────────────────────────────────────────── */

    function showMessage(text) {
        state.result = null;
        byId('download').disabled = true;
        byId('summary').replaceChildren(text);
        byId('release-notes').replaceChildren();
        byId('spec-changes').replaceChildren();
        byId('internal-changes').replaceChildren();
    }

    function run() {
        var picked = [byId('from').value, byId('to').value].sort(compareVersions);
        var from = picked[0];
        var to = picked[1];
        var request = ++latestRequest;

        /* Always older to newer, whichever way round they were picked. */
        byId('from').value = from;
        byId('to').value = to;
        history.replaceState(null, '', '?from=' + from + '&to=' + to);
        if (from === to) {
            showMessage('Pick two different versions.');
            return;
        }

        showMessage('Comparing ' + from + ' with ' + to + '…');
        Promise.all([loadSpec(from), loadSpec(to)])
            .then(function (loaded) {
                if (request !== latestRequest) return;
                var result = compareSpecs(loaded[0], loaded[1]);
                result.from = from;
                result.to = to;
                result.range = state.versions.filter(function (version) {
                    return compareVersions(version, from) > 0 && compareVersions(version, to) <= 0;
                });
                state.result = result;
                byId('download').disabled = false;
                draw();
            })
            .catch(function (err) {
                if (request === latestRequest) showMessage('Comparison failed: ' + err.message);
            });
    }

    function fillSelect(select, wanted, fallback) {
        state.versions.forEach(function (version) {
            select.append(new Option(version, version));
        });
        select.value = state.versions.indexOf(wanted) >= 0 ? wanted : fallback;
        select.addEventListener('change', run);
    }

    function drawOnChange() {
        ['breaking-only', 'show-text', 'show-internal'].forEach(function (id) {
            byId(id).addEventListener('change', draw);
        });
    }

    function download() {
        var button = byId('download');
        button.disabled = true;
        window.downloadComparison({
            result: state.result,
            releases: state.releases,
            internal: state.internal
        })
            .catch(function (err) {
                window.alert('The download failed: ' + err.message);
            })
            .then(function () {
                /* Off while another comparison is loading. */
                button.disabled = !state.result;
            });
    }

    window.setupComparePage = function () {
        /* An offline copy carries its comparison (compare-offline.js). */
        if (window.savedComparison) {
            Object.assign(state, window.savedComparison);
            drawOnChange();
            draw();
            return;
        }

        var query = new URLSearchParams(window.location.search);
        Promise.all([
            fetchJson('versions.json'),
            /* The comparison still works without the notes. */
            fetchJson('release-notes.json').catch(function () {
                return [];
            }),
            /* Without this list every endpoint counts. */
            fetchJson('internal-endpoints.json').catch(function () {
                return {};
            })
        ])
            .then(function (loaded) {
                state.versions = loaded[0];
                state.releases = loaded[1];
                state.internal = loaded[2];
                var latest = state.versions[0];
                fillSelect(byId('from'), query.get('from'), state.versions[1] || latest);
                fillSelect(byId('to'), query.get('to'), latest);
                drawOnChange();
                byId('download').addEventListener('click', download);
                run();
            })
            .catch(function (err) {
                showMessage('Could not load the version list: ' + err.message);
            });
    };
})();
