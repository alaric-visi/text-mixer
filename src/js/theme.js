/*
 * Theme handling. Loaded as a classic (non-module) script in <head> so the right
 * theme is applied before the first paint.
 *
 * - Embedded in a same-origin iframe: mirror the parent page's `dark` class.
 * - Otherwise: follow the operating system's colour-scheme preference, live.
 */
(function () {
    var html = document.documentElement;

    try {
        if (window.parent && window.parent !== window) {
            var parentHtml = window.parent.document.documentElement;
            var mirror = function () {
                html.classList.toggle('dark', parentHtml.classList.contains('dark'));
            };
            mirror();
            new MutationObserver(mirror).observe(parentHtml, { attributes: true, attributeFilter: ['class'] });
            return;
        }
    } catch {
        // Cross-origin parent: fall through to the OS preference.
    }

    if (!window.matchMedia) return;
    var query = window.matchMedia('(prefers-color-scheme: dark)');
    var apply = function () {
        html.classList.toggle('dark', query.matches);
    };
    apply();
    if (query.addEventListener) query.addEventListener('change', apply);
})();
