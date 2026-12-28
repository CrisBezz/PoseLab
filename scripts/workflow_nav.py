"""Navigate the real workflow UI while preserving the previous owner selectors."""
def go_tab(page,tab):
    primary={'own':'own','shape':'shape','pose':'pose','export':'export'}
    if tab in primary:
        page.locator('[data-stage][data-tab='+primary[tab]+']').click()
        return
    stage={'detail':'pose','photo':'pose','capture':'pose','attach':'shape'}[tab]
    owner=page.locator('[data-context][data-tab='+tab+']')
    current=page.locator('body').get_attribute('data-workflow-stage')
    if current!=stage or not owner.is_visible():
        page.locator('[data-stage='+stage+']').click()
    assert owner.is_visible(),tab
    owner.click()
    assert page.locator('body').get_attribute('data-workflow-tab')==tab
