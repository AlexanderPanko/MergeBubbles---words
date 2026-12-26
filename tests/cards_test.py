"""Check the self-contained recognition deck on a small offline screen."""
from web_smoke import ROOT, OUT, sync_playwright
with sync_playwright() as pw:
    browser=pw.chromium.launch(headless=True)
    p=browser.new_page(viewport={'width':320,'height':568},has_touch=True,is_mobile=True)
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' else None)
    p.context.set_offline(True)
    p.goto((ROOT/'docs/cards.html').as_uri())
    p.wait_for_function('document.fonts.status==="loaded"')
    seen=set()
    for i in range(44):
        p.wait_for_function('document.getElementById("picture").naturalWidth===245')
        assert p.locator('#label').is_hidden()
        assert p.locator('#counter').inner_text()==f'{i+1} / 44'
        if i==0:p.screenshot(path=OUT/'first-card.png')
        p.locator('#show').tap()
        label=p.locator('#label').inner_text()
        assert label and label not in seen,label
        seen.add(label)
        if i==0:p.screenshot(path=OUT/'answer.png')
        if i==4:p.locator('#skip').tap()
        elif i%9==0:p.locator('#unknown').tap()
        else:p.locator('#known').tap()
    assert p.locator('#total').inner_text()=='Узнали 38 из 43'
    assert len(p.locator('#unseen img').all())==5
    p.screenshot(path=OUT/'results.png')
    p.locator('#again').tap()
    assert p.locator('#counter').inner_text()=='1 / 44'
    assert not errors,errors
    print('44 distinct images and names, skip, summary and replay OK')
    browser.close()
