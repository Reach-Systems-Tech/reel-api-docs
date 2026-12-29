/* Light or dark as on the version pages: Scalar keeps the reader's choice in
   localStorage under colorMode, and follows the system without one.
   Load it in <head>, so the page never shows in the wrong colours first. */

(function () {
    var systemDark = window.matchMedia('(prefers-color-scheme: dark)');

    function applyColorMode() {
        var saved = null;
        try {
            saved = localStorage.getItem('colorMode');
        } catch (e) {
            /* Storage is blocked: follow the system. */
        }
        var dark = saved === 'dark' || (saved !== 'light' && systemDark.matches);
        document.documentElement.className = dark ? 'dark-mode' : 'light-mode';
    }

    applyColorMode();
    systemDark.addEventListener('change', applyColorMode);
})();
