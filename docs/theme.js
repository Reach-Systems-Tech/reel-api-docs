/* Light or dark, the switch for it in the header, and the header's home link.

   Scalar draws the version pages. It keeps the reader's choice in localStorage
   under colorMode and follows the system without one. The landing and compare
   pages do the same, so one choice covers the whole site.

   Those two load this file in <head>, so they never show in the wrong colours
   first. scripts.js loads it on the version pages. */

(function () {
    var ICONS = {
        sun: '<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2.5M12 19.5v2.5M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/>',
        moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>'
    };
    var systemDark = window.matchMedia('(prefers-color-scheme: dark)');
    var button = null;
    var pageChoice = null;

    function hasScalar() {
        return Boolean(document.getElementById('app'));
    }

    function savedMode() {
        try {
            return localStorage.getItem('colorMode');
        } catch (e) {
            return pageChoice; /* Storage is blocked: the choice lasts for this page. */
        }
    }

    function isDark() {
        /* Scalar puts the mode on <body>. */
        if (hasScalar() && /(dark|light)-mode/.test(document.body.className)) {
            return document.body.classList.contains('dark-mode');
        }
        var saved = savedMode();
        return saved === 'dark' || (saved !== 'light' && systemDark.matches);
    }

    function update() {
        var dark = isDark();
        if (!hasScalar()) {
            document.documentElement.className = dark ? 'dark-mode' : 'light-mode';
        }
        if (!button) return;
        var label = dark ? 'Switch to light mode' : 'Switch to dark mode';
        button.title = label;
        button.setAttribute('aria-label', label);
        button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' +
            (dark ? ICONS.sun : ICONS.moon) + '</svg>';
    }

    function switchMode() {
        var next = isDark() ? 'light' : 'dark';

        /* Scalar's own switch, at the bottom of its sidebar, keeps its state right. */
        var icon = hasScalar() && document.querySelector('.toggle-icon-dark, .toggle-icon-light');
        var scalarSwitch = icon && icon.closest('button');
        if (scalarSwitch) scalarSwitch.click();

        pageChoice = next;
        try {
            localStorage.setItem('colorMode', next);
        } catch (e) {
            /* Storage is blocked. */
        }
        if (hasScalar()) {
            /* For when its switch isn't on the page, as on a phone. */
            document.body.classList.toggle('dark-mode', next === 'dark');
            document.body.classList.toggle('light-mode', next === 'light');
        }
        update();
    }

    /* The logo, wordmark and title open the landing page. Done here, not in the
       HTML, so version pages already published get it too. */
    function addHomeLink(header) {
        var left = header.querySelector('.reach-header-left');
        if (!left) return;
        var link = document.createElement('a');
        link.className = 'reach-home';
        link.href = hasScalar() ? '../' : './';
        link.title = 'Docs home';
        link.append.apply(link, left.childNodes);
        left.append(link);
    }

    function setupHeader() {
        var header = document.querySelector('.reach-header');
        if (!header) return;
        addHomeLink(header);
        var actions = header.querySelector('.reach-header-actions');
        if (!actions) {
            actions = document.createElement('div');
            actions.className = 'reach-header-actions';
            header.append(actions);
        }
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'reach-theme-switch';
        button.addEventListener('click', switchMode);
        actions.append(button);
        update();

        if (hasScalar()) {
            new MutationObserver(update).observe(document.body, { attributeFilter: ['class'] });
        }
    }

    /* On the landing and compare pages <body> isn't there yet. */
    if (document.readyState === 'loading') {
        update();
        document.addEventListener('DOMContentLoaded', setupHeader);
    } else {
        setupHeader();
    }
    systemDark.addEventListener('change', update);
    /* Changed in another tab, or on another page before coming Back to this one. */
    window.addEventListener('storage', update);
    window.addEventListener('pageshow', update);
})();
