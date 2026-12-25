"""Test-only Save probe for repetitive snapshots.

A typical gesture suite needs >10 saves within seconds, and Chromium may rate-
limit a burst of automatic downloads. Keep real downloads at the beginning/
end, but between them inspect the exact blob URL emitted by the actual Save
button, before navigation to the download. No app state is accessed or mocked.
"""
from pathlib import Path

def save_text(page, *, real=False):
    if real:
        with page.expect_download() as d:
            page.locator('#save').click()
        assert d.value.suggested_filename.lower().endswith('.poselab')
        return Path(d.value.path()).read_text()
    page.evaluate("""() => {
      const original = HTMLAnchorElement.prototype.click;
      window.__projectSaveProbe = { original, pending: null };
      HTMLAnchorElement.prototype.click = function (...args) {
        if (this.download.toLowerCase().endsWith('.poselab') && this.href.startsWith('blob:')) {
          if (window.__projectSaveProbe.pending) throw Error('Duplicate project Save download');
          window.__projectSaveProbe.pending = fetch(this.href).then(r => {
            if (!r.ok) throw Error('Cannot read emitted project Blob');
            return r.text();
          });
          return;
        }
        return original.apply(this, args);
      };
    }""")
    try:
        page.locator('#save').click()
        page.wait_for_function('window.__projectSaveProbe.pending !== null')
        return page.evaluate('() => window.__projectSaveProbe.pending')
    finally:
        page.evaluate("""() => {
          HTMLAnchorElement.prototype.click = window.__projectSaveProbe.original;
          delete window.__projectSaveProbe;
        }""")
