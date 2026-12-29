/* Saves the comparison on screen as one HTML file that opens without a network.

   The file is compare.html itself with its styles, scripts and images written
   into it, and the finished comparison in place of the version pickers. */

(function () {
    function load(url) {
        return fetch(url).then(function (r) {
            if (!r.ok) throw new Error('Could not load ' + url + ' (' + r.status + ')');
            return r;
        });
    }

    function loadText(url) {
        return load(url).then(function (r) {
            return r.text();
        });
    }

    function loadDataUrl(url) {
        return load(url)
            .then(function (r) {
                return r.blob();
            })
            .then(function (blob) {
                return new Promise(function (resolve, reject) {
                    var reader = new FileReader();
                    reader.onload = function () {
                        resolve(reader.result);
                    };
                    reader.onerror = function () {
                        reject(reader.error);
                    };
                    reader.readAsDataURL(blob);
                });
            });
    }

    function inlineStyles(page) {
        var link = page.querySelector('link[rel="stylesheet"]');
        return Promise.all([
            loadText(link.getAttribute('href')),
            loadDataUrl('reel-command-r-wordmark.svg')
        ]).then(function (loaded) {
            var style = page.createElement('style');
            /* The web font can't load offline. The page has fallbacks. */
            style.textContent = loaded[0]
                .replace(/@import url\([^)]*\);/, '')
                .replace('reel-command-r-wordmark.svg', loaded[1]);
            link.replaceWith(style);
        });
    }

    function inlineScripts(page) {
        return Promise.all(
            Array.from(page.querySelectorAll('script[src]')).map(function (script) {
                return loadText(script.getAttribute('src')).then(function (text) {
                    script.removeAttribute('src');
                    script.textContent = text.replace(/<\/script/gi, '<\\/script');
                });
            })
        );
    }

    function inlineImages(page) {
        return loadDataUrl('icon.png').then(function (url) {
            page.querySelector('.reach-header-logo').src = url;
            var icon = page.querySelector('link[rel="icon"]');
            icon.type = 'image/png';
            icon.href = url;
        });
    }

    function fillIn(page, comparison) {
        var from = comparison.result.from;
        var to = comparison.result.to;
        var site = new URL('./', window.location.href).href;

        /* Links lead to the site, not to the folder the file is saved in. */
        var base = page.createElement('base');
        base.href = site;
        page.head.prepend(base);

        var heading = 'Changes from ' + from + ' to ' + to;
        page.title = heading + ' - ReelAPI v1';
        page.querySelector('h1').textContent = heading;
        var saved = page.createElement('p');
        saved.className = 'cmp-hint';
        saved.textContent = 'Offline copy saved ' +
            new Date().toLocaleDateString('en-CA') + ' from ' + site;
        page.querySelector('h1').after(saved);

        var online = page.getElementById('docs-home');
        online.textContent = 'Open Online';
        online.setAttribute('href', 'compare.html?from=' + from + '&to=' + to);

        page.querySelectorAll('[data-online-only]').forEach(function (node) {
            node.remove();
        });
        page.querySelectorAll('.cmp-check input').forEach(function (box) {
            box.toggleAttribute('checked', document.getElementById(box.id).checked);
        });

        var data = page.createElement('script');
        data.textContent = 'window.savedComparison = ' +
            JSON.stringify(comparison).replace(/</g, '\\u003c') + ';';
        page.head.append(data);
    }

    function save(html, name) {
        var url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
        var link = document.createElement('a');
        link.href = url;
        link.download = name;
        document.body.append(link);
        link.click();
        link.remove();
        setTimeout(function () {
            URL.revokeObjectURL(url);
        }, 60000);
    }

    /* comparison is what compare.js needs to draw the page again. */
    window.downloadComparison = function (comparison) {
        return loadText('compare.html').then(function (html) {
            var page = new DOMParser().parseFromString(html, 'text/html');
            fillIn(page, comparison);
            return Promise.all([
                inlineStyles(page),
                inlineScripts(page),
                inlineImages(page)
            ]).then(function () {
                save(
                    '<!DOCTYPE html>\n' + page.documentElement.outerHTML,
                    'reelapi-changes-' + comparison.result.from + '-to-' +
                        comparison.result.to + '.html'
                );
            });
        });
    };
})();
