/* Shared JavaScript for Reach Systems API Documentation */

/**
 * Populate the version dropdown and wire up version switching.
 * Called once versions.json is loaded.
 */
function populateVersions(versions, currentVersion) {
    var select = document.getElementById('version-select');
    if (!select) return;

    select.innerHTML = '';
    versions.forEach(function (v) {
        var opt = document.createElement('option');
        opt.value = v;
        opt.textContent = v;
        if (v === currentVersion) opt.selected = true;
        select.appendChild(opt);
    });
}

/**
 * Add a link to the compare page, from this version to the latest one.
 * Added here so version pages already published get it too.
 */
function addCompareLink(versions, currentVersion) {
    var select = document.getElementById('version-select');
    if (!select || versions.length < 2) return;

    var from = currentVersion === versions[0] ? versions[1] : currentVersion;
    var link = document.createElement('a');
    link.className = 'reach-offline-download';
    link.href = '../compare.html?from=' + from + '&to=' + versions[0];
    /* Short, so the header stays on one row of buttons on a phone. */
    link.textContent = 'Compare';
    link.title = 'Compare ' + from + ' with ' + versions[0];
    select.parentNode.insertBefore(link, select);
}

/**
 * Navigate to a different version's docs.
 * Uses simple relative navigation: up one level, into the new version folder.
 */
function switchVersion(newVersion, currentVersion) {
    if (newVersion === currentVersion) return;
    window.location.href = '../' + newVersion + '/';
}

/**
 * Load versions.json and populate the dropdown.
 * Tries ../versions.json first (version subdir), then ./versions.json (root).
 */
function loadVersions(currentVersion) {
    var paths = ['../versions.json', './versions.json'];

    function tryNext(i) {
        if (i >= paths.length) {
            console.log('versions.json not found, using current version only');
            return;
        }
        fetch(paths[i])
            .then(function (r) {
                if (!r.ok) throw new Error(r.status);
                return r.json();
            })
            .then(function (versions) {
                populateVersions(versions, currentVersion);
                addCompareLink(versions, currentVersion);
            })
            .catch(function () {
                tryNext(i + 1);
            });
    }

    tryNext(0);
}

/* ── Landing page ────────────────────────────────────────────────────────── */

/**
 * Work out which published version was typed. "v1.6.2" works, and so does
 * "1.6" when only one version starts with it. Returns {version} or {error}.
 */
function findVersion(typed, versions) {
    var wanted = typed.trim().replace(/^v/i, '');
    if (!wanted) return { error: 'Type a version, or pick one from the list.' };
    if (versions.indexOf(wanted) >= 0) return { version: wanted };

    var matches = versions.filter(function (v) {
        return v.indexOf(wanted.replace(/\.$/, '') + '.') === 0;
    });
    if (matches.length === 1) return { version: matches[0] };
    if (matches.length) {
        return {
            error: matches.length + ' versions start with ' + wanted + ', from ' +
                matches[matches.length - 1] + ' to ' + matches[0] + '. Pick one from the list.'
        };
    }

    var parts = wanted.split('.').map(Number);
    if (parts.length !== 3 || parts.some(isNaN)) {
        return { error: 'There are no docs for \u201c' + wanted + '\u201d. Versions look like ' + versions[0] + '.' };
    }
    /* versions runs newest first. */
    var below = versions.findIndex(function (v) {
        var other = v.split('.').map(Number);
        return (other[0] - parts[0] || other[1] - parts[1] || other[2] - parts[2]) < 0;
    });
    var nearest = below === -1
        ? 'The oldest is ' + versions[versions.length - 1]
        : below === 0
            ? 'The latest is ' + versions[0]
            : 'The nearest are ' + versions[below] + ' and ' + versions[below - 1];
    return { error: 'There are no docs for ' + wanted + '. ' + nearest + '.' };
}

/**
 * Wire up a version form: go(version) returns the address to open, or
 * {error} to show under the box.
 */
function setupVersionForm(formId, versions, go) {
    var form = document.getElementById(formId);
    var input = form.querySelector('input');
    var error = document.getElementById(formId + '-error');

    function showError(text) {
        error.textContent = text;
        input.setAttribute('aria-invalid', String(Boolean(text)));
    }

    input.addEventListener('input', function () {
        showError('');
    });
    form.addEventListener('submit', function (event) {
        event.preventDefault();
        var found = findVersion(input.value, versions);
        var target = found.error ? found : go(found.version);
        if (target.error) {
            showError(target.error);
            input.focus();
            return;
        }
        showError('');
        window.location.href = target;
    });
}

function renderLatestNotes(release, versions) {
    var labels = { added: 'Added', changed: 'Changed', deprecated: 'Deprecated',
        removed: 'Removed', fixed: 'Fixed', security: 'Security' };
    var list = document.getElementById('latest-notes');

    /* Text goes in as text nodes: notes are data, not HTML. */
    release.notes.forEach(function (note) {
        var type = document.createElement('span');
        type.className = 'landing-type';
        type.textContent = labels[note.type] || note.type;
        if (note.breaking) {
            var breaking = document.createElement('b');
            breaking.textContent = 'Breaking';
            type.append(breaking);
        }
        var summary = document.createElement('span');
        summary.textContent = note.summary;
        var item = document.createElement('li');
        item.append(type, summary);
        list.append(item);
    });
    document.getElementById('latest-notes-title').textContent = 'What\u2019s new in ' + release.version;
    document.getElementById('latest-notes-link').href =
        'compare.html?from=' + versions[1] + '&to=' + release.version;
    document.getElementById('whats-new').hidden = false;
}

/**
 * Landing page: open the latest version or a typed one, compare, and list
 * the latest release notes.
 */
function setupLandingPage() {
    function load(url) {
        return fetch(url).then(function (r) {
            if (!r.ok) throw new Error(url + ': ' + r.status);
            return r.json();
        });
    }

    load('versions.json')
        .then(function (versions) {
            var latest = versions[0];
            var button = document.getElementById('open-latest');
            button.href = latest + '/';
            button.textContent = 'Open ' + latest + ' (latest)';

            var options = document.getElementById('versions');
            versions.forEach(function (v) {
                options.append(new Option(v, v));
            });

            setupVersionForm('open-version', versions, function (version) {
                return version + '/';
            });
            setupVersionForm('compare', versions, function (version) {
                if (version === latest) {
                    return { error: latest + ' is the latest version, so there is nothing to compare.' };
                }
                return 'compare.html?from=' + version + '&to=' + latest;
            });

            /* The page works without the notes. */
            return load('release-notes.json')
                .then(function (releases) {
                    var release = releases.find(function (r) {
                        return r.version === latest;
                    });
                    if (!release) return;
                    document.getElementById('latest-released').textContent = 'Released ' + release.date;
                    if (release.notes.length && versions.length > 1) renderLatestNotes(release, versions);
                })
                .catch(function (err) {
                    console.log('No release notes on the landing page:', err.message);
                });
        })
        .catch(function () {
            document.getElementById('open-version-error').textContent =
                'Could not load the version list. Reload the page to try again.';
        });
}
